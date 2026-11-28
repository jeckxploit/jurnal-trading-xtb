"use client";

import { Calculator, ImagePlus, Loader2, Save, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { createTrade, updateTrade } from "@/app/actions";
import {
  PositionSizingCalculator,
  type PositionApplyValues,
} from "@/components/position-sizing-calculator";
import {
  PSYCHOLOGIES,
  SIDES,
  STRATEGIES,
  calculateMetrics,
  formatCurrency,
  formatNumber,
  formatPercent,
  formatSignedCurrency,
  pnlColor,
  statusColor,
  toDateTimeLocal,
  type Trade,
} from "@/lib/trade";

type Values = {
  ticker: string;
  side: string;
  entryDate: string;
  exitDate: string;
  entryPrice: string;
  exitPrice: string;
  shares: string;
  commission: string;
  targetPrice: string;
  stopLoss: string;
  strategy: string;
  psychology: string;
  notes: string;
};

export type TradeFormPreset = {
  shares?: string;
  entryPrice?: string;
  stopLoss?: string;
  targetPrice?: string;
};

function initialValues(trade?: Trade, preset?: TradeFormPreset): Values {
  return {
    ticker: trade?.ticker ?? "",
    side: trade?.side ?? "LONG",
    entryDate: toDateTimeLocal(trade?.entryDate),
    exitDate: toDateTimeLocal(trade?.exitDate),
    entryPrice: trade ? String(trade.entryPrice) : (preset?.entryPrice ?? ""),
    exitPrice: trade?.exitPrice !== null && trade?.exitPrice !== undefined ? String(trade.exitPrice) : "",
    shares: trade ? String(trade.shares) : (preset?.shares ?? ""),
    commission: trade ? String(trade.commission) : "0.00",
    targetPrice: trade
      ? trade.targetPrice !== null && trade.targetPrice !== undefined
        ? String(trade.targetPrice)
        : ""
      : (preset?.targetPrice ?? ""),
    stopLoss: trade
      ? trade.stopLoss !== null && trade.stopLoss !== undefined
        ? String(trade.stopLoss)
        : ""
      : (preset?.stopLoss ?? ""),
    strategy: trade?.strategy ?? "Breakout",
    psychology: trade?.psychology ?? "On Plan",
    notes: trade?.notes ?? "",
  };
}

function asNumber(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function TagPills({
  options,
  value,
  onChange,
  allowEmpty = false,
}: {
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
  allowEmpty?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {allowEmpty && (
        <button
          type="button"
          onClick={() => onChange("")}
          className={`chip px-3 py-1.5 text-xs ${
            value === ""
              ? "bg-[var(--accent)] text-white ring-[var(--accent)]/20"
              : "bg-[var(--bg-soft)] text-[var(--muted)] ring-[var(--border)]"
          }`}
        >
          Tidak ada
        </button>
      )}
      {options.map((option) => {
        const active = value === option;
        return (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            className={`chip px-3 py-1.5 text-xs transition-colors ${
              active
                ? "bg-[var(--accent)] text-white ring-[var(--accent)]/20"
                : "bg-[var(--bg-soft)] text-[var(--muted)] ring-[var(--border)] hover:text-[var(--text)]"
            }`}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

function PreviewRow({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b py-2.5 last:border-0">
      <span className="muted text-xs">{label}</span>
      <span className={`text-sm font-semibold ${className}`}>{value}</span>
    </div>
  );
}

export function TradeForm({
  trade,
  mode,
  preset,
}: {
  trade?: Trade;
  mode: "create" | "edit";
  preset?: TradeFormPreset;
}) {
  const [values, setValues] = useState<Values>(() => initialValues(trade, preset));
  const [showCalculator, setShowCalculator] = useState(false);
  const [isOpen, setIsOpen] = useState(
    trade ? trade.exitPrice === null || trade.exitPrice === undefined : false,
  );
  const [removeImage, setRemoveImage] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(trade?.chartImage ?? null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  function setValue(key: keyof Values, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function applySizing(result: PositionApplyValues) {
    setValues((prev) => ({
      ...prev,
      shares: String(result.shares),
      entryPrice: String(result.entryPrice),
      stopLoss: String(result.stopLoss),
      targetPrice: result.targetPrice === null ? "" : String(result.targetPrice),
    }));
    document.getElementById("ticker")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const preview = useMemo(() => {
    const now = new Date();
    const toDate = (value: string) => {
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? now : date;
    };
    const mock: Trade = {
      id: "preview",
      ticker: values.ticker || "TICKER",
      side: values.side,
      entryDate: values.entryDate ? toDate(values.entryDate) : now,
      exitDate: !isOpen && values.exitDate ? toDate(values.exitDate) : null,
      entryPrice: asNumber(values.entryPrice),
      exitPrice: !isOpen && values.exitPrice !== "" ? asNumber(values.exitPrice) : null,
      shares: asNumber(values.shares),
      commission: asNumber(values.commission),
      targetPrice: values.targetPrice !== "" ? asNumber(values.targetPrice) : null,
      stopLoss: values.stopLoss !== "" ? asNumber(values.stopLoss) : null,
      strategy: values.strategy,
      psychology: values.psychology || null,
      brokerNetPnl: null,
      purchaseValue: null,
      saleValue: null,
      openConversionRate: null,
      closeConversionRate: null,
      notes: values.notes || null,
      chartImage: null,
      importKey: null,
      createdAt: now,
      updatedAt: now,
    };
    return calculateMetrics(mock);
  }, [values, isOpen]);

  function toggleOpen(checked: boolean) {
    setIsOpen(checked);
    if (checked) {
      setValues((prev) => ({ ...prev, exitDate: "", exitPrice: "" }));
    }
  }

  function onImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      setImagePreview(trade?.chartImage ?? null);
      return;
    }
    setRemoveImage(false);
    setImagePreview(URL.createObjectURL(file));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const result =
        mode === "create"
          ? await createTrade(formData)
          : await updateTrade(trade!.id, formData);
      if (result && !result.ok) setError(result.error);
    } catch {
      setError("Terjadi kesalahan saat menyimpan trade. Silakan coba lagi.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        <section className="card p-5 sm:p-6">
          <h3 className="section-title mb-5">Informasi Posisi</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="ticker">Ticker Saham US *</label>
              <input
                id="ticker"
                name="ticker"
                className="input font-mono font-semibold uppercase"
                placeholder="NVDA"
                maxLength={10}
                required
                value={values.ticker}
                onChange={(e) => setValue("ticker", e.target.value.toUpperCase().replace(/[^A-Z0-9.\-]/g, ""))}
              />
              <p className="muted mt-1.5 text-[10px]">Huruf otomatis kapital · contoh: NVDA, AAPL, BRK.B</p>
            </div>
            <div>
              <span className="label">Arah Posisi *</span>
              <input type="hidden" name="side" value={values.side} />
              <div className="grid grid-cols-2 gap-2">
                {SIDES.map((side) => {
                  const active = values.side === side;
                  return (
                    <button
                      key={side}
                      type="button"
                      onClick={() => setValue("side", side)}
                      className={`rounded-xl border px-4 py-2.5 text-sm font-bold transition-colors ${
                        active
                          ? side === "LONG"
                            ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-400"
                            : "border-sky-400/40 bg-sky-400/10 text-sky-400"
                          : "muted hover:text-[var(--text)]"
                      }`}
                    >
                      {side}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="label" htmlFor="entryDate">Tanggal &amp; Waktu Entry *</label>
              <input
                id="entryDate"
                name="entryDate"
                type="datetime-local"
                step="60"
                className="input"
                required
                value={values.entryDate}
                onChange={(e) => setValue("entryDate", e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="shares">Jumlah Shares *</label>
              <input
                id="shares"
                name="shares"
                type="number"
                min="0.0001"
                step="any"
                className="input font-mono"
                placeholder="10 atau 2.5"
                required
                value={values.shares}
                onChange={(e) => setValue("shares", e.target.value)}
              />
              <p className="muted mt-1.5 text-[10px]">Mendukung fractional shares</p>
            </div>
          </div>

          <label className="mt-5 flex cursor-pointer items-center gap-3 rounded-xl border p-3.5"
            style={{ background: "var(--panel-soft)" }}>
            <input
              type="checkbox"
              name="isOpen"
              checked={isOpen}
              onChange={(e) => toggleOpen(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>
              <span className="block text-sm font-semibold">Posisi masih OPEN</span>
              <span className="muted block text-[11px]">Centang jika belum ada exit / harga jual.</span>
            </span>
          </label>
        </section>

        <section className="card p-5 sm:p-6">
          <h3 className="section-title mb-5">Harga &amp; Biaya (IDR)</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="entryPrice">Harga Entry (Rp) *</label>
              <div className="relative">
                <span className="muted absolute left-3.5 top-1/2 -translate-y-1/2 text-sm">Rp</span>
                <input
                  id="entryPrice"
                  name="entryPrice"
                  type="number"
                  min="0.0001"
                  step="any"
                  className="input pl-7 font-mono"
                  placeholder="185.50"
                  required
                  value={values.entryPrice}
                  onChange={(e) => setValue("entryPrice", e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="exitPrice">Harga Exit (Rp)</label>
              <div className="relative">
                <span className="muted absolute left-3.5 top-1/2 -translate-y-1/2 text-sm">Rp</span>
                <input
                  id="exitPrice"
                  name="exitPrice"
                  type="number"
                  min="0"
                  step="any"
                  className="input pl-7 font-mono"
                  placeholder="192.75"
                  disabled={isOpen}
                  value={values.exitPrice}
                  onChange={(e) => setValue("exitPrice", e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="exitDate">Tanggal &amp; Waktu Exit</label>
              <input
                id="exitDate"
                name="exitDate"
                type="datetime-local"
                step="60"
                className="input"
                disabled={isOpen}
                value={values.exitDate}
                onChange={(e) => setValue("exitDate", e.target.value)}
              />
              {!isOpen && (
                <p className="muted mt-1.5 text-[10px]">Wajib diisi jika harga exit diisi.</p>
              )}
            </div>
            <div>
              <label className="label" htmlFor="commission">Commission / Fee (Rp)</label>
              <div className="relative">
                <span className="muted absolute left-3.5 top-1/2 -translate-y-1/2 text-sm">Rp</span>
                <input
                  id="commission"
                  name="commission"
                  type="number"
                  min="0"
                  step="any"
                  className="input pl-7 font-mono"
                  placeholder="0.00"
                  value={values.commission}
                  onChange={(e) => setValue("commission", e.target.value)}
                />
              </div>
              <p className="muted mt-1.5 text-[10px]">Total fee entry + exit (default Rp 0,00)</p>
            </div>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <h3 className="section-title mb-5">Rencana &amp; Evaluasi</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="targetPrice">Target Price (Rp)</label>
              <div className="relative">
                <span className="muted absolute left-3.5 top-1/2 -translate-y-1/2 text-sm">Rp</span>
                <input
                  id="targetPrice"
                  name="targetPrice"
                  type="number"
                  min="0"
                  step="any"
                  className="input pl-7 font-mono"
                  placeholder="200.00"
                  value={values.targetPrice}
                  onChange={(e) => setValue("targetPrice", e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="stopLoss">Stop Loss (Rp)</label>
              <div className="relative">
                <span className="muted absolute left-3.5 top-1/2 -translate-y-1/2 text-sm">Rp</span>
                <input
                  id="stopLoss"
                  name="stopLoss"
                  type="number"
                  min="0"
                  step="any"
                  className="input pl-7 font-mono"
                  placeholder="180.00"
                  value={values.stopLoss}
                  onChange={(e) => setValue("stopLoss", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="mt-5">
            <span className="label">Tag Strategi *</span>
            <input type="hidden" name="strategy" value={values.strategy} />
            <TagPills options={STRATEGIES} value={values.strategy} onChange={(v) => setValue("strategy", v)} />
          </div>

          <div className="mt-5">
            <span className="label">Tag Psikologi / Evaluasi</span>
            <input type="hidden" name="psychology" value={values.psychology} />
            <TagPills
              options={PSYCHOLOGIES}
              value={values.psychology}
              onChange={(v) => setValue("psychology", v)}
              allowEmpty
            />
          </div>

          <div className="mt-5">
            <label className="label" htmlFor="notes">Catatan Singkat</label>
            <textarea
              id="notes"
              name="notes"
              rows={4}
              maxLength={1000}
              className="input resize-y"
              placeholder="Contoh: Entry setelah breakout resistance dengan volume tinggi, exit sesuai target..."
              value={values.notes}
              onChange={(e) => setValue("notes", e.target.value)}
            />
          </div>

          <div className="mt-5">
            <label className="label" htmlFor="chartImage">Upload Gambar Chart (opsional, maks. 5 MB)</label>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors hover:border-[var(--accent)]"
              style={{ background: "var(--panel-soft)" }}>
              <ImagePlus size={22} className="muted" />
              <span className="text-sm font-medium">Klik untuk pilih gambar chart</span>
              <span className="muted text-[11px]">PNG, JPG, WEBP, atau GIF</span>
              <input
                id="chartImage"
                name="chartImage"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={onImageChange}
              />
            </label>
            {imagePreview && !removeImage && (
              <div className="mt-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="muted text-xs">Preview chart</span>
                  <button
                    type="button"
                    className="text-xs font-semibold text-rose-400 hover:underline"
                    onClick={() => {
                      setRemoveImage(true);
                      setImagePreview(null);
                      const input = document.getElementById("chartImage") as HTMLInputElement | null;
                      if (input) input.value = "";
                    }}
                  >
                    <Trash2 size={12} className="inline" /> Hapus gambar
                  </button>
                </div>
                <img src={imagePreview} alt="Preview chart" className="max-h-64 w-full rounded-xl border object-contain" />
              </div>
            )}
            {removeImage && (
              <div className="mt-2 flex items-center gap-2 text-xs text-amber-400">
                <X size={13} /> Gambar lama akan dihapus saat disimpan.
              </div>
            )}
            <input type="hidden" name="removeImage" value={removeImage ? "true" : "false"} />
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <button
            type="button"
            onClick={() => setShowCalculator((value) => !value)}
            className="flex w-full items-center justify-between gap-3 text-left"
          >
            <span className="flex items-center gap-2">
              <Calculator size={17} style={{ color: "var(--accent)" }} />
              <span>
                <span className="section-title block">Position Sizing</span>
                <span className="muted block text-[11px]">
                  Hitung jumlah shares dari modal &amp; risiko, lalu terapkan ke form ini.
                </span>
              </span>
            </span>
            <span className="muted text-xs">{showCalculator ? "Tutup ▲" : "Buka ▼"}</span>
          </button>
          {showCalculator && (
            <div className="mt-5">
              <PositionSizingCalculator onApply={applySizing} />
            </div>
          )}
        </section>

        {error && (
          <div className="card border-rose-500/30 px-4 py-3 text-sm text-rose-400">{error}</div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Link href="/trades" className="btn btn-ghost">Batal</Link>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {pending ? "Menyimpan…" : mode === "create" ? "Simpan Trade" : "Simpan Perubahan"}
          </button>
        </div>
      </div>

      <aside className="xl:sticky xl:top-24 xl:self-start">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="section-title">Kalkulasi Otomatis</h3>
            <span className={`chip ${statusColor[preview.status]}`}>{preview.status}</span>
          </div>
          <div className="mb-4 text-center">
            <div className="muted text-[10px] font-semibold uppercase tracking-wider">Net Profit / Loss</div>
            <div className={`mt-1 text-3xl font-bold tracking-tight ${pnlColor(preview.netPnl)}`}>
              {formatSignedCurrency(preview.netPnl)}
            </div>
            <div className={`text-sm font-semibold ${pnlColor(preview.netPnl)}`}>
              {formatPercent(preview.netPnlPercent)}
            </div>
          </div>
          <PreviewRow label="Total Position Size" value={formatCurrency(preview.entryValue)} />
          <PreviewRow label="Nilai Jual" value={formatCurrency(preview.exitValue)} />
          <PreviewRow label="Gross P&L" value={formatSignedCurrency(preview.grossPnl)} />
          <PreviewRow label="Total Fee" value={formatCurrency(asNumber(values.commission))} />
          <PreviewRow label="Risk / Share" value={formatCurrency(preview.riskPerShare)} />
          <PreviewRow label="Reward / Share" value={formatCurrency(preview.rewardPerShare)} />
          <PreviewRow
            label="Risk : Reward"
            value={preview.riskReward === null ? "—" : `1 : ${formatNumber(preview.riskReward)}`}
          />
          <PreviewRow label="Risiko Rencana" value={formatCurrency(preview.plannedRisk)} />
          <p className="muted mt-4 text-[10px] leading-relaxed">
            Untuk SHORT, keuntungan terjadi saat harga exit lebih rendah dari harga entry. Fee dikurangi
            dari P&amp;L kotor.
          </p>
        </div>
      </aside>
    </form>
  );
}
