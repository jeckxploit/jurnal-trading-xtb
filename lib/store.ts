import { randomUUID } from "node:crypto";
import type { Prisma, ReviewNote, Trade } from "@prisma/client";
import { getPrisma } from "@/lib/prisma";

/**
 * Lapisan akses data yang aman tanpa database.
 *
 * - Jika DATABASE_URL tidak ada (default di Vercel tanpa DB) atau koneksi gagal,
 *   seluruh operasi memakai penyimpanan in-memory per instance server.
 * - Penyimpanan ini tidak persisten antar cold start — cocok untuk demo/preview.
 * - Saat DATABASE_URL tersedia, Prisma tetap dipakai seperti biasa; kegagalan
 *   koneksi tidak pernah melempar error ke halaman/action.
 */

interface MemoryStore {
  trades: Trade[];
  notes: ReviewNote[];
  dbUnavailable: boolean;
  dbError: string | null;
}

const globalStore = globalThis as typeof globalThis & { __jtStore?: MemoryStore };

function memory(): MemoryStore {
  if (!globalStore.__jtStore) {
    globalStore.__jtStore = {
      trades: [],
      notes: [],
      dbUnavailable: false,
      dbError: null,
    };
  }
  return globalStore.__jtStore;
}

function hasUsableDatabase(): boolean {
  if (process.env.JT_DISABLE_DB === "1") return false;
  if (memory().dbUnavailable) return false;

  const url = (process.env.DATABASE_URL ?? "").trim();
  if (!url) return false;
  // File SQLite tidak bisa ditulis di filesystem Vercel yang read-only.
  if (/^file:/i.test(url) && process.env.VERCEL === "1") return false;
  return true;
}

function markUnavailable(error: unknown): void {
  memory().dbUnavailable = true;
  const message = error instanceof Error ? error.message : String(error);
  memory().dbError = message;
  console.warn(`[data] Database tidak tersedia, beralih ke penyimpanan memori: ${message}`);
}

/**
 * Di Vercel, memori tidak aman untuk transaksi: setiap serverless invocation
 * punya memori sendiri dan bisa cold-start. Kembalikan alasan jika penulisan
 * tidak akan persisten, supaya UI tidak melaporkan "sukses" palsu.
 * Mode demo lokal (tanpa VERCEL) sengaja tetap memakai memori.
 */
export function getWriteBlocker(): string | null {
  if (process.env.VERCEL !== "1") return null;

  const state = memory();
  if (state.dbUnavailable) {
    const detail = state.dbError ? ` (${state.dbError})` : "";
    return (
      `Database tidak dapat diakses${detail}. Periksa DATABASE_URL di Vercel dan ` +
      `pastikan migrasi PostgreSQL sudah dijalankan (npm run db:deploy:postgres).`
    );
  }

  const url = (process.env.DATABASE_URL ?? "").trim();
  if (!url) {
    return (
      "DATABASE_URL belum diatur di Vercel. Tambahkan koneksi PostgreSQL di Project " +
      "Settings → Environment Variables, jalankan npm run db:deploy:postgres, lalu deploy ulang."
    );
  }
  if (process.env.JT_DISABLE_DB === "1") {
    return "JT_DISABLE_DB=1 aktif di Vercel, sehingga data tidak tersimpan permanen. Nonaktifkan variabel ini.";
  }
  if (/^file:/i.test(url)) {
    return "DATABASE_URL masih memakai SQLite (file:). Vercel bersifat read-only — ganti ke PostgreSQL.";
  }

  return null;
}

async function readWithFallback<T>(dbRead: () => Promise<T>, fallback: () => T): Promise<T> {
  if (!hasUsableDatabase()) return fallback();
  try {
    return await dbRead();
  } catch (error) {
    markUnavailable(error);
    return fallback();
  }
}

async function writeWithFallback<T>(dbWrite: () => Promise<T>, fallback: () => T): Promise<T> {
  // Selalu perbarui memori dulu agar state tetap konsisten bila DB gagal.
  const fallbackValue = fallback();
  if (!hasUsableDatabase()) return fallbackValue;
  try {
    return (await dbWrite()) ?? fallbackValue;
  } catch (error) {
    markUnavailable(error);
    return fallbackValue;
  }
}

function toCreateData(record: Trade): Prisma.TradeCreateInput {
  return {
    id: record.id,
    ticker: record.ticker,
    side: record.side,
    entryDate: record.entryDate,
    exitDate: record.exitDate,
    entryPrice: record.entryPrice,
    exitPrice: record.exitPrice,
    shares: record.shares,
    commission: record.commission,
    targetPrice: record.targetPrice,
    stopLoss: record.stopLoss,
    strategy: record.strategy,
    psychology: record.psychology,
    notes: record.notes,
    chartImage: record.chartImage,
    importKey: record.importKey,
    brokerNetPnl: record.brokerNetPnl,
    purchaseValue: record.purchaseValue,
    saleValue: record.saleValue,
    openConversionRate: record.openConversionRate,
    closeConversionRate: record.closeConversionRate,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function definedPatch<T extends object>(patch: T): Partial<T> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) result[key] = value;
  }
  return result as Partial<T>;
}

export interface TradeInput {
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
  chartImage: string | null;
  importKey?: string | null;
  brokerNetPnl?: number | null;
  purchaseValue?: number | null;
  saleValue?: number | null;
  openConversionRate?: number | null;
  closeConversionRate?: number | null;
}

