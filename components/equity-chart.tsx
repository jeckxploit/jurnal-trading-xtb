"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatChartDate, formatCurrency, formatSignedCurrency, type EquityPoint } from "@/lib/trade";

function CustomTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: EquityPoint }> }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div
      className="rounded-xl border px-3 py-2 text-xs shadow-xl"
      style={{ background: "var(--panel)", borderColor: "var(--border)" }}
    >
      <div className="mb-1 font-semibold">
        {point.ticker} <span className="muted font-normal">· {formatChartDate(point.date)}</span>
      </div>
      <div className="muted">P&amp;L: {formatSignedCurrency(point.pnl)}</div>
      <div className="font-semibold text-[var(--accent)]">
        Kumulatif: {formatSignedCurrency(point.cumulative)}
      </div>
    </div>
  );
}

export function EquityChart({ data }: { data: EquityPoint[] }) {
  if (!data.length) {
    return (
      <div className="flex h-[280px] items-center justify-center text-sm muted">
        Belum ada trade tertutup untuk menampilkan equity curve.
      </div>
    );
  }

  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b9cff" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#8b9cff" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatChartDate}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis
            tickFormatter={(v: number) => formatCurrency(v, 0)}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={72}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ stroke: "var(--accent)", strokeDasharray: "4 4" }} />
          <ReferenceLine y={0} stroke="var(--faint)" strokeDasharray="4 4" />
          <Area
            type="monotone"
            dataKey="cumulative"
            stroke="#8b9cff"
            strokeWidth={2.5}
            fill="url(#equityFill)"
            dot={{ r: 3, fill: "var(--panel)", stroke: "#8b9cff", strokeWidth: 2 }}
            activeDot={{ r: 5 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
