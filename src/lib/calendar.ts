import NepaliDate from 'nepali-date-converter';
import type { CalendarType } from '../types/proflow';

export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const GREGORIAN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const GREGORIAN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const NEPALI_MONTHS = [
  'Baisakh',
  'Jestha',
  'Asar',
  'Shrawan',
  'Bhadra',
  'Aswin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
] as const;

export const NEPALI_MONTHS_SHORT = [
  'Bai',
  'Jes',
  'Asa',
  'Shr',
  'Bha',
  'Asw',
  'Kar',
  'Man',
  'Pou',
  'Mag',
  'Fal',
  'Cha',
] as const;

export interface ParsedDateKey {
  year: number;
  month: number; // 1..12
  day: number;   // 1..31
}

export interface BsDateParts {
  year: number;
  monthIndex: number; // 0..11
  monthName: string;
  shortMonthName: string;
  date: number;       // 1..32
  dayOfWeek: number;  // 0=Sun..6=Sat
  formatted: string;
  shortFormatted: string;
}

export interface CalendarCell {
  dateKey: string; // canonical local YYYY-MM-DD
  primaryDay: number;
  secondaryLabel: string;
  inCurrentMonth: boolean;
  isToday: boolean;
  dayOfWeek: number; // 0=Sun..6=Sat
  ad: ParsedDateKey;
  bs: BsDateParts;
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function toLocalDateKey(year: number, month1Based: number, day: number): string {
  return `${year}-${pad2(month1Based)}-${pad2(day)}`;
}

export function parseLocalDateKey(dateKey: string): ParsedDateKey {
  const parts = dateKey.split('-');
  if (parts.length !== 3) {
    throw new Error(`Invalid local date key: ${dateKey}`);
  }
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new Error(`Invalid local date key numbers: ${dateKey}`);
  }
  return { year, month, day };
}

export function localDateFromKey(dateKey: string): Date {
  const { year, month, day } = parseLocalDateKey(dateKey);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function getTodayLocalDateKey(): string {
  const now = new Date();
  return toLocalDateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function addDaysToLocalKey(dateKey: string, deltaDays: number): string {
  const d = localDateFromKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return toLocalDateKey(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function diffDaysInclusive(startKey: string, endKey: string): number {
  const s = parseLocalDateKey(startKey);
  const e = parseLocalDateKey(endKey);
  const utcStart = Date.UTC(s.year, s.month - 1, s.day);
  const utcEnd = Date.UTC(e.year, e.month - 1, e.day);
  return Math.round((utcEnd - utcStart) / 86_400_000) + 1;
}

export function gregorianToNepali(dateKey: string): BsDateParts {
  const localDate = localDateFromKey(dateKey);
  const nd = new NepaliDate(localDate);
  const bs = nd.getBS();
  const monthIndex = bs.month;
  const monthName = NEPALI_MONTHS[monthIndex] ?? '';
  const shortMonthName = NEPALI_MONTHS_SHORT[monthIndex] ?? '';
  return {
    year: bs.year,
    monthIndex,
    monthName,
    shortMonthName,
    date: bs.date,
    dayOfWeek: bs.day ?? localDate.getDay(),
    formatted: `${bs.date} ${monthName} ${bs.year}`,
    shortFormatted: `${bs.date} ${shortMonthName} ${bs.year}`,
  };
}

export function nepaliToGregorian(bsYear: number, bsMonthIndex: number, bsDate: number): string {
  const nd = new NepaliDate(bsYear, bsMonthIndex, bsDate);
  const ad = nd.getAD();
  return toLocalDateKey(ad.year, ad.month + 1, ad.date);
}

export function getNepaliMonthDaysCount(bsYear: number, bsMonthIndex: number): number {
  for (let d = 32; d >= 28; d -= 1) {
    try {
      const candidate = new NepaliDate(bsYear, bsMonthIndex, d);
      const bs = candidate.getBS();
      if (bs.year === bsYear && bs.month === bsMonthIndex && bs.date === d) {
        return d;
      }
    } catch {
      // Out of bounds for this month
    }
  }
  return 30;
}

export function formatDateForDisplay(dateKey: string, calendarType: CalendarType): string {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return '—';
  if (calendarType === 'nepali') {
    try {
      return gregorianToNepali(dateKey).formatted;
    } catch {
      return dateKey;
    }
  }
  const { year, month, day } = parseLocalDateKey(dateKey);
  return `${day} ${GREGORIAN_MONTHS[month - 1]} ${year}`;
}

export function formatShortDateForDisplay(dateKey: string, calendarType: CalendarType): string {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return '—';
  if (calendarType === 'nepali') {
    try {
      return gregorianToNepali(dateKey).shortFormatted;
    } catch {
      return dateKey;
    }
  }
  const { year, month, day } = parseLocalDateKey(dateKey);
  return `${day} ${GREGORIAN_MONTHS_SHORT[month - 1]} ${year}`;
}

export function buildGregorianMonthGrid(
  year: number,
  monthIndex: number,
  todayKey: string = getTodayLocalDateKey()
): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  const startOffset = firstDay.getDay(); // 0 = Sunday
  const gridStart = new Date(year, monthIndex, 1 - startOffset, 12, 0, 0, 0);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const current = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i,
      12,
      0,
      0,
      0
    );
    const adYear = current.getFullYear();
    const adMonthIndex = current.getMonth();
    const adDay = current.getDate();
    const dateKey = toLocalDateKey(adYear, adMonthIndex + 1, adDay);
    const bs = gregorianToNepali(dateKey);

    cells.push({
      dateKey,
      primaryDay: adDay,
      secondaryLabel: `${bs.date} ${bs.shortMonthName}`,
      inCurrentMonth: adYear === year && adMonthIndex === monthIndex,
      isToday: dateKey === todayKey,
      dayOfWeek: current.getDay(),
      ad: { year: adYear, month: adMonthIndex + 1, day: adDay },
      bs,
    });
  }
  return cells;
}

export function buildNepaliMonthGrid(
  bsYear: number,
  bsMonthIndex: number,
  todayKey: string = getTodayLocalDateKey()
): CalendarCell[] {
  const firstKey = nepaliToGregorian(bsYear, bsMonthIndex, 1);
  const firstAd = localDateFromKey(firstKey);
  const startOffset = firstAd.getDay(); // 0 = Sunday
  const daysInMonth = getNepaliMonthDaysCount(bsYear, bsMonthIndex);

  const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;
  const cells: CalendarCell[] = [];

  for (let i = 0; i < totalCells; i += 1) {
    const offsetFromFirst = i - startOffset;
    const dateKey = addDaysToLocalKey(firstKey, offsetFromFirst);
    const ad = parseLocalDateKey(dateKey);
    const bs = gregorianToNepali(dateKey);

    cells.push({
      dateKey,
      primaryDay: bs.date,
      secondaryLabel: `${GREGORIAN_MONTHS_SHORT[ad.month - 1]} ${ad.day}`,
      inCurrentMonth: bs.year === bsYear && bs.monthIndex === bsMonthIndex,
      isToday: dateKey === todayKey,
      dayOfWeek: i % 7,
      ad,
      bs,
    });
  }

  return cells;
}

export const BS_MIN_YEAR = 2000;
export const BS_MAX_YEAR = 2090;
