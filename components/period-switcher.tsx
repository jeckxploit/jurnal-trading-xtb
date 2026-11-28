"use client";

import { useRouter } from "next/navigation";
import { formatPeriodLabel, type PeriodType } from "@/lib/period";

export function PeriodSwitcher({
  type,
  period,
  periods,
}: {
  type: PeriodType;
  period: string;
  periods: string[];
}) {
  const router = useRouter();
  const options = periods.includes(period) ? periods : [period, ...periods];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        className="input !w-auto min-w-[220px] text-xs"
        value={period}
        onChange={(e) => router.push(`/evaluasi?type=${type}&period=${e.target.value}`)}
        aria-label="Pilih periode"
      >
        {options.map((key) => (
          <option key={key} value={key}>
            {formatPeriodLabel(type, key)}
          </option>
        ))}
      </select>
    </div>
  );
}
