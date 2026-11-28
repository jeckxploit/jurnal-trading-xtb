export type PeriodType = "WEEKLY" | "MONTHLY";

const DAY = 86400000;

export function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function isoWeekKey(date: Date): string {
  const target = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const weekday = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((target.getTime() - yearStart.getTime()) / DAY) + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function periodKey(type: PeriodType, date: Date): string {
  return type === "WEEKLY" ? isoWeekKey(date) : monthKey(date);
}

export function periodRange(type: PeriodType, key: string): { start: Date; end: Date } {
  if (type === "MONTHLY") {
    const [year, month] = key.split("-").map(Number);
    return {
      start: new Date(Date.UTC(year, month - 1, 1)),
      end: new Date(Date.UTC(year, month, 1)),
    };
  }

  const match = key.match(/^(\d{4})-W(\d{1,2})$/);
  const year = match ? Number(match[1]) : new Date().getUTCFullYear();
  const week = match ? Number(match[2]) : 1;
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const weekday = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4);
  week1Monday.setUTCDate(jan4.getUTCDate() - weekday + 1);
  const start = new Date(week1Monday);
  start.setUTCDate(start.getUTCDate() + (week - 1) * 7);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 7);
  return { start, end };
}

const LONG_MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

/** Label periode deterministik agar SSR dan client menghasilkan teks yang sama. */
export function formatPeriodLabel(type: PeriodType, key: string): string {
  const { start, end } = periodRange(type, key);
  if (type === "MONTHLY") return `${LONG_MONTHS[start.getUTCMonth()]} ${start.getUTCFullYear()}`;
  const lastDay = new Date(end.getTime() - DAY);
  const startLabel = `${start.getUTCDate()} ${SHORT_MONTHS[start.getUTCMonth()]}`;
  const endLabel = `${lastDay.getUTCDate()} ${SHORT_MONTHS[lastDay.getUTCMonth()]}`;
  return `Minggu ${key.split("-W")[1]} · ${startLabel} – ${endLabel} ${lastDay.getUTCFullYear()}`;
}

export function shiftPeriod(type: PeriodType, key: string, delta: number): string {
  const { start } = periodRange(type, key);
  if (type === "WEEKLY") {
    start.setUTCDate(start.getUTCDate() + delta * 7);
    return isoWeekKey(start);
  }
  start.setUTCMonth(start.getUTCMonth() + delta);
  return monthKey(start);
}

export function recentPeriods(type: PeriodType, count = 12, from = new Date()): string[] {
  const current = periodKey(type, from);
  const keys: string[] = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    keys.push(shiftPeriod(type, current, -index));
  }
  return keys;
}

export function isWithin(date: Date, start: Date, end: Date): boolean {
  return date >= start && date < end;
}
