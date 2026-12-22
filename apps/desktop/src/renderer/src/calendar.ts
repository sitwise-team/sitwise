/**
 * SW-044. Calendar cells and the end-of-day 1–5 answer.
 * Dates are local YYYY-MM-DD strings. A future day cannot be opened.
 */

export const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] as const;

export const MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
] as const;

export const FATIGUE_LABELS = ['Dinç', 'Hafif', 'Orta', 'Yorgun', 'Çok yorgun'] as const;

export type MonthCell = {
  date: string | null;
  day: number | null;
};

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function dateFromLocalString(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function monthTitle(year: number, monthIndex: number): string {
  return `${MONTHS[monthIndex]} ${year}`;
}

export function monthCells(year: number, monthIndex: number): MonthCell[] {
  const first = new Date(year, monthIndex, 1);
  const mondayFirst = (first.getDay() + 6) % 7;
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const cells: MonthCell[] = [];
  for (let i = 0; i < mondayFirst; i += 1) cells.push({ date: null, day: null });
  for (let day = 1; day <= days; day += 1) {
    cells.push({ date: `${year}-${pad(monthIndex + 1)}-${pad(day)}`, day });
  }
  while (cells.length % 7 !== 0) cells.push({ date: null, day: null });
  return cells;
}

export function shiftMonth(year: number, monthIndex: number, delta: number): { year: number; monthIndex: number } {
  const shifted = new Date(year, monthIndex + delta, 1);
  return { year: shifted.getFullYear(), monthIndex: shifted.getMonth() };
}

export function monthRange(year: number, monthIndex: number): { start: string; end: string } {
  const last = new Date(year, monthIndex + 1, 0).getDate();
  return {
    start: `${year}-${pad(monthIndex + 1)}-01`,
    end: `${year}-${pad(monthIndex + 1)}-${pad(last)}`,
  };
}

export function isFutureDate(date: string, today: string): boolean {
  return date > today;
}

export function canOpenMonth(year: number, monthIndex: number, today: string): boolean {
  const current = dateFromLocalString(today);
  return year < current.getFullYear() || (year === current.getFullYear() && monthIndex <= current.getMonth());
}

export function panelHeading(date: string, today: string): string {
  if (date === today) return 'Bugün';
  const day = dateFromLocalString(date);
  return `${pad(day.getDate())}.${pad(day.getMonth() + 1)}.${day.getFullYear()}`;
}

export function fatigueStorageKey(date: string): string {
  return `sitwise.fatigue.${date}`;
}

export function parseFatigueScore(raw: string | null): number | null {
  if (raw == null || raw.trim() === '') return null;
  const score = Number(raw);
  if (!Number.isInteger(score) || score < 1 || score > 5) return null;
  return score;
}
