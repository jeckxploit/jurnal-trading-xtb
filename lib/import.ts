export const IMPORT_FIELDS = [
  { key: "symbol", label: "Ticker / Symbol", hint: "AAPL.US, NVDA, AAPL_US", required: true },
  {
    key: "side",
    label: "Type / Side",
    hint: "Buy/Sell — kosongkan untuk format XTB Tanpa kolom Type (akan diinfer)",
    required: false,
  },
  { key: "volume", label: "Volume / Shares", hint: "0032, 0,0032, atau 32", required: true },
  { key: "openTime", label: "Open Time (UTC)", hint: "2026-08-21 15:50:49", required: true },
  {
    key: "closeTime",
    label: "Close Time (UTC)",
    hint: "Kosongkan jika posisi masih OPEN",
    required: false,
  },
  { key: "openPrice", label: "Open Price", hint: "311,38", required: true },
  { key: "closePrice", label: "Close Price", hint: "346,44", required: false },
  { key: "commission", label: "Commission / Fee", hint: "Komisi broker (jika ada)", required: false },
  { key: "swap", label: "Swap", hint: "Biaya swap / overnight (jika ada)", required: false },
  { key: "profit", label: "Profit/Loss / Gross Profit", hint: "2520,5 atau -2269,97", required: false },
  {
    key: "purchaseValue",
    label: "Purchase Value (opsional)",
    hint: "17728,23 — fallback profit = Sale − Purchase",
    required: false,
  },
  {
    key: "saleValue",
    label: "Sale Value (opsional)",
    hint: "20248,73 — fallback profit = Sale − Purchase",
    required: false,
  },
  {
    key: "openConversionRate",
    label: "Open Conversion Rate (opsional)",
    hint: "17792 — kurs saat open",
    required: false,
  },
  {
    key: "closeConversionRate",
    label: "Close Conversion Rate (opsional)",
    hint: "18265 — kurs saat close",
    required: false,
  },
  { key: "strategy", label: "Strategi (opsional)", hint: "Kolom tag strategi bila ada", required: false },
  { key: "psychology", label: "Psikologi (opsional)", hint: "Kolom evaluasi bila ada", required: false },
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number]["key"];
export type ColumnMapping = Record<ImportField, string>;

export const EMPTY_MAPPING: ColumnMapping = {
  symbol: "",
  side: "",
  volume: "",
  openTime: "",
  closeTime: "",
  openPrice: "",
  closePrice: "",
  commission: "",
  swap: "",
  profit: "",
  purchaseValue: "",
  saleValue: "",
  openConversionRate: "",
  closeConversionRate: "",
  strategy: "",
  psychology: "",
};

export type ParsedRow = {
  rowIndex: number;
  ticker: string;
  side: "LONG" | "SHORT" | "";
  entryDate: string;
  exitDate: string | null;
  entryPrice: number | null;
  exitPrice: number | null;
  shares: number | null;
  commission: number;
  netPnl: number | null;
  strategy: string;
  psychology: string | null;
  importKey: string;
  errors: string[];
  /** Baris ringkasan/total tanpa ticker atau tanggal valid — dilewati saat import. */
  isSummary: boolean;
  /** Nilai persis dari laporan broker (currency report, bukan USD harga saham). */
  brokerNetPnl: number | null;
  purchaseValue: number | null;
  saleValue: number | null;
  openConversionRate: number | null;
  closeConversionRate: number | null;
};

export type ImportedTradeInput = {
  ticker: string;
  side: "LONG" | "SHORT";
  entryDate: string;
  exitDate: string | null;
  entryPrice: number;
  exitPrice: number | null;
  shares: number;
  commission: number;
  strategy: string;
  psychology: string | null;
  notes: string | null;
  importKey: string;
  brokerNetPnl: number | null;
  purchaseValue: number | null;
  saleValue: number | null;
  openConversionRate: number | null;
  closeConversionRate: number | null;
};

