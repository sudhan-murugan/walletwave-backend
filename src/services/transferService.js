const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const { toDecimal, formatMoney } = require('../utils/money');

async function transfer(sender, { recipientEmail, amount: amountText, note }) {
  if (recipientEmail === sender.email) {
    throw new AppError(400, 'You cannot send money to yourself');
  }

  const recipient = await prisma.user.findUnique({
    where: { email: recipientEmail },
    select: { id: true, name: true, email: true },
  });
  if (!recipient) throw new AppError(404, 'Recipient not found');

  const amount = toDecimal(amountText);

  // One database transaction: if any step throws, everything is rolled back,
  // so money can never leave one wallet without arriving in the other.
  return prisma.$transaction(async (tx) => {
    // 1. LOCK both wallets. FOR UPDATE makes any other transfer or top-up touching
    //    these rows wait until this transaction ends, so the balance we check below
    //    cannot change before we debit it. That prevents a double-spend.
    //    ORDER BY id makes everyone lock in the same order. Without it, A->B and
    //    B->A at the same moment could each hold one row and wait forever for the
    //    other (a deadlock).
    //    Prisma has no API for FOR UPDATE, hence raw SQL. The ${} values are sent
    //    as query parameters, so this is safe from SQL injection.
    const wallets = await tx.$queryRaw`
      SELECT id, user_id AS "userId", balance
      FROM wallets
      WHERE user_id IN (${sender.id}::uuid, ${recipient.id}::uuid)
      ORDER BY id
      FOR UPDATE`;
    const senderWallet = wallets.find((w) => w.userId === sender.id);
    const recipientWallet = wallets.find((w) => w.userId === recipient.id);
    if (!senderWallet || !recipientWallet) throw new AppError(404, 'Wallet not found');

    // 2. CHECK the balance, only now that the row is locked.
    if (toDecimal(senderWallet.balance).lt(amount)) {
      throw new AppError(409, 'Insufficient balance');
    }

    // 3. DEBIT the sender and CREDIT the recipient.
    const updated = await tx.wallet.update({
      where: { id: senderWallet.id },
      data: { balance: { decrement: amount } },
    });
    await tx.wallet.update({
      where: { id: recipientWallet.id },
      data: { balance: { increment: amount } },
    });

    // 4. RECORD it.
    const transaction = await tx.transaction.create({
      data: {
        type: 'transfer',
        amount,
        senderWalletId: senderWallet.id,
        receiverWalletId: recipientWallet.id,
        status: 'completed',
        note: note || null,
      },
    });

    // The recipient's balance is private, so only the sender's is returned.
    return {
      wallet: {
        id: updated.id,
        balance: formatMoney(updated.balance),
        currency: updated.currency,
      },
      transaction: {
        id: transaction.id,
        type: transaction.type,
        amount: formatMoney(transaction.amount),
        status: transaction.status,
        note: transaction.note,
        recipient: { name: recipient.name, email: recipient.email },
        createdAt: transaction.createdAt,
      },
    };
  });
}

module.exports = { transfer };
