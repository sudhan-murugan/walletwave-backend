-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('topup', 'transfer');

-- CreateEnum
CREATE TYPE "TransactionStatus" AS ENUM ('completed', 'failed');

-- CreateTable
CREATE TABLE "transactions" (
    "id" UUID NOT NULL,
    "type" "TransactionType" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "sender_wallet_id" UUID,
    "receiver_wallet_id" UUID NOT NULL,
    "status" "TransactionStatus" NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "transactions_sender_wallet_id_created_at_idx" ON "transactions"("sender_wallet_id", "created_at");

-- CreateIndex
CREATE INDEX "transactions_receiver_wallet_id_created_at_idx" ON "transactions"("receiver_wallet_id", "created_at");

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_sender_wallet_id_fkey" FOREIGN KEY ("sender_wallet_id") REFERENCES "wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_receiver_wallet_id_fkey" FOREIGN KEY ("receiver_wallet_id") REFERENCES "wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Added by hand (Prisma's schema cannot express CHECK constraints).
-- A last line of defence: even buggy code cannot store an impossible amount.
ALTER TABLE "wallets" ADD CONSTRAINT "wallets_balance_not_negative" CHECK ("balance" >= 0);
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_amount_positive" CHECK ("amount" > 0);
