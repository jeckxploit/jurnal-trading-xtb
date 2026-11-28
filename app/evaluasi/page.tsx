import {
  ArrowDownRight,
  ArrowUpRight,
  DollarSign,
  Flame,
  ListOrdered,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { PeriodSwitcher } from "@/components/period-switcher";
import { ReviewNoteForm } from "@/components/review-note-form";
import { StatCard } from "@/components/stat-card";
import {
  formatCurrency,
  formatDateTime,
  formatPercent,
  formatShares,
  formatSignedCurrency,
  pnlColor,
  statusColor,
} from "@/lib/trade";
import { formatPeriodLabel, periodKey, recentPeriods, type PeriodType } from "@/lib/period";
import { getReportData } from "@/lib/report";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ type?: string; period?: string }>;

export default async function EvaluasiPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const type: PeriodType = params.type === "WEEKLY" ? "WEEKLY" : "MONTHLY";
  const fallback = periodKey(type, new Date());
  const periodPattern = type === "WEEKLY" ? /^\d{4}-W\d{1,2}$/ : /^\d{4}-\d{2}$/;
  const period = params.period && periodPattern.test(params.period) ? params.period : fallback;

  const { analytics, trades, best, worst, note } = await getReportData(type, period);
  const periods = recentPeriods(type, 12);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold tracking-tight sm:text-xl">Evaluasi &amp; Laporan</h2>
          <p className="muted mt-1 text-xs sm:text-sm">
            Ringkasan performa mingguan atau bulanan, catatan refleksi, dan export laporan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className="btn btn-ghost text-xs" href={`/evaluasi/export?type=${type}&period=${period}`}>
            Export CSV
          </a>
          <a
            className="btn btn-primary text-xs"
            href={`/evaluasi/print?type=${type}&period=${period}`}
            target="_blank"
            rel="noreferrer"
          >
            Export PDF / Print
          </a>
        </div>
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex gap-1 rounded-xl p-1" style={{ background: "var(--bg-soft)" }}>
          {(["WEEKLY", "MONTHLY"] as const).map((value) => {
            const active = type === value;
            const target = periodKey(value, new Date());
            return (
              <Link
                key={value}
                href={`/evaluasi?type=${value}&period=${target}`}
                prefetch
                className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
                  active ? "bg-[var(--panel)] text-[var(--accent)] shadow-sm" : "muted"
                }`}
              >
                {value === "WEEKLY" ? "Mingguan" : "Bulanan"}
              </Link>
            );
          })}
        </div>
        <PeriodSwitcher type={type} period={period} periods={periods} />
        <span className="muted text-xs">{formatPeriodLabel(type, period)}</span>
      </div>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Net P&L Periode"
          value={formatSignedCurrency(analytics.totalNetPnl)}
          hint={`${analytics.closedTrades} trade tertutup · ${analytics.openTrades} OPEN`}
          icon={DollarSign}
          tone={analytics.totalNetPnl >= 0 ? "green" : "red"}
        />
        <StatCard
          label="Win Rate"
          value={`${analytics.winRate.toFixed(1)}%`}
          hint={`${analytics.wins} menang · ${analytics.losses} kalah · ${analytics.breakevens} BE`}
          icon={Trophy}
          tone="amber"
        />
        <StatCard
          label="Jumlah Trade"
          value={String(trades.length)}
          hint={`${analytics.closedTrades} ditutup dalam periode ini`}
          icon={ListOrdered}
          tone="sky"
        />
        <StatCard
          label="Profit Factor"
          value={analytics.profitFactor === null ? "∞" : analytics.profitFactor.toFixed(2)}
          hint={`Gross profit ${formatCurrency(analytics.grossProfit)} / loss ${formatCurrency(analytics.grossLoss)}`}
          icon={Flame}
          tone="violet"
        />
        <StatCard
          label="Best Trade"
          value={best ? formatSignedCurrency(best.netPnl) : "—"}
          hint={best ? `${best.ticker} · ${best.side} · ${formatDateTime(best.exitDate)}` : "Belum ada trade"}
          icon={ArrowUpRight}
          tone="green"
        />
        <StatCard
          label="Worst Trade"
          value={worst ? formatSignedCurrency(worst.netPnl) : "—"}
          hint={worst ? `${worst.ticker} · ${worst.side} · ${formatDateTime(worst.exitDate)}` : "Belum ada trade"}
          icon={ArrowDownRight}
          tone="red"
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        {[
          { title: "Breakdown Strategi", rows: analytics.strategyStats, keyLabel: "Strategi" },
          { title: "Breakdown Psikologi", rows: analytics.psychologyStats, keyLabel: "Evaluasi" },
        ].map((block) => (
          <div key={block.title} className="card p-5">
            <h3 className="section-title mb-4">{block.title}</h3>
            {block.rows.length ? (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b text-[10px] font-bold uppercase tracking-wider muted">
                    <th className="py-2">{block.keyLabel}</th>
                    <th className="py-2 text-right">Trade</th>
                    <th className="py-2 text-right">Win Rate</th>
                    <th className="py-2 text-right">Net P&amp;L</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {block.rows.map((row) => {
                    const label = "strategy" in row ? row.strategy : row.psychology;
                    return (
                    <tr key={label}>
                      <td className="py-2.5 font-medium">{label}</td>
                      <td className="py-2.5 text-right">{row.trades}</td>
                      <td className="py-2.5 text-right muted">{row.winRate.toFixed(0)}%</td>
                      <td className={`py-2.5 text-right font-bold ${pnlColor(row.totalPnl)}`}>
                        {formatSignedCurrency(row.totalPnl)}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p className="muted py-8 text-center text-xs">Belum ada data pada periode ini.</p>
            )}
          </div>
        ))}
      </section>

      <section className="card p-5">
        <h3 className="section-title mb-4">Transaksi dalam Periode</h3>
        {trades.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead>
                <tr className="border-b text-[10px] font-bold uppercase tracking-wider muted">
                  <th className="py-2">Ticker</th>
                  <th className="py-2">Entry</th>
                  <th className="py-2">Exit</th>
                  <th className="py-2 text-right">Shares</th>
                  <th className="py-2 text-right">Net P&amp;L</th>
                  <th className="py-2 text-right">Return</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {trades.map((trade) => (
                  <tr key={trade.id}>
                    <td className="py-2.5 font-bold">
                      {trade.ticker} <span className="muted font-normal">{trade.side}</span>
                    </td>
                    <td className="py-2.5 muted">{formatDateTime(trade.entryDate)}</td>
                    <td className="py-2.5 muted">
                      {trade.isOpen ? "OPEN" : formatDateTime(trade.exitDate)}
                    </td>
                    <td className="py-2.5 text-right font-mono">
                      {formatShares(trade.shares)}
                    </td>
                    <td className={`py-2.5 text-right font-bold ${pnlColor(trade.netPnl)}`}>
                      {formatSignedCurrency(trade.netPnl)}
                    </td>
                    <td className={`py-2.5 text-right ${pnlColor(trade.netPnl)}`}>
                      {formatPercent(trade.netPnlPercent)}
                    </td>
                    <td className="py-2.5">
                      <span className={`chip ${statusColor[trade.status]}`}>{trade.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted py-10 text-center text-sm">Tidak ada transaksi pada periode ini.</p>
        )}
      </section>

      <ReviewNoteForm
        periodType={type}
        periodKey={period}
        initial={note ? { whatWorked: note.whatWorked, mistakes: note.mistakes, nextGoals: note.nextGoals } : null}
      />
    </div>
  );
}
