"use server";

import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ImportedTradeInput } from "@/lib/import";
import type { PeriodType } from "@/lib/period";
import {
  createTrade as storeCreateTrade,
  createTrades as storeCreateTrades,
  deleteTrade as storeDeleteTrade,
  findTrade as storeFindTrade,
  getWriteBlocker,
  listTrades as storeListTrades,
  updateTrade as storeUpdateTrade,
  upsertReviewNote as storeUpsertReviewNote,
} from "@/lib/store";
import { PSYCHOLOGIES, SIDES, STRATEGIES } from "@/lib/trade";

export type ActionResult = { ok: false; error: string } | { ok: true; id: string };
export type ImportResult =
  | { ok: false; error: string }
  | { ok: true; created: number; skipped: number; errors: string[] };

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function numberValue(formData: FormData, key: string): number | null {
  const raw = text(formData, key);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function dateValue(formData: FormData, key: string): Date | null | "invalid" {
  const raw = text(formData, key);
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? "invalid" : date;
}

function fail(error: string): ActionResult {
  return { ok: false, error };
}

interface ValidatedTrade {
  ticker: string;
  side: string;
  entryDate: Date;
  exitDate: Date | null;
  entryPrice: number;
  exitPrice: number | null;
  shares: number;
  commission: number;
  targetPrice: number | null;
  stopLoss: number | null;
  strategy: string;
  psychology: string | null;
  notes: string | null;
}

function validate(formData: FormData): ValidatedTrade | string {
  const ticker = text(formData, "ticker").toUpperCase().replace(/\s+/g, "");
  const side = text(formData, "side").toUpperCase();
  const entryDate = dateValue(formData, "entryDate");
  const exitDate = dateValue(formData, "exitDate");
  const entryPrice = numberValue(formData, "entryPrice");
  const exitPrice = numberValue(formData, "exitPrice");
  const shares = numberValue(formData, "shares");
  const commissionRaw = numberValue(formData, "commission") ?? 0;
  const targetPrice = numberValue(formData, "targetPrice");
  const stopLoss = numberValue(formData, "stopLoss");
  const strategy = text(formData, "strategy");
  const psychology = text(formData, "psychology");
  const notes = text(formData, "notes");

  if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(ticker))
    return "Ticker saham tidak valid (contoh: NVDA, BRK.B).";
  if (!SIDES.includes(side as (typeof SIDES)[number])) return "Pilih arah posisi LONG atau SHORT.";
  if (!entryDate || entryDate === "invalid") return "Tanggal & waktu entry wajib diisi.";
  if (exitDate === "invalid") return "Tanggal & waktu exit tidak valid.";
  if (entryPrice === null || !Number.isFinite(entryPrice) || entryPrice <= 0)
    return "Harga entry harus lebih dari 0.";
  if (exitPrice !== null && (!Number.isFinite(exitPrice) || exitPrice <= 0))
    return "Harga exit harus lebih dari 0 atau dikosongkan untuk posisi OPEN.";
  if (shares === null || !Number.isFinite(shares) || shares <= 0)
    return "Jumlah shares harus lebih dari 0.";
  if (!Number.isFinite(commissionRaw) || commissionRaw < 0)
    return "Commission / fee tidak boleh negatif.";
  if (targetPrice !== null && (!Number.isFinite(targetPrice) || targetPrice <= 0))
    return "Target price harus lebih dari 0 atau dikosongkan.";
  if (stopLoss !== null && (!Number.isFinite(stopLoss) || stopLoss <= 0))
    return "Stop loss harus lebih dari 0 atau dikosongkan.";
  if (!STRATEGIES.includes(strategy as (typeof STRATEGIES)[number]))
    return "Pilih tag strategi yang tersedia.";
  if (
    psychology &&
    !PSYCHOLOGIES.includes(psychology as (typeof PSYCHOLOGIES)[number])
  )
    return "Pilih tag psikologi yang tersedia.";
  if ((exitPrice !== null) !== (exitDate !== null))
    return "Harga exit dan tanggal exit harus diisi berdua, atau dikosongkan untuk posisi OPEN.";
  if (exitDate && exitDate < entryDate) return "Tanggal exit tidak boleh sebelum tanggal entry.";

  return {
    ticker,
    side,
    entryDate,
    exitDate: exitDate || null,
    entryPrice,
    exitPrice,
    shares,
    commission: commissionRaw,
    targetPrice,
    stopLoss,
    strategy,
    psychology: psychology || null,
    notes: notes || null,
  };
}

