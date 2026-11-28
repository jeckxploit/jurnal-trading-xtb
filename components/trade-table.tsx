"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  Eye,
  ImageIcon,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { deleteTrade } from "@/app/actions";
import {
  SIDES,
  STATUSES,
  STRATEGIES,
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatPercent,
  formatShares,
  formatSignedCurrency,
  pnlColor,
  statusColor,
  type EnrichedTrade,
  type TradeStatus,
} from "@/lib/trade";

const ALL = "ALL";

type FilterState = {
  ticker: string;
  side: string;
  status: string;
  strategy: string;
};

function Metric({
  label,
  value,
  valueClass = "",
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="rounded-xl border p-3" style={{ background: "var(--panel-soft)" }}>
      <div className="muted mb-1 text-[10px] font-semibold uppercase tracking-wider">{label}</div>
      <div className={`text-sm font-semibold ${valueClass}`}>{value}</div>
    </div>
  );
}

function DetailModal({ trade, onClose }: { trade: EnrichedTrade; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm sm:p-8">
      <div className="card my-auto w-full max-w-3xl p-5 sm:p-7" onClick={(e) => e.stopPropagation()}>
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-2xl font-bold tracking-tight">{trade.ticker}</h3>
              <span className="chip bg-[var(--accent-soft)] text-[var(--accent)] ring-[var(--accent)]/20">
                {trade.side}
              </span>
              <span className={`chip ${statusColor[trade.status]}`}>{trade.status}</span>
            </div>
            <p className="muted mt-1.5 text-xs">
              Dicatat {formatDateTime(trade.createdAt)} · Diperbarui {formatDateTime(trade.updatedAt)}
            </p>
          </div>
          <button type="button" onClick={onClose} className="btn btn-ghost h-9 w-9 !px-0" aria-label="Tutup">
            <X size={17} />
          </button>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Metric label="Net P&L" value={formatSignedCurrency(trade.netPnl)} valueClass={pnlColor(trade.netPnl)} />
          <Metric label="Return" value={formatPercent(trade.netPnlPercent)} valueClass={pnlColor(trade.netPnl)} />
          <Metric label="Position Size" value={formatCurrency(trade.entryValue)} />
          <Metric label="Nilai Jual" value={formatCurrency(trade.exitValue)} />
          <Metric label="Fee / Commission" value={formatCurrency(trade.commission)} />
          <Metric label="R : R" value={trade.riskReward === null ? "—" : `1 : ${formatNumber(trade.riskReward)}`} />
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <h4 className="section-title mb-3">Eksekusi</h4>
            <dl className="space-y-2.5 text-xs">
              {[
                ["Entry", `${formatDateTime(trade.entryDate)} @ ${formatCurrency(trade.entryPrice)}`],
                ["Exit", trade.isOpen ? "Masih OPEN" : `${formatDateTime(trade.exitDate)} @ ${formatCurrency(trade.exitPrice)}`],
                ["Shares", formatShares(trade.shares)],
                ["Gross P&L", formatSignedCurrency(trade.grossPnl)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 border-b pb-2">
                  <dt className="muted">{label}</dt>
                  <dd className="text-right font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h4 className="section-title mb-3">Rencana &amp; Evaluasi</h4>
            <dl className="space-y-2.5 text-xs">
              {[
                ["Target Price", formatCurrency(trade.targetPrice)],
                ["Stop Loss", formatCurrency(trade.stopLoss)],
                ["Risiko Rencana", formatCurrency(trade.plannedRisk)],
                ["Strategi", trade.strategy],
                ["Psikologi", trade.psychology ?? "—"],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 border-b pb-2">
                  <dt className="muted">{label}</dt>
                  <dd className="text-right font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {trade.notes && (
          <div className="mt-5 rounded-xl border p-3" style={{ background: "var(--panel-soft)" }}>
            <div className="muted mb-1 text-[10px] font-semibold uppercase tracking-wider">Catatan</div>
            <p className="whitespace-pre-wrap text-xs leading-relaxed">{trade.notes}</p>
          </div>
        )}

        {trade.chartImage && (
          <div className="mt-5">
            <div className="section-title mb-2 flex items-center gap-2">
              <ImageIcon size={14} /> Chart Entry
            </div>
            <img
              src={trade.chartImage}
              alt={`Chart ${trade.ticker}`}
              className="max-h-80 w-full rounded-xl border object-contain"
              style={{ background: "var(--panel-soft)" }}
            />
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn btn-ghost">
            Tutup
          </button>
          <Link href={`/trades/${trade.id}/edit`} prefetch className="btn btn-primary">
            <Pencil size={15} /> Edit Trade
          </Link>
        </div>
      </div>
    </div>
  );
}

function DeleteModal({
  trade,
  onCancel,
  onConfirm,
  pending,
}: {
  trade: EnrichedTrade;
  onCancel: () => void;
  onConfirm: () => void;
  pending: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="card w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-bold">Hapus trade ini?</h3>
        <p className="muted mt-2 text-sm">
          Trade <strong className="text-[var(--text)]">{trade.ticker}</strong> ({trade.side}) akan
          dihapus permanen dari jurnal. Tindakan ini tidak bisa dibatalkan.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={pending}>
            Batal
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={pending}>
            {pending ? "Menghapus…" : "Ya, hapus"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function TradeTable({
  trades,
  openTradeId,
  notice,
}: {
  trades: EnrichedTrade[];
  openTradeId?: string;
  notice?: string;
}) {
  const router = useRouter();
  const [filters, setFilters] = useState<FilterState>({
    ticker: "",
    side: ALL,
    status: ALL,
    strategy: ALL,
  });
  const [selectedId, setSelectedId] = useState<string | null>(openTradeId ?? null);
  const [deleting, setDeleting] = useState<EnrichedTrade | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(notice ?? "");

  useEffect(() => {
    if (openTradeId) setSelectedId(openTradeId);
  }, [openTradeId]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const tickers = useMemo(
    () => [...new Set(trades.map((t) => t.ticker))].sort(),
    [trades],
  );

  const filtered = useMemo(() => {
    const needle = filters.ticker.trim().toUpperCase();
    return trades.filter((trade) => {
      if (needle && !trade.ticker.includes(needle)) return false;
      if (filters.side !== ALL && trade.side !== filters.side) return false;
      if (filters.status !== ALL && trade.status !== filters.status) return false;
      if (filters.strategy !== ALL && trade.strategy !== filters.strategy) return false;
      return true;
    });
  }, [trades, filters]);

  const selected = trades.find((t) => t.id === selectedId) ?? null;

  function updateFilter(key: keyof FilterState, value: string) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  async function confirmDelete() {
    if (!deleting) return;
    setPending(true);
    setError("");
    try {
      const result = await deleteTrade(deleting.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDeleting(null);
      setSelectedId((id) => (id === result.id ? null : id));
      setToast("Trade berhasil dihapus.");
      router.refresh();
    } catch {
      setError("Gagal menghapus trade. Silakan coba lagi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="card flex items-center gap-2 border-emerald-500/30 px-4 py-3 text-sm text-emerald-400">
          <ArrowUpRight size={16} /> {toast}
        </div>
      )}
      {error && (
        <div className="card flex items-center gap-2 border-rose-500/30 px-4 py-3 text-sm text-rose-400">
          <X size={16} /> {error}
        </div>
      )}

      <div className="card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search size={15} className="muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className="input !pl-9"
              placeholder="Cari ticker…"
              value={filters.ticker}
              onChange={(e) => updateFilter("ticker", e.target.value.toUpperCase())}
            />
          </div>
          <select className="input" value={filters.side} onChange={(e) => updateFilter("side", e.target.value)}>
            <option value={ALL}>Semua Side</option>
            {SIDES.map((side) => (
              <option key={side} value={side}>{side}</option>
            ))}
          </select>
          <select className="input" value={filters.status} onChange={(e) => updateFilter("status", e.target.value)}>
            <option value={ALL}>Semua Status</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
          <select className="input" value={filters.strategy} onChange={(e) => updateFilter("strategy", e.target.value)}>
            <option value={ALL}>Semua Strategi</option>
            {STRATEGIES.map((strategy) => (
              <option key={strategy} value={strategy}>{strategy}</option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setFilters({ ticker: "", side: ALL, status: ALL, strategy: ALL })}
          >
            <X size={15} /> Reset Filter
          </button>
        </div>
        <div className="muted mt-3 text-[11px]">
          Menampilkan <strong className="text-[var(--text)]">{filtered.length}</strong> dari {trades.length} transaksi
          {tickers.length > 0 && ` · ${tickers.join(", ")}`}
        </div>
      </div>

      <div className="card overflow-hidden">
        {filtered.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr className="border-b text-[10px] font-bold uppercase tracking-wider muted">
                  <th className="px-4 py-3.5">Ticker / Strategi</th>
                  <th className="px-3 py-3.5">Side</th>
                  <th className="px-3 py-3.5">Entry</th>
                  <th className="px-3 py-3.5">Exit</th>
                  <th className="px-3 py-3.5 text-right">Shares</th>
                  <th className="px-3 py-3.5 text-right">Net P&amp;L</th>
                  <th className="px-3 py-3.5 text-right">Return</th>
                  <th className="px-3 py-3.5 text-right">R:R</th>
                  <th className="px-3 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((trade) => (
                  <tr key={trade.id} className="transition-colors hover:bg-[var(--panel-soft)]">
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => setSelectedId(trade.id)} className="text-left">
                        <div className="font-bold hover:text-[var(--accent)]">{trade.ticker}</div>
                        <div className="muted text-[11px]">{trade.strategy}</div>
                      </button>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`chip ${trade.side === "LONG" ? "text-emerald-400 bg-emerald-400/10 ring-emerald-400/20" : "text-sky-400 bg-sky-400/10 ring-sky-400/20"}`}
                      >
                        {trade.side}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <div>{formatDateTime(trade.entryDate)}</div>
                      <div className="muted">{formatCurrency(trade.entryPrice)}</div>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {trade.isOpen ? (
                        <span className="text-sky-400">OPEN</span>
                      ) : (
                        <>
                          <div>{formatDateTime(trade.exitDate)}</div>
                          <div className="muted">{formatCurrency(trade.exitPrice)}</div>
                        </>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right text-xs">{formatShares(trade.shares)}</td>
                    <td className={`px-3 py-3 text-right font-bold ${pnlColor(trade.netPnl)}`}>
                      {formatSignedCurrency(trade.netPnl)}
                    </td>
                    <td className={`px-3 py-3 text-right text-xs font-semibold ${pnlColor(trade.netPnl)}`}>
                      {trade.netPnl !== null && trade.netPnl < 0 ? (
                        <ArrowDownRight size={12} className="inline" />
                      ) : (
                        <ArrowUpRight size={12} className="inline" />
                      )}{" "}
                      {formatPercent(trade.netPnlPercent)}
                    </td>
                    <td className="px-3 py-3 text-right text-xs muted">
                      {trade.riskReward === null ? "—" : `1 : ${formatNumber(trade.riskReward)}`}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`chip ${statusColor[trade.status]}`}>{trade.status}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          className="btn btn-ghost h-8 w-8 !px-0"
                          title="Lihat detail"
                          onClick={() => setSelectedId(trade.id)}
                        >
                          <Eye size={14} />
                        </button>
                        <Link
                          href={`/trades/${trade.id}/edit`}
                          prefetch
                          className="btn btn-ghost h-8 w-8 !px-0"
                          title="Edit"
                        >
                          <Pencil size={14} />
                        </Link>
                        <button
                          type="button"
                          className="btn btn-danger h-8 w-8 !px-0"
                          title="Hapus"
                          onClick={() => setDeleting(trade)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-4 py-16 text-center">
            <p className="font-semibold">Tidak ada trade yang cocok dengan filter.</p>
            <p className="muted mt-1 text-sm">Ubah filter atau catat trade baru.</p>
            <Link href="/trades/new" prefetch className="btn btn-primary mt-5">
              Tambah Trade
            </Link>
          </div>
        )}
      </div>

      {selected && <DetailModal trade={selected} onClose={() => setSelectedId(null)} />}
      {deleting && (
        <DeleteModal
          trade={deleting}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
          pending={pending}
        />
      )}
    </div>
  );
}
