const {
  api, prisma, resetDatabase, createUser, balanceOf, send, topUp, withBrokenTransactionInserts, countStatuses,
} = require('./helpers');

let ann;
let bob;
beforeEach(async () => {
  await resetDatabase();
  ann = await createUser('Ann', { balance: '100' });
  bob = await createUser('Bob');
});
afterAll(() => prisma.$disconnect());

const expectBalances = async (annBalance, bobBalance) => {
  expect(await balanceOf(ann)).toBe(annBalance);
  expect(await balanceOf(bob)).toBe(bobBalance);
};

const expectNothingChanged = async () => {
  await expectBalances('100.00', '0.00');
  expect(await prisma.transaction.count()).toBe(0);
};

describe('a successful transfer', () => {
  test('debits, credits and records', async () => {
    const res = await send(ann, bob, '30.10', { note: ' lunch ' });
    expect(res.status).toBe(201);
    expect(res.body.wallet.balance).toBe('69.90');
    expect(res.body.transaction).toMatchObject({ type: 'transfer', amount: '30.10', note: 'lunch' });
    await expectBalances('69.90', '30.10');
    expect(await prisma.transaction.findMany()).toMatchObject([
      { type: 'transfer', status: 'completed', senderWalletId: ann.wallet.id, receiverWalletId: bob.wallet.id },
    ]);
  });

  test('can send the whole balance', async () => {
    expect((await send(ann, bob, '100.00')).status).toBe(201);
    await expectBalances('0.00', '100.00');
  });

  test('finds the recipient whatever the letter case', async () => {
    expect((await send(ann, { email: ' BOB@TEST.COM ' }, '1')).status).toBe(201);
  });

  test("does not reveal the recipient's balance", async () => {
    await topUp(bob, '777.77');
    const res = await send(ann, bob, '1');
    expect(JSON.stringify(res.body)).not.toContain('778.77');
  });
});

describe('rejected transfers change nothing', () => {
  test('insufficient balance', async () => {
    const res = await send(ann, bob, '100.01');
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Insufficient balance');
    await expectNothingChanged();
  });

  test('to yourself', async () => {
    expect((await send(ann, ann, '5')).status).toBe(400);
    await expectNothingChanged();
  });

  test('unknown recipient', async () => {
    expect((await send(ann, { email: 'nobody@test.com' }, '5')).status).toBe(404);
    await expectNothingChanged();
  });

  test('not logged in', async () => {
    const res = await api().post('/api/transfers').send({ recipientEmail: bob.email, amount: '5' });
    expect(res.status).toBe(401);
    await expectNothingChanged();
  });

  test.each([
    ['a number', { amount: 5 }],
    ['negative', { amount: '-5' }],
    ['zero', { amount: '0' }],
    ['3 decimals', { amount: '1.001' }],
    ['a bad email', { recipientEmail: 'x' }],
    ['a long note', { note: 'x'.repeat(141) }],
  ])('invalid input: %s', async (_, extra) => {
    expect((await send(ann, bob, '5', extra)).status).toBe(400);
    await expectNothingChanged();
  });
});

describe('atomicity', () => {
  test('if the last step fails, the debit and credit are rolled back', async () => {
    const res = await withBrokenTransactionInserts(() => send(ann, bob, '50'));
    expect(res.status).toBe(500);
    await expectNothingChanged();
  });
});

describe('concurrency', () => {
  test('two simultaneous transfers cannot overdraw the balance', async () => {
    const responses = await Promise.all([send(ann, bob, '80'), send(ann, bob, '80')]);
    expect(countStatuses(responses)).toEqual({ 201: 1, 409: 1 });
    await expectBalances('20.00', '80.00');
    expect(await prisma.transaction.count()).toBe(1);
  });

  test('of 30 simultaneous transfers, exactly the affordable 10 succeed', async () => {
    const responses = await Promise.all(Array.from({ length: 30 }, () => send(ann, bob, '10')));
    expect(countStatuses(responses)).toEqual({ 201: 10, 409: 20 });
    await expectBalances('0.00', '100.00');
  });

  test('opposite transfers and top-ups at once neither deadlock nor lose money', async () => {
    await topUp(bob, '100');
    const work = Array.from({ length: 10 }, () => [send(ann, bob, '2'), send(bob, ann, '1'), topUp(ann, '1')]);
    const responses = await Promise.all(work.flat());
    expect(countStatuses(responses)).toEqual({ 201: 30 });
    await expectBalances('100.00', '110.00');
  });
});
