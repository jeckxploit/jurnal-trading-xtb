import { cache } from "react";
import { periodRange, type PeriodType } from "@/lib/period";
import { findReviewNote, listTrades } from "@/lib/store";
import { buildAnalytics, enrichTrade, type EnrichedTrade } from "@/lib/trade";

/**
 * Data laporan di-cache per request. Satu pembacaan trade + satu catatan,
 * dijalankan paralel. Keduanya aman tanpa database.
 */
export const getReportData = cache(async (type: PeriodType, period: string) => {
  const { start, end } = periodRange(type, period);
  const [allTrades, note] = await Promise.all([
    listTrades(),
    findReviewNote(type, period),
  ]);

  const raw = allTrades
    .filter(
      (trade) =>
        (trade.exitDate !== null &&
          trade.exitDate >= start &&
          trade.exitDate < end) ||
        (trade.exitDate === null && trade.entryDate >= start && trade.entryDate < end),
    )
    .sort((a, b) => new Date(a.entryDate).getTime() - new Date(b.entryDate).getTime());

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
