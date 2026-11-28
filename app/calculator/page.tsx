import { PositionSizingCalculator } from "@/components/position-sizing-calculator";
import { formatCurrency, formatPercent } from "@/lib/trade";

export const metadata = { title: "Position Sizing — TradeJournal" };

export default function CalculatorPage() {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold tracking-tight sm:text-xl">Kalkulator Position Sizing</h2>
        <p className="muted mt-1 text-xs sm:text-sm">
          Tentukan ukuran posisi berdasarkan modal akun dan risiko maksimal per trade sebelum masuk pasar.
        </p>
      </div>
      <PositionSizingCalculator />
      <div className="card grid gap-4 p-5 text-xs sm:grid-cols-3">
        {[
          ["Risiko 1% dari Rp 10.000", formatCurrency(100)],
          ["Stop 5% dari entry", formatPercent(-5)],
          ["Maksimal posisi", formatCurrency(2000)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border p-3" style={{ background: "var(--panel-soft)" }}>
            <div className="muted mb-1">{label}</div>
            <div className="font-semibold">{value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
