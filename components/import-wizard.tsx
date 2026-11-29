"use client";

import { AlertTriangle, ArrowRight, CheckCircle2, FileSpreadsheet, Loader2, RotateCcw, Upload } from "lucide-react";
import Papa from "papaparse";
import { useMemo, useState, type ChangeEvent } from "react";
import * as XLSX from "xlsx";
import { importTrades } from "@/app/actions";
import {
  EMPTY_MAPPING,
  IMPORT_FIELDS,
  autoDetectMapping,
  extractTable,
  mapRow,
  toImportedTradeInput,
  type ColumnMapping,
  type ParsedRow,
} from "@/lib/import";
import {
  formatCurrency,
  formatDateTime,
  formatShares,
  formatSignedCurrency,
  pnlColor,
} from "@/lib/trade";

type ImportSummary = { created: number; skipped: number; errors: string[] };

// Struktur ini mengikuti persis sheet "Closed Positions" pada trade.xlsx asli XTB:
// 4 baris metadata, header 25 kolom, baris transaksi, lalu baris total.
const SAMPLE_CSV_ROWS: string[][] = [
  ["Account number", "55545833"],
  ["Closed Positions"],
  ["Date from (UTC)", "2006-01-01 00:00:00"],
  ["Date to (UTC)", "2026-11-27 14:53:17"],
  ["Instrument", "Ticker", "Category", "Type", "Volume", "Open Price", "Open Time (UTC)", "Close Price", "Close Time (UTC)", "Product", "Profit/Loss", "Gross Profit", "Purchase Value", "Sale Value", "Stop Loss", "Take Profit", "Commission", "Margin", "Swap", "Rollover", "Open Conversion Rate", "Close Conversion Rate", "Close Origin", "Position ID", "Comment"],
  ["Apple", "AAPL.US", "STOCK", "BUY", "0,0032", "311,38", "2026-08-21 15:50:49", "346,44", "2026-11-25 15:31:06", "My Trades", "2520,5", "2520,5", "17728,23", "20248,73", "", "", "0", "", "", "", "17792", "18265", "xStation5", "2770684440", ""],
  ["Arista Networks", "ANET.US", "STOCK", "BUY", "0,0061", "163,48", "2026-11-02 20:50:48", "205,44", "2026-11-12 17:49:07", "My Trades", "4554,31", "4554,31", "18183,46", "22737,77", "", "", "0", "", "", "", "18234", "18144", "xStation5", "2911039708", ""],
  ["AMD", "AMD.US", "STOCK", "BUY", "0,0017", "609,48", "2026-09-21 18:16:13", "534,2", "2026-11-10 15:32:38", "My Trades", "-2269,97", "-2269,97", "18650,09", "16380,12", "", "", "0", "", "", "", "18000", "18037", "xStation5", "2828569674", ""],
  ["Profit/loss", "69042,29", "69042,29"],
];
const SAMPLE_CSV = SAMPLE_CSV_ROWS.map((row) => row.join(";")).join("\n");

