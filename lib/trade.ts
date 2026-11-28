import type { Trade } from "@prisma/client";

export type { Trade } from "@prisma/client";

export const SIDES = ["LONG", "SHORT"] as const;
export type Side = (typeof SIDES)[number];

export const STRATEGIES = [
  "Breakout",
  "Pullback / Dip Buy",
  "Earnings Play",
  "Scalp",
  "Swing",
  "Momentum",
] as const;

export const PSYCHOLOGIES = [
  "On Plan",
  "FOMO",
  "Revenge Trade",
  "Held Too Long",
  "Cut Winners Early",
] as const;

export const STATUSES = ["WIN", "LOSS", "BREAKEVEN", "OPEN"] as const;
export type TradeStatus = (typeof STATUSES)[number];

const EPSILON = 0.005;

export interface TradeMetrics {
  entryValue: number;
  exitValue: number | null;
  grossPnl: number | null;
  netPnl: number | null;
  netPnlPercent: number | null;
  status: TradeStatus;
  riskPerShare: number | null;
  rewardPerShare: number | null;
  riskReward: number | null;
  plannedRisk: number | null;
  isOpen: boolean;
}

export type EnrichedTrade = Trade & TradeMetrics;

export function calculateMetrics(trade: Trade): TradeMetrics {
  // Ekspor XTB menyimpan Profit/Loss serta Purchase/Sale Value dalam currency
  // laporan (IDR). Pakai nominal laporan apa adanya — tanpa membagi/mengalikan
  // conversion rate. Dasar RETURN juga diambil dari data transaksi yang sama.
  const reportedEntryValue =
    trade.purchaseValue ??
    (trade.saleValue !== null &&
    trade.saleValue !== undefined &&
    trade.brokerNetPnl !== null &&
    trade.brokerNetPnl !== undefined
      ? trade.saleValue - trade.brokerNetPnl
      : null);
  const entryValue = reportedEntryValue ?? trade.shares * trade.entryPrice;
  const isOpen = trade.exitPrice === null || trade.exitPrice === undefined;
  const exitValue = isOpen ? null : trade.saleValue ?? trade.shares * (trade.exitPrice as number);

  let grossPnl: number | null = null;
  if (!isOpen) {
    const reported = trade.brokerNetPnl;
    if (reported !== null && reported !== undefined) {
      grossPnl = reported + trade.commission;
    } else {
      const diff =
        trade.side === "LONG"
          ? (trade.exitPrice as number) - trade.entryPrice
          : trade.entryPrice - (trade.exitPrice as number);
      grossPnl = diff * trade.shares;
    }
  }

  const netPnl = grossPnl === null ? null : grossPnl - trade.commission;
  const netPnlPercent =
    netPnl === null || entryValue === 0 ? null : (netPnl / entryValue) * 100;

  let status: TradeStatus = "OPEN";
  if (!isOpen && netPnl !== null) {
    if (netPnl > EPSILON) status = "WIN";
    else if (netPnl < -EPSILON) status = "LOSS";
    else status = "BREAKEVEN";
  }

  const riskPerShare =
    trade.stopLoss === null || trade.stopLoss === undefined
      ? null
      : Math.abs(trade.entryPrice - trade.stopLoss);
  const rewardPerShare =
    trade.targetPrice === null || trade.targetPrice === undefined
      ? null
      : Math.abs(trade.targetPrice - trade.entryPrice);
  const riskReward =
    riskPerShare !== null && riskPerShare > 0 && rewardPerShare !== null
      ? rewardPerShare / riskPerShare
      : null;

  return {
    entryValue,
    exitValue,
    grossPnl,
    netPnl,
    netPnlPercent,
    status,
    riskPerShare,
    rewardPerShare,
    riskReward,
    plannedRisk: riskPerShare === null ? null : riskPerShare * trade.shares,
    isOpen,
  };
}

export function enrichTrade(trade: Trade): EnrichedTrade {
  return { ...trade, ...calculateMetrics(trade) };
}

export interface EquityPoint {
  date: string;
  pnl: number;
  cumulative: number;
  ticker: string;
  strategy: string;
}

export interface StrategyStat {
  strategy: string;
  totalPnl: number;
  trades: number;
  wins: number;
  winRate: number;
}

export interface PsychologyStat {
  psychology: string;
  totalPnl: number;
  trades: number;
  wins: number;
  winRate: number;
}

export interface Analytics {
  totalNetPnl: number;
  closedTrades: number;
  openTrades: number;
  wins: number;
  losses: number;
  breakevens: number;
  winRate: number;
  avgProfit: number;
  avgLoss: number;
  profitFactor: number | null;
  grossProfit: number;
  grossLoss: number;
  equityCurve: EquityPoint[];
  strategyStats: StrategyStat[];
  psychologyStats: PsychologyStat[];
}