const ALIASES: Record<ImportField, string[]> = {
  symbol: ["ticker", "symbol", "instrument", "simbol", "kode", "stock", "asset"],
  side: ["type", "side", "direction", "positiontype", "arah", "tipe", "posisi"],
  volume: ["volume", "shares", "qty", "quantity", "lots", "lot", "jumlah", "ukuran"],
  // Header XTB: "Open Time (UTC)" -> norm "opentimeutc"
  openTime: ["opentimeutc", "opentime", "opendate", "openingtime", "startdate", "starttime", "entrytime", "entrydate", "waktuentry"],
  // Header XTB: "Close Time (UTC)" -> norm "closetimeutc"
  closeTime: ["closetimeutc", "closetime", "closedate", "closingtime", "enddate", "endtime", "exittime", "exitdate", "waktuexit"],
  openPrice: ["openprice", "openingprice", "entryprice", "buyprice", "hargaentry"],
  closePrice: ["closeprice", "closingprice", "exitprice", "sellprice", "hargaexit"],
  commission: ["commission", "commissions", "fee", "fees", "komisi", "biaya"],
  swap: ["swap", "swapfee", "overnight", "rollover"],
  // Header XTB: "Profit/Loss", "Gross Profit" -> norm "profitloss", "grossprofit"
  profit: ["profitloss", "grossprofit", "profit", "netprofit", "pnl", "netpnl", "result", "keuntungan"],
  purchaseValue: ["purchasevalue", "buyvalue", "openvalue", "totalbuy"],
  saleValue: ["salevalue", "sellvalue", "closevalue", "totalsell"],
  openConversionRate: ["openconversionrate", "openfxrate", "openrate"],
  closeConversionRate: ["closeconversionrate", "closefxrate", "closerate"],
  strategy: ["strategy", "strategi", "tagstrategi", "setup"],
  psychology: ["psychology", "psikologi", "evaluasi", "emotion", "mindset"],
};

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

const INSTRUMENT_TYPE = /^(?:STOCK|STOCKS|SHARE|SHARES|EQUITY|EQUITIES|ETF|ETFS|CFD|FOREX|FX|FUTURE|FUTURES|INDEX|CRYPTO)$/i;

/**
 * Ekspor XTB kadang menyisipkan kolom "Type" (mis. STOCK) setelah Ticker tanpa
 * menuliskannya di header. PapaParse/XLSX akan menggeser kolom berikutnya.
 * Fungsi ini membuang token tersebut dan memetakan ulang ke header yang ada.
 */
export function normalizeRowValues(values: unknown[], headers: string[]): Record<string, unknown> {
  let normalized = values;
  if (values.length > headers.length && INSTRUMENT_TYPE.test(String(values[1] ?? "").trim())) {
    normalized = [values[0], ...values.slice(2)];
  }
  const row: Record<string, unknown> = {};
  headers.forEach((header, index) => {
    row[header] = normalized[index] ?? "";
  });
  return row;
}

const HEADER_HINTS: ImportField[] = [
  "symbol",
  "side",
  "volume",
  "openTime",
  "closeTime",
  "openPrice",
  "closePrice",
  "profit",
  "purchaseValue",
  "saleValue",
  "commission",
  "swap",
];

/**
 * Cari baris header yang sebenarnya dari sebuah matriks sheet/CSV.
 * Ekspor XTB sering memuat judul, baris kosong, atau metadata di atas tabel.
 * Kolom kosong diberi placeholder agar posisi sel tidak bergeser.
 */
