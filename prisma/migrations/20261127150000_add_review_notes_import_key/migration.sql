-- AlterTable
ALTER TABLE "Trade" ADD COLUMN "importKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Trade_importKey_key" ON "Trade"("importKey");

-- CreateTable
CREATE TABLE "ReviewNote" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "periodType" TEXT NOT NULL,
    "periodKey" TEXT NOT NULL,
    "whatWorked" TEXT,
    "mistakes" TEXT,
    "nextGoals" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "ReviewNote_periodType_periodKey_key" ON "ReviewNote"("periodType", "periodKey");