export function ImportWizard({ blockedReason }: { blockedReason?: string | null }) {
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({ ...EMPTY_MAPPING });
  const [step, setStep] = useState<1 | 2>(1);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  const parsedRows = useMemo(
    () => rawRows.map((row, index) => mapRow(row, mapping, index)),
    [rawRows, mapping],
  );
  const dataRows = parsedRows.filter((row) => !row.isSummary);
  const validRows = dataRows.filter((row) => row.errors.length === 0);
  const summaryCount = parsedRows.length - dataRows.length;
  const visibleHeaders = headers.filter((header) => !header.startsWith("__col_"));

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setSummary(null);
    setFileName(file.name);

    try {
      const lower = file.name.toLowerCase();
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);

      // Deteksi tipe dari signature, bukan hanya ekstensi.
      const head = bytes.slice(0, 8);
      const isZip = head[0] === 0x50 && head[1] === 0x4b; // PK..
      const isOle = head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0;
      const wantsSpreadsheet =
        lower.endsWith(".xlsx") || lower.endsWith(".xls") || isZip || isOle;

      let rows: Record<string, unknown>[] = [];
      let foundHeaders: string[] = [];
      let spreadsheetMatrixFound = false;

      function parseCsvMatrix(text: string): unknown[][] {
        // XTB memakai ";" sebagai delimiter dan "," sebagai desimal.
        const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
        const semicolons = (firstLine.match(/;/g) ?? []).length;
        const commas = (firstLine.match(/,/g) ?? []).length;
        const delimiter = semicolons > commas ? ";" : undefined;
        const parsed = Papa.parse<unknown[]>(text, {
          header: false,
          skipEmptyLines: "greedy",
          ...(delimiter ? { delimiter } : {}),
        });
        return parsed.data.filter(
          (row) => Array.isArray(row) && row.some((cell) => String(cell ?? "").trim()),
        );
      }

      function applyMatrix(matrix: unknown[][]): boolean {
        const table = extractTable(matrix);
        if (!table || !table.rows.length) return false;
        foundHeaders = table.headers;
        rows = table.rows;
        return true;
      }

      function looksLikeCsv(text: string): boolean {
        // File binary (ZIP yang korup) hampir selalu mengandung null/control char.
        if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(text)) return false;
        const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
        return firstLine.includes(",") || firstLine.includes(";") || firstLine.includes("\t");
      }

      // SheetJS memanggil console.error (bukan throw) saat ZIP punya data descriptor
      // dengan signature 0x08074b50 — header non-standar yang sering dipakai broker.
      // Next.js dev overlay menangkap console.error ini, jadi kita diamkan sementara
      // hanya untuk pesan tersebut. XLSX.read bersifat sinkron sehingga aman.
      function readWorkbookSafe(data: Uint8Array, options: XLSX.ParsingOptions): XLSX.WorkBook | null {
        const originalError = console.error.bind(console);
        console.error = (...args: unknown[]) => {
          const message = args.map((arg) => String(arg)).join(" ");
          if (/Bad (un)?compressed size|Bad CRC32/.test(message)) return;
          originalError(...args);
        };
        try {
          return XLSX.read(data, options);
        } catch {
          return null;
        } finally {
          console.error = originalError;
        }
      }

      function extractFromWorkbook(workbook: XLSX.WorkBook | null): boolean {
        if (!workbook) return false;
        // XTB kadang meletakkan tabel di sheet kedua (mis. "Closed positions").
        for (const name of workbook.SheetNames) {
          const sheet = workbook.Sheets[name];
          if (!sheet) continue;
          try {
            const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
              header: 1,
              defval: "",
            });
            if (matrix.length) spreadsheetMatrixFound = true;
            if (applyMatrix(matrix)) return true;
          } catch {
            // Sheet ini gagal dikonversi — lanjut ke sheet berikutnya.
          }
        }
        return false;
      }

      let parsed = false;

      if (wantsSpreadsheet) {
        // Strategi 1 — SheetJS dengan cellDates.
        parsed = extractFromWorkbook(readWorkbookSafe(bytes, { type: "array", cellDates: true }));
        // Strategi 2 — tanpa cellDates (beberapa file broker gagal saat konversi tanggal).
        if (!parsed) parsed = extractFromWorkbook(readWorkbookSafe(bytes, { type: "array" }));
      }

      if (!parsed) {
        const text = new TextDecoder().decode(bytes);
        // Ekspor broker kadang berekstensi .xlsx tetapi isinya CSV — terima hanya jika
        // baris pertama benar-benar punya delimiter (bukan binary ZIP yang korup).
        const canTryCsv = !isOle && (!isZip || looksLikeCsv(text));
        if (canTryCsv && (lower.endsWith(".csv") || lower.endsWith(".txt") || looksLikeCsv(text))) {
          parsed = applyMatrix(parseCsvMatrix(text));
        }
      }

      if (!parsed) {
        if (spreadsheetMatrixFound) {
          throw new Error(
            "Sheet terbaca, tetapi baris header tabel tidak ditemukan. " +
              "Pastikan file memiliki kolom Ticker, Volume, Open Price, Open Time (UTC), " +
              "Close Price, Close Time (UTC), dan Profit/Loss. Jika tetap gagal, buka di " +
              "Excel/LibreOffice lalu Save As .csv dan unggah file tersebut.",
          );
        }
        if (wantsSpreadsheet) {
          throw new Error(
            "File .xlsx/.xls tidak dapat dibaca (kemungkinan header ZIP non-standar dari broker). " +
              "Buka file di Excel/LibreOffice lalu Save As / Export sebagai .csv, lalu unggah file .csv tersebut.",
          );
        }
        throw new Error("Gunakan file .csv, .xlsx, atau .xls.");
      }

      setHeaders(foundHeaders);
      setRawRows(rows);
      setMapping(autoDetectMapping(foundHeaders));
      setStep(2);
    } catch (caught) {
      // Selalu tampilkan pesan aman di UI; jangan pernah lempar error mentah ke overlay.
      setError(caught instanceof Error ? caught.message : "Gagal membaca file.");
      setStep(1);
    }
  }

  function reset() {
    setFileName("");
    setHeaders([]);
    setRawRows([]);
    setMapping({ ...EMPTY_MAPPING });
    setStep(1);
    setSummary(null);
    setError("");
  }

  async function save() {
    if (blockedReason) {
      setError(blockedReason);
      return;
    }
    if (!validRows.length) return;
    setPending(true);
    setError("");
    try {
      const result = await importTrades(validRows.map(toImportedTradeInput));
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSummary({ created: result.created, skipped: result.skipped, errors: result.errors });
    } catch {
      setError("Gagal menyimpan data import. Silakan coba lagi.");
    } finally {
      setPending(false);
    }
  }

  function downloadSample() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "contoh-ekspor-xtb.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {blockedReason && (
        <div className="card flex items-start gap-2 border-amber-500/30 px-4 py-3 text-xs text-amber-400">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            <strong className="font-bold">Penyimpanan permanen belum tersedia.</strong> {blockedReason}
          </span>
        </div>
      )}

      {error && (
        <div className="card flex items-center gap-2 border-rose-500/30 px-4 py-3 text-sm text-rose-400">
          <AlertTriangle size={16} /> {error}
        </div>
      )}

      {summary && (
        <div className="card border-emerald-500/30 p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-emerald-400">
            <CheckCircle2 size={18} /> Import selesai
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border p-3" style={{ background: "var(--panel-soft)" }}>
              <div className="muted text-[11px]">Transaksi tersimpan</div>
              <div className="mt-1 text-2xl font-bold">{summary.created}</div>
            </div>
            <div className="rounded-xl border p-3" style={{ background: "var(--panel-soft)" }}>
              <div className="muted text-[11px]">Duplikat / dilewati</div>
              <div className="mt-1 text-2xl font-bold">{summary.skipped}</div>
            </div>
          </div>
          {summary.errors.length > 0 && (
            <ul className="muted mt-3 max-h-32 overflow-y-auto text-[11px]">
              {summary.errors.map((message, index) => (
                <li key={index}>• {message}</li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={reset}>
              Import file lain
            </button>
            <a className="btn btn-ghost" href="/trades">
              Lihat riwayat trade
            </a>
          </div>
        </div>
      )}

      <section className="card p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="section-title">1. Unggah Ekspor XTB</h3>
            <p className="muted mt-1 text-xs">
              Ekspor Closed Positions / Transaction History dari xStation (CSV atau XLSX).
            </p>
          </div>
          <button type="button" className="btn btn-ghost text-xs" onClick={downloadSample}>
            Unduh contoh CSV
          </button>
        </div>
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-9 text-center transition-colors hover:border-[var(--accent)]"
          style={{ background: "var(--panel-soft)" }}>
          <Upload size={24} style={{ color: "var(--accent)" }} />
          <span className="text-sm font-semibold">
            {fileName || "Klik untuk memilih file CSV / XLSX"}
          </span>
          <span className="muted text-[11px]">Kolom akan terdeteksi otomatis, tetap bisa diubah manual.</span>
          <input
            type="file"
            accept=".csv,.txt,.xlsx,.xls"
            className="hidden"
            onChange={handleFile}
          />
        </label>
      </section>

      {step === 2 && (
        <>
          <section className="card p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="section-title">2. Pemetaan Kolom</h3>
                <p className="muted mt-1 text-xs">
                  Sesuaikan jika ekspor XTB Anda menggunakan nama kolom berbeda. Kosongkan jika tidak ada.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost text-xs"
                onClick={() => setMapping(autoDetectMapping(headers))}
              >
                <RotateCcw size={14} /> Deteksi ulang
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {IMPORT_FIELDS.map((field) => (
                <div key={field.key}>
                  <label className="label" htmlFor={`map-${field.key}`}>
                    {field.label} {field.required && <span className="text-rose-400">*</span>}
                  </label>
                  <select
                    id={`map-${field.key}`}
                    className="input text-xs"
                    value={mapping[field.key]}
                    onChange={(e) =>
                      setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                  >
                    <option value="">— Tidak dipetakan —</option>
                    {visibleHeaders.map((header) => (
                      <option key={header} value={header}>{header}</option>
                    ))}
                  </select>
                  <p className="muted mt-1 text-[10px]">{field.hint}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
              <div>
                <h3 className="section-title">3. Preview &amp; Simpan</h3>
                <p className="muted mt-1 text-xs">
                  {dataRows.length} transaksi · {validRows.length} valid ·{" "}
                  {dataRows.length - validRows.length} perlu diperbaiki
                  {summaryCount > 0 && ` · ${summaryCount} baris ringkasan dilewati`}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={save}
                disabled={pending || Boolean(blockedReason) || validRows.length === 0}
                title={blockedReason ?? undefined}
              >
                {pending ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />}
                {pending
                  ? "Menyimpan…"
                  : blockedReason
                    ? "Simpan dinonaktifkan"
                    : `Simpan ${validRows.length} Trade`}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-xs">
                <thead>
                  <tr className="border-b text-[10px] font-bold uppercase tracking-wider muted">
                    <th className="px-4 py-3">#</th>
                    <th className="px-3 py-3">Ticker</th>
                    <th className="px-3 py-3">Side</th>
                    <th className="px-3 py-3">Open</th>
                    <th className="px-3 py-3">Close</th>
                    <th className="px-3 py-3 text-right">Shares</th>
                    <th className="px-3 py-3 text-right">Harga</th>
                    <th className="px-3 py-3 text-right">Fee</th>
                    <th className="px-3 py-3 text-right">Net P&amp;L</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {parsedRows.slice(0, 15).map((row: ParsedRow) => (
                    <tr key={row.rowIndex}>
                      <td className="px-4 py-2.5 muted">{row.rowIndex + 1}</td>
                      <td className="px-3 py-2.5 font-bold">{row.ticker || "—"}</td>
                      <td className="px-3 py-2.5">{row.side || "—"}</td>
                      <td className="px-3 py-2.5 muted">
                        {row.entryDate ? formatDateTime(row.entryDate) : "—"}
                      </td>
                      <td className="px-3 py-2.5 muted">
                        {row.exitDate ? formatDateTime(row.exitDate) : "OPEN"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">
                        {formatShares(row.shares)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono muted">
                        {formatCurrency(row.entryPrice)} → {formatCurrency(row.exitPrice)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">{formatCurrency(row.commission)}</td>
                      <td className={`px-3 py-2.5 text-right font-bold ${pnlColor(row.netPnl)}`}>
                        {formatSignedCurrency(row.netPnl)}
                      </td>
                      <td className="px-4 py-2.5">
                        {row.isSummary ? (
                          <span className="chip text-slate-400 bg-slate-400/10 ring-slate-400/20">
                            Ringkasan — dilewati
                          </span>
                        ) : row.errors.length ? (
                          <span className="chip text-rose-400 bg-rose-400/10 ring-rose-400/20" title={row.errors.join("; ")}>
                            {row.errors[0]}
                          </span>
                        ) : (
                          <span className="chip text-emerald-400 bg-emerald-400/10 ring-emerald-400/20">
                            Siap
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {parsedRows.length > 15 && (
              <p className="muted border-t px-5 py-3 text-[11px]">
                Menampilkan 15 baris pertama dari {parsedRows.length} baris.
              </p>
            )}
          </section>

          <div className="card flex flex-wrap items-center gap-2 border-amber-500/20 p-4 text-[11px] text-amber-400">
            <AlertTriangle size={14} />
            Duplikat dideteksi dari sidik jari baris XTB dan kombinasi ticker/side/waktu/harga/volume.
            Transaksi yang sudah ada akan dilewati otomatis.
            <ArrowRight size={14} className="ml-auto hidden sm:block" />
          </div>
        </>
      )}
    </div>
  );
}