export function extractTable(
  matrix: unknown[][],
): { headers: string[]; rows: Record<string, unknown>[] } | null {
  let bestIndex = -1;
  let bestHeaders: string[] = [];
  let bestScore = 0;

  const limit = Math.min(matrix.length, 50);
  for (let index = 0; index < limit; index += 1) {
    const cells = matrix[index] ?? [];
    const headers = cells.map((cell, col) => {
      const text = String(cell ?? "")
        .replace(/\u00a0/g, " ")
        .trim();
      return text || `__col_${col}`;
    });
    const namedHeaders = headers.filter((header) => !header.startsWith("__col_"));
    if (namedHeaders.length < 3) continue;

    const mapping = autoDetectMapping(headers);
    const mappedFields = Object.values(mapping).filter(Boolean).length;
    const coreFields = HEADER_HINTS.filter((field) => mapping[field]).length;
    const score = coreFields * 10 + mappedFields;
    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
      bestHeaders = headers;
    }
  }

  if (bestIndex < 0 || bestScore < 25) return null;

  const rows = matrix
    .slice(bestIndex + 1)
    .filter((cells) => cells.some((cell) => String(cell ?? "").trim()))
    .map((cells) => normalizeRowValues(cells, bestHeaders))
    .filter((row) => Object.values(row).some((value) => String(value ?? "").trim()));

  return { headers: bestHeaders, rows };
}

export function autoDetectMapping(headers: string[]): ColumnMapping {
  const normalized = headers.map((header) => ({ header, key: normalizeHeader(header) }));
  const mapping = { ...EMPTY_MAPPING };

  for (const field of IMPORT_FIELDS) {
    const aliases = ALIASES[field.key];
    // Prioritas alias lebih penting daripada urutan kolom: XTB punya
    // "Instrument" (nama perusahaan) SEBELUM "Ticker" (kode saham).
    let matched = false;
    for (const alias of aliases) {
      const exact = normalized.find((item) => item.key === alias);
      if (exact) {
        mapping[field.key] = exact.header;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    const partial = normalized.find((item) =>
      aliases.some((alias) => alias.length >= 4 && item.key.includes(alias)),
    );
    if (partial) mapping[field.key] = partial.header;
  }

  return mapping;
}

export function normalizeSymbol(raw: unknown): string {
  let value = String(raw ?? "")
    .trim()
    .toUpperCase();
  value = value.replace(/\s*(?:US|USA|NASDAQ|NYSE)\s*$/, "").replace(/[._\-]+$/, "");
  value = value.replace(/^[A-Z]+:/, "");
  value = value.replace(/[._\-](?:US|USA|NASDAQ|NYSE)$/, "");
  value = value.replace(/[\s_]+/g, "");
  return value.replace(/[^A-Z0-9.\-]/g, "");
}

export function normalizeSide(raw: unknown): "LONG" | "SHORT" | "" {
  const value = String(raw ?? "")
    .trim()
    .toUpperCase();
  if (!value) return "";
  if (value.startsWith("L") || value === "B" || value.includes("BUY")) return "LONG";
  if (value.startsWith("S") || value.includes("SELL")) return "SHORT";
  return "";
}

export function parseCellNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;

  let value = String(raw).trim();
  const negative = /^\(.*\)$/.test(value);
  value = value.replace(/[()]/g, "").replace(/[\s\u00a0]/g, "");
  value = value.replace(/[^0-9,.\-]/g, "");

  const lastComma = value.lastIndexOf(",");
  const lastDot = value.lastIndexOf(".");
  let normalized = value;

  if (lastComma >= 0 && lastDot >= 0) {
    const decimalSeparator = lastComma > lastDot ? "," : ".";
    const thousandSeparator = decimalSeparator === "," ? "." : ",";
    normalized = value.split(thousandSeparator).join("").replace(decimalSeparator, ".");
  } else if (lastComma >= 0) {
    if (/^\d{1,3}(,\d{3})+$/.test(value)) normalized = value.split(",").join("");
    else normalized = value.replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(value)) {
    normalized = value.split(".").join("");
  }

  const result = Number(normalized);
  if (!Number.isFinite(result)) return null;
  return negative ? -result : result;
}

export function parseCellDate(raw: unknown): string {
  if (raw === null || raw === undefined || raw === "") return "";
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? "" : raw.toISOString();
  }
  if (typeof raw === "number") {
    // XTB menyimpan datetime sebagai serial Excel dengan pecahan detik.
    // Laporan menampilkan detik pembulatan, jadi samakan di sini juga.
    const millis = Math.round((raw - 25569) * 86400 * 1000);
    const rounded = Math.round(millis / 1000) * 1000;
    const date = new Date(rounded);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString();
  }

  let value = String(raw).trim();
  if (!value) return "";

  const ymd = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (ymd) {
    const date = new Date(
      Date.UTC(
        Number(ymd[1]),
        Number(ymd[2]) - 1,
        Number(ymd[3]),
        Number(ymd[4] ?? 0),
        Number(ymd[5] ?? 0),
        Number(ymd[6] ?? 0),
      ),
    );
    return Number.isNaN(date.getTime()) ? "" : date.toISOString();
  }

  const dmy = value.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (dmy && Number(dmy[2]) <= 12) {
    const date = new Date(
      Date.UTC(
        Number(dmy[3]),
        Number(dmy[2]) - 1,
        Number(dmy[1]),
        Number(dmy[4] ?? 0),
        Number(dmy[5] ?? 0),
        Number(dmy[6] ?? 0),
      ),
    );
    return Number.isNaN(date.getTime()) ? "" : date.toISOString();
  }

  const direct = new Date(value);
  if (!Number.isNaN(direct.getTime()) && /\d{4}/.test(value)) return direct.toISOString();

  return "";
}

