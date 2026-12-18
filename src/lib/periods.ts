import type { TrackingPeriod } from '../types/proflow';
import { diffDaysInclusive, getTodayLocalDateKey } from './calendar';

export type PeriodStatus = 'active' | 'upcoming' | 'completed';

export function getPeriodStatus(
  period: Pick<TrackingPeriod, 'startDate' | 'endDate'>,
  todayKey: string = getTodayLocalDateKey()
): PeriodStatus {
  if (todayKey < period.startDate) return 'upcoming';
  if (todayKey > period.endDate) return 'completed';
  return 'active';
}

export function periodsOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function findOverlappingPeriod(
  startDate: string,
  endDate: string,
  existingPeriods: TrackingPeriod[],
  excludePeriodId?: string
): TrackingPeriod | null {
  for (const period of existingPeriods) {
    if (excludePeriodId && period.id === excludePeriodId) {
      continue;
    }
    if (periodsOverlap(startDate, endDate, period.startDate, period.endDate)) {
      return period;
    }
  }
  return null;
}

export function getPeriodProgress(
  period: Pick<TrackingPeriod, 'startDate' | 'endDate'>,
  todayKey: string = getTodayLocalDateKey()
): { totalDays: number; elapsedDays: number; remainingDays: number; percent: number } {
  const totalDays = Math.max(1, diffDaysInclusive(period.startDate, period.endDate));
  if (todayKey < period.startDate) {
    return { totalDays, elapsedDays: 0, remainingDays: totalDays, percent: 0 };
  }
  if (todayKey > period.endDate) {
    return { totalDays, elapsedDays: totalDays, remainingDays: 0, percent: 100 };
  }
  const elapsedDays = diffDaysInclusive(period.startDate, todayKey);
  const remainingDays = Math.max(0, totalDays - elapsedDays);
  const percent = Math.min(100, Math.round((elapsedDays / totalDays) * 100));
  return { totalDays, elapsedDays, remainingDays, percent };
}

export function sortPeriodsDescending(periods: TrackingPeriod[]): TrackingPeriod[] {
  return [...periods].sort((a, b) => b.startDate.localeCompare(a.startDate));
}
