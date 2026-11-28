-- CreateTable
CREATE TABLE "Trade" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ticker" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "entryDate" DATETIME NOT NULL,
    "exitDate" DATETIME,
    "entryPrice" REAL NOT NULL,
    "exitPrice" REAL,
    "shares" REAL NOT NULL,
    "commission" REAL NOT NULL DEFAULT 0,
    "targetPrice" REAL,
    "stopLoss" REAL,
    "strategy" TEXT NOT NULL,
    "psychology" TEXT,
    "notes" TEXT,
    "chartImage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "Trade_entryDate_idx" ON "Trade"("entryDate");

-- CreateIndex
CREATE INDEX "Trade_ticker_idx" ON "Trade"("ticker");