function hash(value: string): string {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return (result >>> 0).toString(16).padStart(8, "0");
}

export function makeImportKey(row: {
  ticker: string;
  side: string;
  entryDate: string;
  exitDate: string | null;
  entryPrice: number | null;
  exitPrice: number | null;
  shares: number | null;
  netPnl: number | null;
}): string {
  const raw = [
    row.ticker,
    row.side,
    row.entryDate,
    row.exitDate ?? "OPEN",
    row.entryPrice ?? "",
    row.exitPrice ?? "",
    row.shares ?? "",
    row.netPnl === null ? "" : row.netPnl.toFixed(2),
  ].join("|");
  return `xtb-${hash(raw)}-${raw.length}`;
}

export function mapRow(
  row: Record<string, unknown>,
  mapping: ColumnMapping,
  rowIndex: number,
): ParsedRow {
  const pick = (field: ImportField): unknown => {
    const column = mapping[field];
    return column ? row[column] : undefined;
  };

  const ticker = normalizeSymbol(pick("symbol"));
  let side = normalizeSide(pick("side"));
  const entryDate = parseCellDate(pick("openTime"));
  const exitDate = parseCellDate(pick("closeTime"));
  const entryPrice = parseCellNumber(pick("openPrice"));
  const exitPrice = parseCellNumber(pick("closePrice"));
  const shares = parseCellNumber(pick("volume"));
  const commission = parseCellNumber(pick("commission")) ?? 0;
  const swap = parseCellNumber(pick("swap")) ?? 0;
  const purchaseValue = parseCellNumber(pick("purchaseValue"));
  const saleValue = parseCellNumber(pick("saleValue"));
  // Kurs XTB hanya disimpan sebagai metadata. P&L/Purchase/Sale Value sudah
  // dalam currency laporan (IDR) dan TIDAK dibagi/dikonversi ke USD.
  const openConversionRate = parseCellNumber(pick("openConversionRate"));
  const closeConversionRate = parseCellNumber(pick("closeConversionRate"));

  // XTB: Profit/Loss = Sale Value − Purchase Value (sudah bersih).
  // Gunakan keduanya sebagai dasar perhitungan supaya fee tidak salah tafsir.
  const profitRaw = parseCellNumber(pick("profit"));
  const valueProfit =
    purchaseValue !== null && saleValue !== null ? saleValue - purchaseValue : null;
  const reportedProfit = profitRaw ?? valueProfit;

  const strategyRaw = String(pick("strategy") ?? "").trim();
  const psychologyRaw = String(pick("psychology") ?? "").trim();
  const errors: string[] = [];

  // Baris ringkasan/total di bawah tabel XTB tidak punya ticker atau tanggal valid.
  const isSummary = !ticker || !entryDate;
  if (isSummary) {
    return {
      rowIndex,
      ticker,
      side,
      entryDate,
      exitDate: exitDate || null,
      entryPrice,
      exitPrice,
      shares,
      commission,
      netPnl: null,
      strategy: strategyRaw || "Import XTB",
      psychology: psychologyRaw || null,
      importKey: "",
      errors: [],
      isSummary: true,
      brokerNetPnl: null,
      purchaseValue,
      saleValue,
      openConversionRate,
      closeConversionRate,
    };
  }

  // Ekspor XTB tidak punya kolom Type — infer arah posisi dari arah harga vs P&L.
  // Harga naik + untung / harga turun + rugi => LONG. Sebaliknya => SHORT.
  if (!side && entryPrice !== null && exitPrice !== null) {
    const priceUp = exitPrice >= entryPrice;
    const profitable = reportedProfit === null || reportedProfit >= 0;
    side = priceUp === profitable ? "LONG" : "SHORT";
  }

  if (!ticker) errors.push("Symbol tidak ditemukan");
  if (!side) errors.push("Side tidak dikenali");
  if (!entryDate) errors.push("Open time tidak valid");
  if (entryPrice === null || entryPrice <= 0) errors.push("Open price tidak valid");
  if (shares === null || shares <= 0) errors.push("Volume tidak valid");
  if (exitDate && (exitPrice === null || exitPrice <= 0)) errors.push("Close price tidak valid");
  if (!exitDate && exitPrice !== null) errors.push("Close time tidak ditemukan");

  const priceGross =
    entryPrice && exitPrice && shares && side
      ? side === "LONG"
        ? (exitPrice - entryPrice) * shares
        : (entryPrice - exitPrice) * shares
      : null;
  const gross = valueProfit ?? priceGross;

  let calculatedNet: number | null;
  let effectiveCommission: number;
  if (gross !== null && reportedProfit !== null) {
    // P&L broker dipertahankan; selisihnya disimpan sebagai commission/fee.
    calculatedNet = reportedProfit;
    effectiveCommission = gross - reportedProfit;
  } else if (gross !== null) {
    effectiveCommission = commission + swap;
    calculatedNet = gross - effectiveCommission;
  } else {
    effectiveCommission = commission + swap;
    calculatedNet = reportedProfit;
  }

  const importKey = makeImportKey({
    ticker,
    side,
    entryDate,
    exitDate: exitDate || null,
    entryPrice,
    exitPrice,
    shares,
    netPnl: calculatedNet,
  });

  return {
    rowIndex,
    ticker,
    side,
    entryDate,
    exitDate: exitDate || null,
    entryPrice,
    exitPrice,
    shares,
    commission: Number(effectiveCommission.toFixed(4)),
    netPnl: calculatedNet === null ? null : Number(calculatedNet.toFixed(4)),
    strategy: strategyRaw || "Import XTB",
    psychology: psychologyRaw || null,
    importKey,
    errors,
    isSummary: false,
    brokerNetPnl: reportedProfit,
    purchaseValue,
    saleValue,
    openConversionRate,
    closeConversionRate,
  };
}

export function toImportedTradeInput(row: ParsedRow): ImportedTradeInput {
  return {
    ticker: row.ticker,
    side: row.side as "LONG" | "SHORT",
    entryDate: row.entryDate,
    exitDate: row.exitDate,
    entryPrice: row.entryPrice as number,
    exitPrice: row.exitPrice,
    shares: row.shares as number,
    commission: row.commission,
    strategy: row.strategy,
    psychology: row.psychology,
    notes: `Diimpor dari XTB${row.netPnl !== null ? " · P&L sesuai laporan broker" : " · posisi OPEN"}`,
    importKey: row.importKey,
    brokerNetPnl: row.brokerNetPnl,
    purchaseValue: row.purchaseValue,
    saleValue: row.saleValue,
    openConversionRate: row.openConversionRate,
    closeConversionRate: row.closeConversionRate,
  };
}
