import type { LucideIcon } from "lucide-react";

type Tone = "accent" | "green" | "red" | "amber" | "sky" | "violet";

const tones: Record<Tone, string> = {
  accent: "var(--accent)",
  green: "#34d399",
  red: "#fb7185",
  amber: "#fbbf24",
  sky: "#38bdf8",
  violet: "#a78bfa",
};

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "accent",
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: Tone;
}) {
  const color = tones[tone];
  return (
    <div className="card card-hover p-4 sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <span className="muted text-[11px] font-semibold uppercase tracking-wider">{label}</span>
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          style={{ background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}
        >
          <Icon size={17} strokeWidth={2} />
        </span>
      </div>
      <div className="text-2xl font-bold tracking-tight sm:text-[26px]">{value}</div>
      {hint && <div className="muted mt-1.5 text-[11px]">{hint}</div>}
    </div>
  );
}
