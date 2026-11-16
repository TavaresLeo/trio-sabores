-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "first_billing_month" TIMESTAMP(3),
ADD COLUMN     "installment_values" JSONB,
ADD COLUMN     "installments_count" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "closing_day" INTEGER;

-- CreateTable
CREATE TABLE "FixedExpense" (
    "id" TEXT NOT NULL,
    "fixed_group_id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "target_month" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FixedExpense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FixedExpense_target_month_idx" ON "FixedExpense"("target_month");

-- CreateIndex
CREATE UNIQUE INDEX "FixedExpense_fixed_group_id_target_month_key" ON "FixedExpense"("fixed_group_id", "target_month");
