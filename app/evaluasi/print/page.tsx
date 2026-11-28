import { PrintButton } from "@/components/print-button";
import { formatPeriodLabel, type PeriodType } from "@/lib/period";
import { getReportData } from "@/lib/report";
import { formatCurrency, formatDateTime, formatShares, formatSignedCurrency } from "@/lib/trade";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ type?: string; period?: string }>;

const cell = "border border-neutral-300 px-3 py-2 text-left";
const headCell = "border border-neutral-300 bg-neutral-100 px-3 py-2 text-left font-bold";

export default async function PrintReportPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const type: PeriodType = params.type === "WEEKLY" ? "WEEKLY" : "MONTHLY";
  const period = params.period ?? "";
  const { analytics, trades, best, worst, note } = await getReportData(type, period);

  const summary: Array<[string, string]> = [
    ["Net P&L", formatSignedCurrency(analytics.totalNetPnl)],
    ["Win Rate", `${analytics.winRate.toFixed(1)}%`],
    ["Total Trade", String(trades.length)],
    ["Trade Tertutup", String(analytics.closedTrades)],
    ["Rata-rata Profit", formatCurrency(analytics.avgProfit)],
    ["Rata-rata Loss", formatCurrency(analytics.avgLoss)],
    ["Profit Factor", analytics.profitFactor === null ? "∞" : analytics.profitFactor.toFixed(2)],
    ["Best Trade", best ? `${best.ticker} ${formatSignedCurrency(best.netPnl)}` : "—"],
    ["Worst Trade", worst ? `${worst.ticker} ${formatSignedCurrency(worst.netPnl)}` : "—"],
  ];

  return (
    <div className="print-report -mx-4 min-h-screen bg-white p-6 text-neutral-900 sm:-mx-6 sm:p-10 lg:-mx-8" style={{ color: "#111827" }}>
      <div className="mx-auto max-w-4xl">
        <div className="no-print mb-6 flex justify-end">
          <PrintButton />
        </div>

        <header className="mb-8 border-b-2 border-neutral-800 pb-5">
          <div className="mb-1 text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">
            TradeJournal · Laporan Performa
          </div>
          <h1 className="text-2xl font-bold">
            Laporan {type === "WEEKLY" ? "Mingguan" : "Bulanan"} Trading
          </h1>
          <p className="mt-1 text-sm text-neutral-600">{formatPeriodLabel(type, period)}</p>
          <p className="mt-1 text-xs text-neutral-500">
            Dicetak pada {formatDateTime(new Date())} · Semua nilai dalam IDR (Rp)
          </p>
        </header>

        <section className="mb-8">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider">Ringkasan Eksekutif</h2>
          <table className="w-full border-collapse text-xs">
            <tbody>
              {Array.from({ length: Math.ceil(summary.length / 3) }, (_, rowIndex) => (
                <tr key={rowIndex}>
                  {summary.slice(rowIndex * 3, rowIndex * 3 + 3).map(([label, value]) => (
                    <td key={label} className={cell} style={{ width: "33.33%" }}>
                      <div className="text-[10px] uppercase tracking-wide text-neutral-500">{label}</div>
                      <div className="mt-1 text-sm font-bold">{value}</div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="mb-8 grid grid-cols-2 gap-6">
          {[
            { title: "Performa Strategi", rows: analytics.strategyStats },
            { title: "Evaluasi Psikologi", rows: analytics.psychologyStats },
          ].map((block) => (
            <div key={block.title}>
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider">{block.title}</h2>
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr>
                    <th className={headCell}>Tag</th>
                    <th className={headCell}>Trade</th>
                    <th className={headCell}>Win Rate</th>
                    <th className={headCell}>Net P&L</th>
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row) => {
                    const label = "strategy" in row ? row.strategy : row.psychology;
                    return (
                      <tr key={label}>
                        <td className={cell}>{label}</td>
                        <td className={cell}>{row.trades}</td>
                        <td className={cell}>{row.winRate.toFixed(0)}%</td>
                        <td className={cell}>{formatSignedCurrency(row.totalPnl)}</td>
                      </tr>
                    );
                  })}
                  {!block.rows.length && (
                    <tr>
                      <td className={cell} colSpan={4}>Tidak ada data.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ))}
        </section>

        <section className="mb-8">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider">Daftar Transaksi</h2>
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr>
                <th className={headCell}>Ticker</th>
                <th className={headCell}>Side</th>
                <th className={headCell}>Entry</th>
                <th className={headCell}>Exit</th>
                <th className={headCell}>Shares</th>
                <th className={headCell}>Net P&L</th>
                <th className={headCell}>Status</th>
              </tr>
            </thead>
            <tbody>
              {trades.map((trade) => (
                <tr key={trade.id}>
                  <td className={cell}>{trade.ticker}</td>
                  <td className={cell}>{trade.side}</td>
                  <td className={cell}>{formatDateTime(trade.entryDate)}</td>
                  <td className={cell}>{trade.isOpen ? "OPEN" : formatDateTime(trade.exitDate)}</td>
                  <td className={cell}>{formatShares(trade.shares)}</td>
                  <td className={cell}>{formatSignedCurrency(trade.netPnl)}</td>
                  <td className={cell}>{trade.status}</td>
                </tr>
              ))}
              {!trades.length && (
                <tr>
                  <td className={cell} colSpan={7}>Tidak ada transaksi pada periode ini.</td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        <section className="mb-8">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider">Catatan Evaluasi</h2>
          <table className="w-full border-collapse text-xs">
            <tbody>
              {[
                ["Apa yang berjalan baik", note?.whatWorked],
                ["Kesalahan utama", note?.mistakes],
                ["Target berikutnya", note?.nextGoals],
              ].map(([label, value]) => (
                <tr key={label as string}>
                  <td className={cell} style={{ width: "30%" }}>
                    <strong>{label}</strong>
                  </td>
                  <td className={cell}>{value || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <footer className="border-t border-neutral-300 pt-4 text-[10px] text-neutral-500">
          Laporan ini dibuat dari data jurnal lokal. P&L telah dikurangi commission/fee dan disajikan
          dalam IDR (Rp) sesuai nominal laporan broker. Posisi OPEN belum termasuk P&L terealisasi.
        </footer>
      </div>
    </div>
  );
}
