const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { signToken } = require('../src/utils/jwt');

const api = () => request(app);

async function resetDatabase() {
  const [{ name }] = await prisma.$queryRaw`SELECT current_database()::text AS name`;
  if (!name.endsWith('_test')) throw new Error(`Refusing to clear database ${name}`);
  await prisma.$executeRaw`TRUNCATE transactions, wallets, users`;
}

// Creates a user directly, which skips the slow password hashing.
async function createUser(name, { balance = '0', role = 'user' } = {}) {
  const user = await prisma.user.create({
    data: {
      name,
      email: `${name.toLowerCase()}@test.com`,
      passwordHash: 'not-a-real-hash',
      role,
      wallet: { create: { balance } },
    },
    include: { wallet: true },
  });
  return { ...user, token: signToken(user.id) };
}

async function balanceOf(user) {
  const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
  return wallet.balance.toFixed(2);
}

const as = (test, user) => test.set('Authorization', `Bearer ${user.token}`);

const send = (from, to, amount, extra) =>
  as(api().post('/api/transfers'), from).send({ recipientEmail: to.email, amount, ...extra });

const topUp = (user, amount) => as(api().post('/api/wallet/topup'), user).send({ amount });

// Makes the last step of any money movement fail inside the database, to prove
// that the earlier steps are rolled back.
async function withBrokenTransactionInserts(work) {
  await prisma.$executeRawUnsafe(
    "CREATE OR REPLACE FUNCTION fail_insert() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'forced failure'; END $$",
  );
  await prisma.$executeRawUnsafe(
    'CREATE TRIGGER fail_insert BEFORE INSERT ON transactions FOR EACH ROW EXECUTE FUNCTION fail_insert()',
  );
  // The error handler logs unexpected errors; this one is expected.
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    return await work();
  } finally {
    log.mockRestore();
    await prisma.$executeRawUnsafe('DROP TRIGGER fail_insert ON transactions');
    await prisma.$executeRawUnsafe('DROP FUNCTION fail_insert()');
  }
}

// Counts responses by status code, e.g. { 201: 1, 409: 1 }.
const countStatuses = (responses) =>
  responses.reduce((counts, r) => ({ ...counts, [r.status]: (counts[r.status] ?? 0) + 1 }), {});

module.exports = {
  api, as, prisma, resetDatabase, createUser, balanceOf, send, topUp,
  withBrokenTransactionInserts, countStatuses,
};
