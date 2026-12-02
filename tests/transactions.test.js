const { api, as, prisma, resetDatabase, createUser, send, topUp } = require('./helpers');

let ann;
let bob;
beforeEach(async () => {
  await resetDatabase();
  ann = await createUser('Ann');
  bob = await createUser('Bob');
});
afterAll(() => prisma.$disconnect());

const list = (user, query = {}) => as(api().get('/api/transactions').query(query), user);

// "2026-12-02" for today in Singapore, or for some days ago.
const singaporeDate = (daysAgo = 0) =>
  new Date(Date.now() + 8 * 3600e3 - daysAgo * 86400e3).toISOString().slice(0, 10);

const addTransfer = (amount, createdAt, status = 'completed') =>
  prisma.transaction.create({
    data: {
      type: 'transfer', amount, status, createdAt: new Date(createdAt),
      senderWalletId: ann.wallet.id, receiverWalletId: bob.wallet.id,
    },
  });

describe('history', () => {
  test('shows each side its own view, newest first', async () => {
    await topUp(ann, '50');
    await send(ann, bob, '20', { note: 'hi' });

    const annView = (await list(ann)).body.transactions;
    expect(annView).toMatchObject([
      { type: 'transfer', direction: 'out', amount: '20.00', note: 'hi', counterparty: { name: 'Bob' } },
      { type: 'topup', direction: 'in', amount: '50.00', counterparty: null },
    ]);
    const bobView = (await list(bob)).body.transactions;
    expect(bobView).toMatchObject([{ direction: 'in', counterparty: { name: 'Ann' } }]);
  });

  test("never shows other people's transactions", async () => {
    await topUp(ann, '50');
    await send(ann, bob, '20');
    const eve = await createUser('Eve');
    expect((await list(eve)).body.pagination.total).toBe(0);
  });

  test('requires a login', async () => {
    expect((await api().get('/api/transactions')).status).toBe(401);
  });

  test('pages cover every row exactly once', async () => {
    // Identical times are the hard case for stable paging.
    for (let i = 0; i < 7; i += 1) await addTransfer('1', '2026-01-01T00:00:00Z');
    const pages = [];
    for (const page of [1, 2, 3]) pages.push((await list(ann, { page, limit: 3 })).body);
    expect(pages.map((p) => p.transactions.length)).toEqual([3, 3, 1]);
    expect(pages[0].pagination).toEqual({ page: 1, limit: 3, total: 7, totalPages: 3 });
    expect(new Set(pages.flatMap((p) => p.transactions.map((t) => t.id))).size).toBe(7);
  });

  test('filters by type', async () => {
    await topUp(ann, '50');
    await send(ann, bob, '20');
    const res = await list(ann, { type: 'topup' });
    expect(res.body.transactions.map((t) => t.type)).toEqual(['topup']);
  });

  test('a date covers the whole Singapore day and nothing more', async () => {
    await addTransfer('1', '2026-03-09T23:59:59.999+08:00');
    await addTransfer('2', '2026-03-10T00:00:00+08:00');
    await addTransfer('3', '2026-03-10T23:59:59.999+08:00');
    await addTransfer('4', '2026-03-11T00:00:00+08:00');
    const res = await list(ann, { from: '2026-03-10', to: '2026-03-10' });
    expect(res.body.transactions.map((t) => t.amount)).toEqual(['3.00', '2.00']);
  });

  test.each([
    { page: 0 }, { page: 'x' }, { limit: 101 }, { type: 'other' }, { from: '2026-02-30' }, { from: '1-1-2026' },
    { from: '2026-03-02', to: '2026-03-01' },
  ])('rejects %p', async (query) => {
    expect((await list(ann, query)).status).toBe(400);
  });
});

describe('timestamps', () => {
  test('are stored as the real current time, whatever the server timezone', async () => {
    await topUp(ann, '1');
    // PostgreSQL compares its own clock with what was stored.
    const [{ seconds }] = await prisma.$queryRaw`
      SELECT abs(extract(epoch FROM now() - created_at))::int AS seconds FROM transactions`;
    expect(seconds).toBeLessThan(60);
  });

  test('the connection uses UTC', async () => {
    const [{ zone }] = await prisma.$queryRaw`SELECT current_setting('timezone') AS zone`;
    expect(zone).toBe('UTC');
  });
});

describe('spending', () => {
  test('totals completed outgoing transfers per Singapore day', async () => {
    const day = singaporeDate(5);
    await addTransfer('1.11', `${day}T00:00:00+08:00`);
    await addTransfer('2.22', `${day}T23:59:59.999+08:00`);
    await addTransfer('9.99', `${day}T12:00:00+08:00`, 'failed');
    await addTransfer('3.00', `${singaporeDate(29)}T00:00:00+08:00`); // first day shown
    await addTransfer('4.00', `${singaporeDate(30)}T23:59:59+08:00`); // too old

    const res = await as(api().get('/api/transactions/spending'), ann);
    expect(res.body.days).toHaveLength(30);
    expect(res.body.days[0]).toEqual({ date: singaporeDate(29), total: '3.00' });
    expect(res.body.days.find((d) => d.date === day).total).toBe('3.33');
    expect(res.body.total).toBe('6.33');
  });

  test('does not count received money or top-ups', async () => {
    await topUp(ann, '50');
    await send(ann, bob, '20');
    const res = await as(api().get('/api/transactions/spending'), bob);
    expect(res.body.total).toBe('0.00');
  });
});