async function saveChartImage(file: FormDataEntryValue | null, previous?: string | null): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return previous ?? null;

  const extension = IMAGE_EXTENSIONS[file.type];
  if (!extension) throw new Error("Format gambar harus PNG, JPG, WEBP, atau GIF.");
  if (file.size > MAX_IMAGE_SIZE) throw new Error("Ukuran gambar maksimal 5 MB.");

  const directory = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(directory, { recursive: true });
  const fileName = `${Date.now()}-${randomUUID()}.${extension}`;
  await fs.writeFile(path.join(directory, fileName), Buffer.from(await file.arrayBuffer()));

  if (previous?.startsWith("/uploads/")) {
    const oldPath = path.join(directory, path.basename(previous));
    await fs.unlink(oldPath).catch(() => undefined);
  }

  return `/uploads/${fileName}`;
}

function refresh() {
  revalidatePath("/");
  revalidatePath("/trades");
  revalidatePath("/evaluasi");
  revalidatePath("/evaluasi/print");
}

export async function createTrade(formData: FormData): Promise<ActionResult | void> {
  const blocked = getWriteBlocker();
  if (blocked) return fail(blocked);

  const data = validate(formData);
  if (typeof data === "string") return fail(data);

  let chartImage: string | null = null;
  try {
    chartImage = await saveChartImage(formData.get("chartImage"));
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Gagal mengunggah gambar.");
  }

  const trade = await storeCreateTrade({ ...data, chartImage });
  const failed = getWriteBlocker();
  if (failed) return fail(failed);

  refresh();
  redirect(`/trades?created=${trade.id}`);
}

export async function updateTrade(id: string, formData: FormData): Promise<ActionResult | void> {
  const blocked = getWriteBlocker();
  if (blocked) return fail(blocked);

  const existing = await storeFindTrade(id);
  if (!existing) return fail("Transaksi tidak ditemukan.");

  const data = validate(formData);
  if (typeof data === "string") return fail(data);

  const removeImage = text(formData, "removeImage") === "true";
  let chartImage = existing.chartImage;
  try {
    chartImage = await saveChartImage(
      formData.get("chartImage"),
      removeImage ? null : existing.chartImage,
    );
    if (removeImage && existing.chartImage?.startsWith("/uploads/")) {
      await fs
        .unlink(path.join(process.cwd(), "public", "uploads", path.basename(existing.chartImage)))
        .catch(() => undefined);
    }
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Gagal mengunggah gambar.");
  }

  await storeUpdateTrade(id, { ...data, chartImage });
  const failed = getWriteBlocker();
  if (failed) return fail(failed);

  refresh();
  redirect(`/trades?updated=${id}`);
}

export async function deleteTrade(id: string): Promise<ActionResult> {
  const blocked = getWriteBlocker();
  if (blocked) return fail(blocked);

  const existing = await storeFindTrade(id);
  if (!existing) return fail("Transaksi tidak ditemukan.");

  await storeDeleteTrade(id);
  const failed = getWriteBlocker();
  if (failed) return fail(failed);
  if (existing.chartImage?.startsWith("/uploads/")) {
    await fs
      .unlink(path.join(process.cwd(), "public", "uploads", path.basename(existing.chartImage)))
      .catch(() => undefined);
  }

  refresh();
  return { ok: true, id };
}

function compositeKey(row: {
  ticker: string;
  side: string;
  entryDate: string | Date;
  exitDate: string | Date | null;
  entryPrice: number;
  exitPrice: number | null;
  shares: number;
}): string {
  const iso = (value: string | Date | null) =>
    value ? new Date(value).toISOString() : "OPEN";
  return [
    row.ticker.toUpperCase(),
    row.side.toUpperCase(),
    iso(row.entryDate),
    iso(row.exitDate),
    row.entryPrice.toFixed(4),
    row.exitPrice === null ? "" : row.exitPrice.toFixed(4),
    row.shares.toFixed(4),
  ].join("|");
}

