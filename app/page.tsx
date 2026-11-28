import {
  ArrowUpRight,
  Clock3,
  DollarSign,
  Flame,
  Plus,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { EquityChart } from "@/components/equity-chart";
import { PnlCalendar } from "@/components/pnl-calendar";
import { StatCard } from "@/components/stat-card";
import { StrategyChart } from "@/components/strategy-chart";
import { getAllTrades } from "@/lib/data";
import {
  buildAnalytics,
  formatCurrency,
  formatDateTime,
  formatSignedCurrency,
  pnlColor,
  statusColor,
} from "@/lib/trade";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const trades = await getAllTrades();
  const analytics = buildAnalytics(trades);

  const pnl = analytics.totalNetPnl;
  const now = new Date();
  const psychologyMax = Math.max(
    ...analytics.psychologyStats.map((s) => Math.abs(s.totalPnl)),
    1,
  );

  return (
    <div className="space-y-6">
      <section className="card relative overflow-hidden p-5 sm:p-7">
        <div
          className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full blur-3xl"
          style={{ background: "var(--accent-soft)" }}
        />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="muted mb-1 text-xs font-semibold uppercase tracking-[0.16em]">
              Ringkasan Performa
            </p>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              Seluruh perjalanan trading Anda, dalam satu tempat.
            </h2>
            <p className="muted mt-2 max-w-2xl text-sm">
              Evaluasi keputusan, disiplin, dan hasil setiap posisi saham US — dari entry sampai
              exit, lengkap dengan rencana risk-to-reward.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border px-4 py-3" style={{ background: "var(--panel-soft)" }}>
              <div className="muted text-[10px] font-semibold uppercase tracking-wider">Total Trade</div>
              <div className="mt-0.5 text-xl font-bold">{trades.length}</div>
            </div>
            <div className="rounded-2xl border px-4 py-3" style={{ background: "var(--panel-soft)" }}>
              <div className="muted text-[10px] font-semibold uppercase tracking-wider">Open</div>
              <div className="mt-0.5 flex items-center gap-1.5 text-xl font-bold text-sky-400">
                <Clock3 size={16} /> {analytics.openTrades}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total Net P&L"
          value={formatSignedCurrency(pnl)}
          hint={`${analytics.closedTrades} trade tertutup · sudah termasuk fee`}
          icon={DollarSign}
          tone={pnl >= 0 ? "green" : "red"}
        />
        <StatCard
          label="Win Rate"
          value={`${analytics.winRate.toFixed(1)}%`}
          hint={`${analytics.wins} menang · ${analytics.losses} kalah · ${analytics.breakevens} breakeven`}
          icon={Trophy}
          tone="amber"
        />
        <StatCard
          label="Total Trade Closed"
          value={String(analytics.closedTrades)}
          hint={`${analytics.openTrades} posisi masih OPEN`}
          icon={Target}
          tone="sky"
        />
        <StatCard
          label="Rata-rata Profit"
          value={formatCurrency(analytics.avgProfit)}
          hint="Rata-rata net P&L pada trade WIN"
          icon={TrendingUp}
          tone="green"
        />
        <StatCard
          label="Rata-rata Loss"
          value={formatCurrency(analytics.avgLoss)}
          hint="Rata-rata net kerugian pada trade LOSS"
          icon={TrendingDown}
          tone="red"
        />
        <StatCard
          label="Profit Factor"
          value={
            analytics.profitFactor === null
              ? "∞"
              : analytics.profitFactor.toFixed(2)
          }
          hint={`Gross profit ${formatCurrency(analytics.grossProfit)} / gross loss ${formatCurrency(analytics.grossLoss)}`}
          icon={Flame}
          tone="violet"
        />
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="card p-5 xl:col-span-2">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h3 className="section-title">Equity Curve</h3>
              <p className="muted mt-1 text-xs">Akumulasi net P&amp;L (IDR) dari trade yang sudah ditutup.</p>
            </div>
            <span className={`chip ${pnlColor(pnl)}`}>
              <ArrowUpRight size={13} /> {formatSignedCurrency(pnl)}
            </span>
          </div>
          <EquityChart data={analytics.equityCurve} />
        </div>

        <div className="card p-5">
          <div className="mb-5">
            <h3 className="section-title">Performa per Strategi</h3>
            <p className="muted mt-1 text-xs">Total net P&amp;L untuk setiap tag strategi.</p>
          </div>
          <StrategyChart data={analytics.strategyStats} />
          <div className="mt-3 space-y-2 border-t pt-3">
            {analytics.strategyStats.slice(0, 4).map((item) => (
              <div key={item.strategy} className="flex items-center justify-between gap-3 text-xs">
                <span className="truncate font-medium">{item.strategy}</span>
                <span className="muted shrink-0">
                  {item.winRate.toFixed(0)}% WR · {item.trades}x
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <PnlCalendar
        trades={trades}
        initialYear={now.getUTCFullYear()}
        initialMonth={now.getUTCMonth()}
      />

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-4">
            <h3 className="section-title">Evaluasi Psikologi</h3>
            <p className="muted mt-1 text-xs">Tag evaluasi yang paling sering memengaruhi hasil Anda.</p>
          </div>
          {analytics.psychologyStats.length ? (
            <div className="space-y-3">
              {analytics.psychologyStats.map((item) => {
                return (
                  <div key={item.psychology}>
                    <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                      <span className="font-medium">{item.psychology}</span>
                      <span className={pnlColor(item.totalPnl)}>
                        {formatSignedCurrency(item.totalPnl)}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full" style={{ background: "var(--bg-soft)" }}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(6, (Math.abs(item.totalPnl) / psychologyMax) * 100)}%`,
                          background: item.totalPnl >= 0 ? "#34d399" : "#fb7185",
                        }}
                      />
                    </div>
                    <div className="muted mt-1 text-[10px]">
                      {item.trades} trade · win rate {item.winRate.toFixed(0)}%
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="muted py-8 text-center text-sm">Belum ada data evaluasi psikologi.</p>
          )}
        </div>

        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="section-title">Trade Terbaru</h3>
              <p className="muted mt-1 text-xs">5 transaksi terakhir yang dicatat.</p>
            </div>
            <Link href="/trades" prefetch className="muted text-xs font-semibold hover:text-[var(--accent)]">
              Lihat semua →
            </Link>
          </div>
          {trades.length ? (
            <div className="divide-y">
              {trades.slice(0, 5).map((trade) => (
                <Link
                  key={trade.id}
                  href={`/trades?trade=${trade.id}`}
                  prefetch
                  className="flex items-center gap-3 py-3 transition-colors hover:opacity-75"
                >
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[11px] font-bold"
                    style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
                  >
                    {trade.ticker.slice(0, 2)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">{trade.ticker}</span>
                      <span className="muted text-[10px]">{trade.side}</span>
                    </div>
                    <div className="muted truncate text-[11px]">
                      {formatDateTime(trade.entryDate)} · {trade.strategy}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-sm font-bold ${pnlColor(trade.netPnl)}`}>
                      {formatSignedCurrency(trade.netPnl)}
                    </div>
                    <span className={`chip ${statusColor[trade.status]}`}>{trade.status}</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center">
              <p className="muted mb-4 text-sm">Jurnal Anda masih kosong. Mulai catat trade pertama.</p>
              <Link href="/trades/new" prefetch className="btn btn-primary">
                <Plus size={16} /> Tambah Trade
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
