-- AlterTable
ALTER TABLE "Trade" ADD COLUMN "brokerNetPnl" REAL;
ALTER TABLE "Trade" ADD COLUMN "purchaseValue" REAL;
ALTER TABLE "Trade" ADD COLUMN "saleValue" REAL;
ALTER TABLE "Trade" ADD COLUMN "openConversionRate" REAL;
ALTER TABLE "Trade" ADD COLUMN "closeConversionRate" REAL;
