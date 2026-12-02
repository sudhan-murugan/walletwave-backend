const prisma = require('../config/prisma');
const { toDecimal, formatMoney } = require('../utils/money');

const DAY_MS = 24 * 60 * 60 * 1000;

// Days start at midnight in Singapore (UTC+8, no daylight saving).
const startOfDay = (date) => new Date(`${date}T00:00:00+08:00`);

const walletOwner = { select: { userId: true, user: { select: { name: true, email: true } } } };
const withOwners = { senderWallet: walletOwner, receiverWallet: walletOwner };

const baseFields = (t) => ({
  id: t.id,
  type: t.type,
  amount: formatMoney(t.amount),
  status: t.status,
  note: t.note,
  createdAt: t.createdAt,
});

async function findPage(scope, { page = 1, limit = 10, type, from, to }) {
  const where = {
    ...scope,
    type, // Prisma ignores undefined, so a missing filter matches everything
    createdAt: {
      gte: from && startOfDay(from),
      lt: to && new Date(startOfDay(to).getTime() + DAY_MS), // includes all of `to`
    },
  };

  const [rows, total] = await prisma.$transaction([
    prisma.transaction.findMany({
      where,
      include: withOwners,
      // The id breaks ties, so a row never repeats or goes missing between pages.
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.transaction.count({ where }),
  ]);

  return { rows, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

async function listMine(userId, filters) {
  const mine = { OR: [{ senderWallet: { userId } }, { receiverWallet: { userId } }] };
  const { rows, pagination } = await findPage(mine, filters);

  const transactions = rows.map((t) => {
    const sent = t.senderWallet?.userId === userId;
    const other = sent ? t.receiverWallet : t.senderWallet; // null for a top-up
    return {
      ...baseFields(t),
      direction: sent ? 'out' : 'in',
      counterparty: other ? other.user : null,
    };
  });
  return { transactions, pagination };
}

async function listAll(filters) {
  const { rows, pagination } = await findPage({}, filters);
  const transactions = rows.map((t) => ({
    ...baseFields(t),
    sender: t.senderWallet ? t.senderWallet.user : null,
    receiver: t.receiverWallet.user,
  }));
  return { transactions, pagination };
}

// Money sent per day over the last 30 days. generate_series lists every day, so
// days without spending appear as 0. PostgreSQL adds up exact decimals.
async function spending(userId) {
  const rows = await prisma.$queryRaw`
    SELECT to_char(d.day, 'YYYY-MM-DD') AS date, COALESCE(SUM(t.amount), 0)::text AS total
    FROM generate_series(
      (now() AT TIME ZONE 'Asia/Singapore')::date - 29,
      (now() AT TIME ZONE 'Asia/Singapore')::date::timestamp,
      interval '1 day'
    ) AS d(day)
    LEFT JOIN transactions t
      ON t.sender_wallet_id = (SELECT id FROM wallets WHERE user_id = ${userId}::uuid)
      AND t.type = 'transfer'
      AND t.status = 'completed'
      AND t.created_at >= d.day AT TIME ZONE 'Asia/Singapore'
      AND t.created_at < (d.day + interval '1 day') AT TIME ZONE 'Asia/Singapore'
    GROUP BY d.day
    ORDER BY d.day`;

  const total = rows.reduce((sum, row) => sum.plus(row.total), toDecimal(0));
  return {
    days: rows.map((row) => ({ date: row.date, total: formatMoney(toDecimal(row.total)) })),
    total: formatMoney(total),
  };
}

module.exports = { listMine, listAll, spending };