export async function importTrades(rows: ImportedTradeInput[]): Promise<ImportResult> {
  if (!Array.isArray(rows) || rows.length === 0)
    return { ok: false, error: "Tidak ada baris valid untuk diimpor." };
  if (rows.length > 2000)
    return { ok: false, error: "Maksimal 2000 baris per sekali import." };

  const existing = await storeListTrades();
  // Di Vercel tanpa database permanen, tulisan hanya masuk memori instance ini
  // dan akan hilang/hidden di request berikutnya. Lebih baik gagal dengan pesan
  // jelas daripada melaporkan import berhasil.
  const blocker = getWriteBlocker();
  if (blocker) return { ok: false, error: blocker };

  const usedKeys = new Set<string>();
  const usedComposites = new Set<string>();

  for (const trade of existing) {
    if (trade.importKey) usedKeys.add(trade.importKey);
    usedComposites.add(compositeKey(trade));
  }

  const toCreate: ImportedTradeInput[] = [];
  const errors: string[] = [];
  let skipped = 0;

  for (const [index, row] of rows.entries()) {
    const rowNumber = index + 1;
    if (
      !/^[A-Z][A-Z0-9.\-]{0,9}$/.test(row.ticker) ||
      !SIDES.includes(row.side as (typeof SIDES)[number]) ||
      !row.importKey ||
      Number.isNaN(new Date(row.entryDate).getTime()) ||
      (row.exitDate !== null && Number.isNaN(new Date(row.exitDate).getTime())) ||
      !Number.isFinite(row.entryPrice) ||
      row.entryPrice <= 0 ||
      (row.exitPrice !== null && (!Number.isFinite(row.exitPrice) || row.exitPrice <= 0)) ||
      !Number.isFinite(row.shares) ||
      row.shares <= 0 ||
      !Number.isFinite(row.commission) ||
      (row.brokerNetPnl !== null && !Number.isFinite(row.brokerNetPnl)) ||
      (row.purchaseValue !== null && !Number.isFinite(row.purchaseValue)) ||
      (row.saleValue !== null && !Number.isFinite(row.saleValue)) ||
      (row.openConversionRate !== null && !Number.isFinite(row.openConversionRate)) ||
      (row.closeConversionRate !== null && !Number.isFinite(row.closeConversionRate)) ||
      (row.exitDate !== null) !== (row.exitPrice !== null)
    ) {
      errors.push(`Baris ${rowNumber}: data tidak lengkap atau tidak valid.`);
      skipped += 1;
      continue;
    }

    const key = row.importKey;
    const composite = compositeKey(row);
    if (usedKeys.has(key) || usedComposites.has(composite)) {
      skipped += 1;
      continue;
    }

    usedKeys.add(key);
    usedComposites.add(composite);
    toCreate.push(row);
  }

  if (toCreate.length) {
    await storeCreateTrades(
      toCreate.map((row) => ({
        ...row,
        entryDate: new Date(row.entryDate),
        exitDate: row.exitDate ? new Date(row.exitDate) : null,
        strategy: row.strategy.slice(0, 100) || "Import XTB",
        psychology: row.psychology?.slice(0, 100) || null,
        notes: row.notes?.slice(0, 1000) || null,
        targetPrice: null,
        stopLoss: null,
        chartImage: null,
      })),
    );
    const failed = getWriteBlocker();
    if (failed) return { ok: false, error: failed };
  }

  refresh();
  return { ok: true, created: toCreate.length, skipped, errors };
}

export async function saveReviewNote(input: {
  periodType: PeriodType;
  periodKey: string;
  whatWorked: string;
  mistakes: string;
  nextGoals: string;
}): Promise<ActionResult> {
  const blocked = getWriteBlocker();
  if (blocked) return fail(blocked);

  const { periodType, periodKey } = input;
  const validKey =
    periodType === "WEEKLY" ? /^\d{4}-W\d{1,2}$/.test(periodKey) : /^\d{4}-\d{2}$/.test(periodKey);

  if ((periodType !== "WEEKLY" && periodType !== "MONTHLY") || !validKey)
    return fail("Periode evaluasi tidak valid.");

  const clean = (value: string) => (value || "").trim().slice(0, 5000);
  const note = await storeUpsertReviewNote(periodType, periodKey, {
    whatWorked: clean(input.whatWorked),
    mistakes: clean(input.mistakes),
    nextGoals: clean(input.nextGoals),
  });
  const failed = getWriteBlocker();
  if (failed) return fail(failed);

  refresh();
  return { ok: true, id: note.id };
}

