const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const { toDecimal, formatMoney } = require('../utils/money');

const formatWallet = (wallet) => ({
  id: wallet.id,
  balance: formatMoney(wallet.balance),
  currency: wallet.currency,
});

async function getWallet(userId) {
  const wallet = await prisma.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new AppError(404, 'Wallet not found');
  return formatWallet(wallet);
}

async function topUp(userId, amountText) {
  const amount = toDecimal(amountText);

  // Everything in this callback is one database transaction: if any step throws,
  // all of it is rolled back. So a balance never changes without a record of it.
  // Use `tx` inside, not `prisma`, or the query runs outside the transaction.
  return prisma.$transaction(async (tx) => {
    // `increment` becomes SET balance = balance + x. Reading the balance and then
    // writing it back would let two simultaneous top-ups overwrite each other.
    const wallet = await tx.wallet.update({
      where: { userId },
      data: { balance: { increment: amount } },
    });

    const transaction = await tx.transaction.create({
      data: { type: 'topup', amount, receiverWalletId: wallet.id, status: 'completed' },
    });

    return {
      wallet: formatWallet(wallet),
      transaction: {
        id: transaction.id,
        type: transaction.type,
        amount: formatMoney(transaction.amount),
        status: transaction.status,
        createdAt: transaction.createdAt,
      },
    };
  });
}

module.exports = { getWallet, topUp };
