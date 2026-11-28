"use client";

import { ChevronLeft, ChevronRight, Flame, Zap } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  formatCompactCurrency,
  formatCurrency,
  formatDateTime,
  formatShares,
  formatSignedCurrency,
  pnlColor,
  statusColor,
  type EnrichedTrade,
} from "@/lib/trade";

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const LONG_MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const OVERTRADING_LIMIT = 5;

type DayData = {
  key: string;
  day: number;
  pnl: number;
  count: number;
  trades: EnrichedTrade[];
};

function dayKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function PnlCalendar({
  trades,
  initialYear,
  initialMonth,
}: {
  trades: EnrichedTrade[];
  initialYear: number;
  initialMonth: number;
}) {
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const days = useMemo(() => {
    const map = new Map<string, DayData>();
    for (const trade of trades) {
      const date = new Date(trade.status === "OPEN" ? trade.entryDate : (trade.exitDate ?? trade.entryDate));
      if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month) continue;
      const key = dayKey(year, month, date.getUTCDate());
      const entry =
        map.get(key) ?? { key, day: date.getUTCDate(), pnl: 0, count: 0, trades: [] };
      entry.count += 1;
      entry.trades.push(trade);
      if (!trade.isOpen && trade.netPnl !== null) entry.pnl += trade.netPnl;
      map.set(key, entry);
    }
    return map;
  }, [trades, year, month]);

  const monthStats = useMemo(() => {
    const values = [...days.values()];
    const closed = values.flatMap((day) => day.trades).filter((t) => !t.isOpen);
    const pnls = values.map((day) => day.pnl);
    return {
      total: pnls.reduce((sum, value) => sum + value, 0),
      tradingDays: values.length,
      best: pnls.length ? Math.max(...pnls) : 0,
      worst: pnls.length ? Math.min(...pnls) : 0,
      totalTrades: values.reduce((sum, day) => sum + day.count, 0),
      closedCount: closed.length,
    };
  }, [days]);

  const maxAbs = Math.max(...[...days.values()].map((day) => Math.abs(day.pnl)), 1);
  const firstOffset = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const totalDays = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: Array<DayData | null> = [
    ...Array.from({ length: firstOffset }, () => null),
    ...Array.from({ length: totalDays }, (_, index) => {
      const day = index + 1;
      return days.get(dayKey(year, month, day)) ?? null;
    }),
  ];

  function moveMonth(delta: number) {
    const date = new Date(Date.UTC(year, month + delta, 1));
    setYear(date.getUTCFullYear());
    setMonth(date.getUTCMonth());
    setSelectedDay(null);
  }

  const selected = selectedDay ? days.get(selectedDay) : null;
  const monthLabel = `${LONG_MONTHS[month]} ${year}`;

  return (
    <div className="card p-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="section-title">Kalender P&amp;L Harian</h3>
          <p className="muted mt-1 text-xs">Klik tanggal untuk melihat transaksi di hari tersebut.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-ghost h-9 w-9 !px-0" onClick={() => moveMonth(-1)} aria-label="Bulan sebelumnya">
            <ChevronLeft size={16} />
          </button>
          <span className="min-w-[130px] text-center text-sm font-semibold capitalize">{monthLabel}</span>
          <button type="button" className="btn btn-ghost h-9 w-9 !px-0" onClick={() => moveMonth(1)} aria-label="Bulan berikutnya">
            <ChevronRight size={16} />
          </button>
          <select
            className="input !w-auto !py-2 text-xs"
            value={year}
            onChange={(e) => {
              setYear(Number(e.target.value));
              setSelectedDay(null);
            }}
            aria-label="Tahun"
          >
            {Array.from({ length: 7 }, (_, index) => initialYear - 3 + index).map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["Net P&L Bulan Ini", formatSignedCurrency(monthStats.total), pnlColor(monthStats.total)],
          ["Hari Trading", `${monthStats.tradingDays} hari`, ""],
          ["Total Trade", `${monthStats.totalTrades} transaksi`, ""],
          ["Best / Worst Day", `${formatCompactCurrency(monthStats.best)} / ${formatCompactCurrency(monthStats.worst)}`, ""],
        ].map(([label, value, color]) => (
          <div key={label} className="rounded-xl border p-3" style={{ background: "var(--panel-soft)" }}>
            <div className="muted text-[10px] font-semibold uppercase tracking-wider">{label}</div>
            <div className={`mt-1 text-sm font-bold ${color}`}>{value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {WEEKDAYS.map((day) => (
          <div key={day} className="muted pb-1 text-center text-[10px] font-bold uppercase tracking-wider">
            {day}
          </div>
        ))}
        {cells.map((cell, index) => {
          if (!cell) return <div key={`empty-${index}`} className="aspect-square" />;
          const intensity = Math.abs(cell.pnl) / maxAbs;
          const background =
            cell.count === 0
              ? "var(--panel-soft)"
              : cell.pnl > 0.005
                ? `rgba(52, 211, 153, ${0.12 + intensity * 0.4})`
                : cell.pnl < -0.005
                  ? `rgba(251, 113, 133, ${0.12 + intensity * 0.4})`
                  : "var(--bg-soft)";
          const overtrading = cell.count >= OVERTRADING_LIMIT;
          const isSelected = selectedDay === cell.key;

          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => setSelectedDay(isSelected ? null : cell.key)}
              className="relative flex aspect-square min-h-[56px] flex-col justify-between rounded-lg border p-1.5 text-left transition-all hover:scale-[1.03] sm:min-h-[72px] sm:p-2"
              style={{
                background,
                borderColor: isSelected
                  ? "var(--accent)"
                  : overtrading
                    ? "rgba(251, 191, 36, 0.7)"
                    : "var(--border)",
                boxShadow: isSelected ? "0 0 0 2px var(--accent-soft)" : undefined,
              }}
              title={`${cell.count} trade · ${formatSignedCurrency(cell.pnl)}`}
            >
              <span className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold sm:text-xs">{cell.day}</span>
                {overtrading && <Zap size={11} className="text-amber-400" fill="currentColor" />}
              </span>
              {cell.count > 0 && (
                <>
                  <span
                    className={`text-[9px] font-semibold sm:text-[11px] ${
                      Math.abs(cell.pnl) <= 0.005 ? "muted" : pnlColor(cell.pnl)
                    }`}
                  >
                    {formatCompactCurrency(cell.pnl)}
                  </span>
                  <span className="muted text-[9px]">{cell.count} trade</span>
                </>
              )}
            </button>
          );
        })}
      </div>

      <div className="muted mt-4 flex flex-wrap items-center gap-4 text-[10px]">
        <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-emerald-400/40" /> Profit</span>
        <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-rose-400/40" /> Loss</span>
        <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-[var(--bg-soft)]" /> Breakeven / tanpa trade</span>
        <span className="flex items-center gap-1.5 text-amber-400"><Zap size={11} /> Overtrading ({OVERTRADING_LIMIT}+ trade/hari)</span>
      </div>

      {selected && (
        <div className="mt-5 rounded-2xl border p-4" style={{ background: "var(--panel-soft)" }}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="section-title">
                Trade {selected.day} {LONG_MONTHS[month]} {year}
              </h4>
              <p className="muted text-[11px]">
                {selected.count} transaksi · Net {formatSignedCurrency(selected.pnl)}
              </p>
            </div>
            <button type="button" className="btn btn-ghost !py-1.5 text-xs" onClick={() => setSelectedDay(null)}>
              Tutup
            </button>
          </div>
          {selected.trades.length ? (
            <div className="divide-y">
              {selected.trades.map((trade) => (
                <Link
                  key={trade.id}
                  href={`/trades?trade=${trade.id}`}
                  prefetch
                  className="flex flex-wrap items-center gap-3 py-2.5 transition-opacity hover:opacity-75"
                >
                  <span className="w-14 font-mono text-xs font-bold">{trade.ticker}</span>
                  <span className="muted w-12 text-[10px]">{trade.side}</span>
                  <span className="muted hidden flex-1 text-[11px] sm:block">
                    {formatDateTime(trade.entryDate)} · {trade.strategy} · {formatShares(trade.shares)} sh
                  </span>
                  <span className="ml-auto text-xs font-bold sm:ml-0">{formatSignedCurrency(trade.netPnl)}</span>
                  <span className={`chip ${statusColor[trade.status]}`}>{trade.status}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="muted py-3 text-xs">Tidak ada transaksi di tanggal ini.</p>
          )}
        </div>
      )}

      {monthStats.closedCount === 0 && monthStats.totalTrades === 0 && (
        <div className="muted mt-4 flex items-center gap-2 rounded-xl border border-dashed p-3 text-[11px]">
          <Flame size={13} /> Belum ada transaksi di bulan ini. Gunakan navigasi bulan untuk melihat periode lain.
        </div>
      )}
    </div>
  );
}
