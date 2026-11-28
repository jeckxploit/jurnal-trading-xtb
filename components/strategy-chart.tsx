"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatCompactCurrency,
  formatSignedCurrency,
  type StrategyStat,
} from "@/lib/trade";

const shorten = (value: string) =>
  value.length > 13 ? `${value.slice(0, 11)}…` : value;

function CustomTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: StrategyStat }> }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div
      className="rounded-xl border px-3 py-2 text-xs shadow-xl"
      style={{ background: "var(--panel)", borderColor: "var(--border)" }}
    >
      <div className="mb-1 font-semibold">{item.strategy}</div>
      <div className="muted">
        {item.trades} trade · Win rate {item.winRate.toFixed(0)}%
      </div>
      <div className="font-semibold">Net P&amp;L: {formatSignedCurrency(item.totalPnl)}</div>
    </div>
  );
}

export function StrategyChart({ data }: { data: StrategyStat[] }) {
  if (!data.length) {
    return (
      <div className="flex h-[260px] items-center justify-center text-sm muted">
        Belum ada data strategi untuk dianalisis.
      </div>
    );
  }

  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 6, left: -12, bottom: 0 }} barSize={30}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="strategy"
            tickFormatter={shorten}
            tick={{ fill: "var(--muted)", fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            interval={0}
          />
          <YAxis
            tickFormatter={(v: number) => formatCompactCurrency(v)}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={64}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: "var(--accent-soft)" }} />
          <ReferenceLine y={0} stroke="var(--faint)" />
          <Bar dataKey="totalPnl" radius={[6, 6, 0, 0]}>
            {data.map((item) => (
              <Cell key={item.strategy} fill={item.totalPnl >= 0 ? "#34d399" : "#fb7185"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
