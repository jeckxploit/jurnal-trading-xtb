import { formatPeriodLabel, type PeriodType } from "@/lib/period";
import { getReportData } from "@/lib/report";
import { formatDateTime, formatShares } from "@/lib/trade";

export const dynamic = "force-dynamic";

function escapeCsv(value: unknown): string {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(rows: unknown[][]): string {
  return rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n");
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const type: PeriodType = params.get("type") === "WEEKLY" ? "WEEKLY" : "MONTHLY";
  const period = params.get("period") ?? "";
  if (!period) return new Response("Periode tidak valid.", { status: 400 });

  const { analytics, trades } = await getReportData(type, period);

  const rows: unknown[][] = [
    ["LAPORAN JURNAL TRADING"],
    ["Periode", formatPeriodLabel(type, period)],
    ["Jenis", type === "WEEKLY" ? "Mingguan" : "Bulanan"],
    ["Net P&L (IDR)", analytics.totalNetPnl.toFixed(2)],
    ["Win Rate (%)", analytics.winRate.toFixed(2)],
    ["Total Trade", trades.length],
    ["Trade Tertutup", analytics.closedTrades],
    ["Profit Factor", analytics.profitFactor === null ? "Infinity" : analytics.profitFactor.toFixed(2)],
    [],
    [
      "Entry",
      "Exit",
      "Ticker",
      "Side",
      "Shares",
      "Entry Price",
      "Exit Price",
      "Commission",
      "Net P&L (IDR)",
      "Return (%)",
      "Status",
      "Strategy",
      "Psychology",
      "Notes",
    ],
    ...trades.map((trade) => [
      formatDateTime(trade.entryDate),
      trade.isOpen ? "" : formatDateTime(trade.exitDate),
      trade.ticker,
      trade.side,
      formatShares(trade.shares),
      trade.entryPrice.toFixed(4),
      trade.exitPrice === null ? "" : trade.exitPrice.toFixed(4),
      trade.commission.toFixed(2),
      trade.netPnl === null ? "" : trade.netPnl.toFixed(2),
      trade.netPnlPercent === null ? "" : trade.netPnlPercent.toFixed(2),
      trade.status,
      trade.strategy,
      trade.psychology ?? "",
      trade.notes ?? "",
    ]),
    [],
    ["Catatan: nominal P&L dalam IDR (Rp), sudah dikurangi commission/fee dan tanpa konversi kurs. Posisi OPEN belum memiliki P&L terealisasi."],
  ];

  const csv = `\uFEFF${toCsv(rows)}`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="laporan-trading-${type.toLowerCase()}-${period}.csv"`,
    },
  });
}
