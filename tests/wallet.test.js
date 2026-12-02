const {
  api, as, prisma, resetDatabase, createUser, balanceOf, topUp, withBrokenTransactionInserts, countStatuses,
} = require('./helpers');

let ann;
beforeEach(async () => {
  await resetDatabase();
  ann = await createUser('Ann');
});
afterAll(() => prisma.$disconnect());

test('returns my balance', async () => {
  const res = await as(api().get('/api/wallet'), ann);
  expect(res.status).toBe(200);
  expect(res.body.wallet).toMatchObject({ balance: '0.00', currency: 'SGD' });
});

test('requires a login', async () => {
  expect((await api().get('/api/wallet')).status).toBe(401);
  expect((await api().post('/api/wallet/topup').send({ amount: '5' })).status).toBe(401);
});

test('a top-up adds the money and records it', async () => {
  const res = await topUp(ann, '10.50');
  expect(res.status).toBe(201);
  expect(res.body.wallet.balance).toBe('10.50');
  expect(await prisma.transaction.findMany()).toMatchObject([
    { type: 'topup', status: 'completed', senderWalletId: null, receiverWalletId: ann.wallet.id },
  ]);
});

test('money is exact: 0.10 + 0.20 is 0.30', async () => {
  await topUp(ann, '0.10');
  await topUp(ann, '0.20');
  expect(await balanceOf(ann)).toBe('0.30');
});

test('50 simultaneous top-ups are all counted', async () => {
  const responses = await Promise.all(Array.from({ length: 50 }, () => topUp(ann, '0.10')));
  expect(countStatuses(responses)).toEqual({ 201: 50 });
  expect(await balanceOf(ann)).toBe('5.00');
});

test.each([undefined, 10, '', 'abc', '-5', '0', '0.00', '1.005', '1e3', ' 5', '10000.01'])(
  'rejects the amount %p',
  async (amount) => {
    expect((await topUp(ann, amount)).status).toBe(400);
    expect(await balanceOf(ann)).toBe('0.00');
  },
);

test('if recording fails, the balance is rolled back', async () => {
  const res = await withBrokenTransactionInserts(() => topUp(ann, '100'));
  expect(res.status).toBe(500);
  expect(res.body).toEqual({ message: 'Internal server error' }); // leaks no details
  expect(await balanceOf(ann)).toBe('0.00');
  expect(await prisma.transaction.count()).toBe(0);
});

test('the database itself refuses a negative balance', async () => {
  const update = prisma.wallet.update({ where: { id: ann.wallet.id }, data: { balance: '-0.01' } });
  await expect(update).rejects.toThrow(/wallets_balance_not_negative/);
});