export function buildAnalytics(trades: EnrichedTrade[]): Analytics {
  const closed = trades.filter((t) => !t.isOpen && t.netPnl !== null);
  const wins = closed.filter((t) => t.status === "WIN");
  const losses = closed.filter((t) => t.status === "LOSS");
  const breakevens = closed.filter((t) => t.status === "BREAKEVEN");

  const grossProfit = wins.reduce((sum, t) => sum + (t.netPnl ?? 0), 0);
  const grossLoss = losses.reduce((sum, t) => sum + Math.abs(t.netPnl ?? 0), 0);
  const totalNetPnl = closed.reduce((sum, t) => sum + (t.netPnl ?? 0), 0);

  const sorted = [...closed].sort((a, b) => {
    const da = a.exitDate ? new Date(a.exitDate).getTime() : 0;
    const db = b.exitDate ? new Date(b.exitDate).getTime() : 0;
    return da - db || a.id.localeCompare(b.id);
  });

  let running = 0;
  const equityCurve: EquityPoint[] = sorted.map((t) => {
    running += t.netPnl ?? 0;
    return {
      date: t.exitDate ? new Date(t.exitDate).toISOString() : new Date(t.entryDate).toISOString(),
      pnl: t.netPnl ?? 0,
      cumulative: running,
      ticker: t.ticker,
      strategy: t.strategy,
    };
  });

  const groupBy = <T extends { strategy?: string | null; psychology?: string | null }>(
    key: "strategy" | "psychology",
  ) => {
    const map = new Map<string, { totalPnl: number; trades: number; wins: number }>();
    for (const t of closed) {
      const raw = t[key];
      const label = raw && raw.trim() ? raw : "Tanpa Tag";
      const entry = map.get(label) ?? { totalPnl: 0, trades: 0, wins: 0 };
      entry.totalPnl += t.netPnl ?? 0;
      entry.trades += 1;
      if (t.status === "WIN") entry.wins += 1;
      map.set(label, entry);
    }
    return [...map.entries()]
      .map(([name, value]) => ({
        [key]: name,
        ...value,
        winRate: value.trades ? (value.wins / value.trades) * 100 : 0,
      }))
      .sort((a, b) => b.totalPnl - a.totalPnl) as unknown as T[];
  };

  return {
    totalNetPnl,
    closedTrades: closed.length,
    openTrades: trades.length - closed.length,
    wins: wins.length,
    losses: losses.length,
    breakevens: breakevens.length,
    winRate: closed.length ? (wins.length / closed.length) * 100 : 0,
    avgProfit: wins.length ? grossProfit / wins.length : 0,
    avgLoss: losses.length ? grossLoss / losses.length : 0,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? null : 0,
    grossProfit,
    grossLoss,
    equityCurve,
    strategyStats: groupBy<StrategyStat>("strategy"),
    psychologyStats: groupBy<PsychologyStat>("psychology"),
  };
}

const CURRENCY_PREFIX = "Rp ";

/**
 * Format angka deterministik untuk SSR dan client: "." pemisah ribuan, ","
 * desimal. Tidak memakai Intl agar tidak bergantung pada data ICU browser.
 */
function formatFixed(value: number, digits: number): string {
  const [whole, fraction] = Math.abs(value).toFixed(digits).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return fraction === undefined ? grouped : `${grouped},${fraction}`;
}

/** Semua nominal ditampilkan dalam IDR (Rp) apa adanya, tanpa konversi kurs. */
export function formatCurrency(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const sign = value < 0 ? "-" : "";
  return `${CURRENCY_PREFIX}${sign}${formatFixed(value, digits)}`;
}

export function formatSignedCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const sign = value > EPSILON ? "+" : value < -EPSILON ? "-" : "";
  return `${sign}${formatCurrency(Math.abs(value))}`;
}

export function formatPercent(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(digits)}%`;
}

/** Format ringkas (rb = ribu, jt = juta), tetap deterministik dan dalam Rp. */
export function formatCompactCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const sign = value < -EPSILON ? "-" : "";
  const abs = Math.abs(value);
  if (abs < 0.005) return `${CURRENCY_PREFIX}0,00`;
  if (abs >= 1_000_000) {
    const scaled = abs / 1_000_000;
    return `${sign}${CURRENCY_PREFIX}${scaled.toFixed(scaled >= 10 ? 0 : 1).replace(".", ",")}jt`;
  }
  if (abs >= 1_000) {
    const scaled = abs / 1_000;
    return `${sign}${CURRENCY_PREFIX}${scaled.toFixed(scaled >= 10 ? 0 : 1).replace(".", ",")}rb`;
  }
  return `${sign}${formatCurrency(abs, abs < 1 ? 2 : 0)}`;
}

/** Angka murni (rasio R:R, ekspor CSV) — bukan nominal mata uang. */
export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toFixed(digits);
}

/** Volume XTB bisa sangat kecil (0,0032 lot). Tampilkan tanpa membulatkannya. */
export function formatShares(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const digits = abs >= 1000 ? 0 : abs >= 1 ? 4 : 8;
  return String(Number(value.toFixed(digits)));
}

const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

const pad = (value: number) => String(value).padStart(2, "0");

/** Format tanggal deterministik (UTC) agar hasil SSR identik dengan browser. */
export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${pad(date.getUTCDate())} ${SHORT_MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}, ${pad(date.getUTCHours())}.${pad(date.getUTCMinutes())}`;
}

export function formatChartDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${pad(date.getUTCDate())} ${SHORT_MONTHS[date.getUTCMonth()]}`;
}

/** Mengubah ISO DateTime menjadi nilai untuk input datetime-local (UTC yang sama). */
export function toDateTimeLocal(value: Date | string | null | undefined): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 16);
}

export const statusColor: Record<TradeStatus, string> = {
  WIN: "text-emerald-400 bg-emerald-400/10 ring-emerald-400/20",
  LOSS: "text-rose-400 bg-rose-400/10 ring-rose-400/20",
  BREAKEVEN: "text-amber-400 bg-amber-400/10 ring-amber-400/20",
  OPEN: "text-sky-400 bg-sky-400/10 ring-sky-400/20",
};

export const pnlColor = (value: number | null | undefined): string => {
  if (value === null || value === undefined) return "text-[var(--muted)]";
  if (value > EPSILON) return "text-emerald-400";
  if (value < -EPSILON) return "text-rose-400";
  return "text-amber-400";
};