export type TradePatch = Partial<TradeInput>;

function makeRecord(input: TradeInput): Trade {
  const now = new Date();
  return {
    id: randomUUID(),
    ticker: input.ticker,
    side: input.side,
    entryDate: input.entryDate,
    exitDate: input.exitDate ?? null,
    entryPrice: input.entryPrice,
    exitPrice: input.exitPrice ?? null,
    shares: input.shares,
    commission: input.commission,
    targetPrice: input.targetPrice ?? null,
    stopLoss: input.stopLoss ?? null,
    strategy: input.strategy,
    psychology: input.psychology ?? null,
    notes: input.notes ?? null,
    chartImage: input.chartImage ?? null,
    importKey: input.importKey ?? null,
    brokerNetPnl: input.brokerNetPnl ?? null,
    purchaseValue: input.purchaseValue ?? null,
    saleValue: input.saleValue ?? null,
    openConversionRate: input.openConversionRate ?? null,
    closeConversionRate: input.closeConversionRate ?? null,
    createdAt: now,
    updatedAt: now,
  };
}

export async function listTrades(): Promise<Trade[]> {
  return readWithFallback(
    async () => {
      const rows = await getPrisma().trade.findMany({ orderBy: { entryDate: "desc" } });
      memory().trades = rows; // jaga fallback tetap segar
      return rows;
    },
    () =>
      [...memory().trades].sort(
        (a, b) => new Date(b.entryDate).getTime() - new Date(a.entryDate).getTime(),
      ),
  );
}

export async function findTrade(id: string): Promise<Trade | null> {
  return readWithFallback(
    () => getPrisma().trade.findUnique({ where: { id } }),
    () => memory().trades.find((trade) => trade.id === id) ?? null,
  );
}

export async function createTrade(input: TradeInput): Promise<Trade> {
  const record = makeRecord(input);
  return writeWithFallback(
    async () => {
      await getPrisma().trade.create({ data: toCreateData(record) });
      return record;
    },
    () => {
      memory().trades.unshift(record);
      return record;
    },
  );
}

export async function createTrades(inputs: TradeInput[]): Promise<Trade[]> {
  const records = inputs.map(makeRecord);
  return writeWithFallback(
    async () => {
      await getPrisma().trade.createMany({ data: records.map(toCreateData) });
      return records;
    },
    () => {
      memory().trades.unshift(...records);
      return records;
    },
  );
}

export async function updateTrade(id: string, patch: TradePatch): Promise<Trade | null> {
  const existing = await findTrade(id);
  if (!existing) return null;

  const clean = definedPatch(patch);
  const updated: Trade = { ...existing, ...clean, updatedAt: new Date() };

  return writeWithFallback(
    async () => {
      await getPrisma().trade.update({
        where: { id },
        data: { ...clean, updatedAt: updated.updatedAt } as Prisma.TradeUpdateInput,
      });
      return updated;
    },
    () => {
      const index = memory().trades.findIndex((trade) => trade.id === id);
      if (index >= 0) memory().trades[index] = updated;
      else memory().trades.unshift(updated);
      return updated;
    },
  );
}

export async function deleteTrade(id: string): Promise<Trade | null> {
  const existing = await findTrade(id);
  if (!existing) return null;

  return writeWithFallback(
    async () => {
      await getPrisma().trade.delete({ where: { id } });
      return existing;
    },
    () => {
      memory().trades = memory().trades.filter((trade) => trade.id !== id);
      return existing;
    },
  );
}

export async function findReviewNote(
  periodType: string,
  periodKey: string,
): Promise<ReviewNote | null> {
  return readWithFallback(
    () =>
      getPrisma().reviewNote.findUnique({
        where: { periodType_periodKey: { periodType, periodKey } },
      }),
    () =>
      memory().notes.find(
        (note) => note.periodType === periodType && note.periodKey === periodKey,
      ) ?? null,
  );
}

export interface ReviewNoteInput {
  whatWorked: string;
  mistakes: string;
  nextGoals: string;
}

export async function upsertReviewNote(
  periodType: string,
  periodKey: string,
  input: ReviewNoteInput,
): Promise<ReviewNote> {
  const existing = await findReviewNote(periodType, periodKey);
  const now = new Date();
  const record: ReviewNote = {
    id: existing?.id ?? randomUUID(),
    periodType,
    periodKey,
    whatWorked: input.whatWorked,
    mistakes: input.mistakes,
    nextGoals: input.nextGoals,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  return writeWithFallback(
    async () => {
      await getPrisma().reviewNote.upsert({
        where: { periodType_periodKey: { periodType, periodKey } },
        create: {
          id: record.id,
          periodType,
          periodKey,
          whatWorked: record.whatWorked,
          mistakes: record.mistakes,
          nextGoals: record.nextGoals,
          createdAt: record.createdAt,
          updatedAt: record.updatedAt,
        },
        update: {
          whatWorked: record.whatWorked,
          mistakes: record.mistakes,
          nextGoals: record.nextGoals,
        },
      });
      return record;
    },
    () => {
      const index = memory().notes.findIndex(
        (note) => note.periodType === periodType && note.periodKey === periodKey,
      );
      if (index >= 0) memory().notes[index] = record;
      else memory().notes.unshift(record);
      return record;
    },
  );
}
