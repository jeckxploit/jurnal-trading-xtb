import { cache } from "react";
import { periodRange, type PeriodType } from "@/lib/period";
import { prisma } from "@/lib/prisma";
import { buildAnalytics, enrichTrade, type EnrichedTrade } from "@/lib/trade";

/**
 * Data laporan di-cache per request. Query trade dan catatan evaluasi
 * dijalankan paralel karena keduanya tidak saling bergantung.
 */
export const getReportData = cache(async (type: PeriodType, period: string) => {
  const { start, end } = periodRange(type, period);
  const [raw, note] = await Promise.all([
    prisma.trade.findMany({
      where: {
        OR: [
          { exitDate: { gte: start, lt: end } },
          { exitDate: null, entryDate: { gte: start, lt: end } },
        ],
      },
      orderBy: { entryDate: "asc" },
    }),
    prisma.reviewNote.findUnique({
      where: { periodType_periodKey: { periodType: type, periodKey: period } },
    }),
  ]);

  const trades: EnrichedTrade[] = raw.map(enrichTrade);
  const analytics = buildAnalytics(trades);
  const closed = trades.filter((trade) => !trade.isOpen && trade.netPnl !== null);
  const best = closed.reduce<EnrichedTrade | null>(
    (current, trade) => (!current || (trade.netPnl ?? 0) > (current.netPnl ?? 0) ? trade : current),
    null,
  );
  const worst = closed.reduce<EnrichedTrade | null>(
    (current, trade) => (!current || (trade.netPnl ?? 0) < (current.netPnl ?? 0) ? trade : current),
    null,
  );

  return { start, end, trades, analytics, best, worst, note };
});
