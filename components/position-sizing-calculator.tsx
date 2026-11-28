"use client";

import { Calculator, CheckCircle2, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { formatCurrency, formatNumber, formatShares } from "@/lib/trade";

export type PositionApplyValues = {
  shares: number;
  entryPrice: number;
  stopLoss: number;
  targetPrice: number | null;
};

export function PositionSizingCalculator({
  onApply,
}: {
  onApply?: (values: PositionApplyValues) => void;
}) {
  const router = useRouter();
  const [account, setAccount] = useState("10000");
  const [riskMode, setRiskMode] = useState<"percent" | "amount">("percent");
  const [riskValue, setRiskValue] = useState("1");
  const [entry, setEntry] = useState("");
  const [stop, setStop] = useState("");
  const [target, setTarget] = useState("");
  const [rounding, setRounding] = useState<"floor" | "fractional">("fractional");
  const [applied, setApplied] = useState(false);

  const result = useMemo(() => {
    const accountValue = Math.max(0, Number(account) || 0);
    const rawRisk = Math.max(0, Number(riskValue) || 0);
    const riskAmount = riskMode === "percent" ? (accountValue * rawRisk) / 100 : rawRisk;
    const entryPrice = Number(entry) || 0;
    const stopPrice = Number(stop) || 0;
    const targetPrice = Number(target) || 0;
    const riskPerShare = entryPrice > 0 && stopPrice > 0 ? Math.abs(entryPrice - stopPrice) : 0;
    const rawShares = riskPerShare > 0 ? riskAmount / riskPerShare : 0;
    const shares =
      rounding === "floor"
        ? Math.floor(rawShares)
        : Number(rawShares.toFixed(4));
    const positionSize = shares * entryPrice;
    const plannedRisk = shares * riskPerShare;
    const riskReward =
      targetPrice > 0 && riskPerShare > 0
        ? Math.abs(targetPrice - entryPrice) / riskPerShare
        : null;

    return {
      riskAmount,
      riskPerShare,
      shares,
      positionSize,
      plannedRisk,
      riskReward,
      valid: entryPrice > 0 && stopPrice > 0 && riskAmount > 0,
    };
  }, [account, riskMode, riskValue, entry, stop, target, rounding]);

  function apply() {
    if (!result.valid) return;
    const values: PositionApplyValues = {
      shares: result.shares,
      entryPrice: Number(entry),
      stopLoss: Number(stop),
      targetPrice: Number(target) > 0 ? Number(target) : null,
    };
    setApplied(true);
    window.setTimeout(() => setApplied(false), 2500);

    if (onApply) {
      onApply(values);
      return;
    }
    const params = new URLSearchParams({
      shares: String(values.shares),
      entryPrice: String(values.entryPrice),
      stopLoss: String(values.stopLoss),
    });
    if (values.targetPrice !== null) params.set("targetPrice", String(values.targetPrice));
    router.push(`/trades/new?${params.toString()}`);
  }

  return (
    <div className="card p-5 sm:p-6">
      <div className="mb-5 flex items-center gap-2">
        <span
          className="flex h-9 w-9 items-center justify-center rounded-xl"
          style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
        >
          <Calculator size={18} />
        </span>
        <div>
          <h3 className="section-title">Kalkulator Position Sizing</h3>
          <p className="muted text-[11px]">Tentukan ukuran posisi berdasarkan risiko yang diizinkan.</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          <div>
            <label className="label" htmlFor="ps-account">Total Modal Akun (Rp)</label>
            <input
              id="ps-account"
              type="number"
              min="0"
              step="any"
              className="input font-mono"
              value={account}
              onChange={(e) => setAccount(e.target.value)}
            />
          </div>
          <div>
            <span className="label">Risiko per Trade</span>
            <div className="mb-2 grid grid-cols-2 gap-2">
              {(["percent", "amount"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setRiskMode(mode)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    riskMode === mode
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "muted hover:text-[var(--text)]"
                  }`}
                >
                  {mode === "percent" ? "Persentase (%)" : "Nominal (Rp)"}
                </button>
              ))}
            </div>
            <div className="relative">
              <span className="muted absolute right-3.5 top-1/2 -translate-y-1/2 text-xs">
                {riskMode === "percent" ? "%" : "Rp"}
              </span>
              <input
                type="number"
                min="0"
                step="any"
                className="input pr-12 font-mono"
                value={riskValue}
                onChange={(e) => setRiskValue(e.target.value)}
                aria-label="Nilai risiko"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="ps-entry">Harga Entry (Rp)</label>
              <input
                id="ps-entry"
                type="number"
                min="0"
                step="any"
                className="input font-mono"
                placeholder="185.50"
                value={entry}
                onChange={(e) => setEntry(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="ps-stop">Harga Stop Loss (Rp)</label>
              <input
                id="ps-stop"
                type="number"
                min="0"
                step="any"
                className="input font-mono"
                placeholder="180.00"
                value={stop}
                onChange={(e) => setStop(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="ps-target">Target Price (Rp) — opsional untuk R:R</label>
            <input
              id="ps-target"
              type="number"
              min="0"
              step="any"
              className="input font-mono"
              placeholder="195.00"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          </div>
          <div>
            <span className="label">Pembulatan Shares</span>
            <div className="grid grid-cols-2 gap-2">
              {(["fractional", "floor"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setRounding(mode)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    rounding === mode
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "muted hover:text-[var(--text)]"
                  }`}
                >
                  {mode === "fractional" ? "Fractional" : "Floor (bulat)"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col">
          <div className="rounded-2xl border p-4" style={{ background: "var(--panel-soft)" }}>
            <div className="muted mb-3 text-[10px] font-bold uppercase tracking-wider">
              Hasil Perhitungan
            </div>
            <div className="mb-4 border-b pb-4 text-center">
              <div className="muted text-[11px]">Rekomendasi Jumlah Shares</div>
              <div className="mt-1 text-3xl font-bold text-[var(--accent)]">
                {result.valid
                  ? rounding === "floor"
                    ? formatNumber(result.shares, 0)
                    : formatShares(result.shares)
                  : "—"}
              </div>
            </div>
            {[
              ["Jarak Risiko per Share", formatCurrency(result.riskPerShare)],
              ["Total Risiko Maksimal", formatCurrency(result.riskAmount)],
              ["Estimasi Risiko Aktual", formatCurrency(result.plannedRisk)],
              ["Estimasi Position Size", formatCurrency(result.positionSize)],
              ["Risk : Reward", result.riskReward === null ? "—" : `1 : ${formatNumber(result.riskReward)}`],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-3 border-b py-2.5 last:border-0">
                <span className="muted text-xs">{label}</span>
                <span className="text-sm font-semibold">{value}</span>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-primary mt-4 w-full"
            onClick={apply}
            disabled={!result.valid || result.shares <= 0}
          >
            {applied ? <CheckCircle2 size={16} /> : <Sparkles size={16} />}
            {applied ? "Terapkan ke Form Trade" : onApply ? "Terapkan ke Form Trade" : "Buat Trade dengan Hasil Ini"}
          </button>
          <p className="muted mt-3 text-[10px] leading-relaxed">
            Risiko dihitung dari jarak entry ke stop loss. Untuk SHORT, gunakan stop di atas harga entry;
            kalkulator memakai nilai absolut jarak risiko.
          </p>
        </div>
      </div>
    </div>
  );
}
