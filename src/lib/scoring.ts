import { isWednesdayOrThursday, getDateRangeKeys } from './trackers';
import type { DailyRecord, TrackingPeriod } from '../types/proflow';

export interface DailyScoreBreakdown {
  dateKey: string;
  isRestDay: boolean;
  isFuture: boolean;
  aiScore: number;
  studyScore: number;
  readingScore: number;
  totalScore: number;
}

export interface PeriodScorePoint {
  dateKey: string;
  score: number;
  deltaFromPrevious: number | null;
}

export interface PeriodScoreResult {
  overallPercent: number;
  totalNonRestDays: number;
  series: PeriodScorePoint[];
}

export function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Shared scoring function for PROFLOW Dashboard.
 *
 * DAILY SCORE (0 to 100):
 * - AI = 25 * (accounts with any recorded status / active accounts)
 * - Study, normal day = 50 * (min(subjects done, 2) / 2)
 * - Study, Wed or Thu = 50 * ((min(subjects done, 2) + labs done) / 4)
 * - Reading = 25 if read, else 0
 * - Rest days are excluded from all calculations.
 * - Unfilled and future days count as 0.
 */
export function calculateDailyScore(
  dateKey: string,
  record: DailyRecord | undefined,
  activeAccountsCount: number,
  todayKey: string
): DailyScoreBreakdown {
  const isRestDay = Boolean(record?.isRestDay);
  const isFuture = dateKey > todayKey;

  if (isRestDay) {
    return {
      dateKey,
      isRestDay: true,
      isFuture,
      aiScore: 0,
      studyScore: 0,
      readingScore: 0,
      totalScore: 0,
    };
  }

  if (isFuture || !record) {
    return {
      dateKey,
      isRestDay: false,
      isFuture,
      aiScore: 0,
      studyScore: 0,
      readingScore: 0,
      totalScore: 0,
    };
  }

  let recordedAiCount = 0;
  for (const status of Object.values(record.aiStatuses ?? {})) {
    if (status === 'building' || status === 'pending' || status === 'idle') {
      recordedAiCount += 1;
    }
  }
  const aiScore =
    activeAccountsCount > 0
      ? 25 * Math.min(1, recordedAiCount / activeAccountsCount)
      : 0;

  const subjectsDone = record.studySubjectIds?.length ?? 0;
  const cappedSubjects = Math.min(subjectsDone, 2);
  let studyScore = 0;
  if (isWednesdayOrThursday(dateKey)) {
    const labsDone = (record.studyLabDsa ? 1 : 0) + (record.studyLabNm ? 1 : 0);
    studyScore = 50 * ((cappedSubjects + labsDone) / 4);
  } else {
    studyScore = 50 * (cappedSubjects / 2);
  }

  const readingScore = record.didRead ? 25 : 0;
  const totalScore = aiScore + studyScore + readingScore;

  return {
    dateKey,
    isRestDay: false,
    isFuture: false,
    aiScore,
    studyScore,
    readingScore,
    totalScore,
  };
}

/**
 * OVERALL for a period = sum of daily scores / number of non-rest days in the whole period.
 * Unfilled and future days count as 0.
 * Rest days are excluded from all calculations.
 */
export function calculatePeriodScore(
  period: Pick<TrackingPeriod, 'startDate' | 'endDate'> | null,
  dailyRecords: Record<string, DailyRecord>,
  activeAccountsCount: number,
  todayKey: string
): PeriodScoreResult {
  if (!period) {
    return {
      overallPercent: 0,
      totalNonRestDays: 0,
      series: [],
    };
  }

  const allPeriodDates = getDateRangeKeys(period.startDate, period.endDate);
  let sumDailyScores = 0;
  let totalNonRestDays = 0;
  const series: PeriodScorePoint[] = [];
  let prevScore: number | null = null;

  for (const dateKey of allPeriodDates) {
    const daily = calculateDailyScore(
      dateKey,
      dailyRecords[dateKey],
      activeAccountsCount,
      todayKey
    );

    if (daily.isRestDay) {
      continue;
    }

    totalNonRestDays += 1;
    sumDailyScores += daily.totalScore;

    if (dateKey <= todayKey) {
      const score = roundToOneDecimal(daily.totalScore);
      const deltaFromPrevious =
        prevScore === null ? null : roundToOneDecimal(score - prevScore);
      series.push({
        dateKey,
        score,
        deltaFromPrevious,
      });
      prevScore = score;
    }
  }

  const overallPercent =
    totalNonRestDays > 0 ? roundToOneDecimal(sumDailyScores / totalNonRestDays) : 0;

  return {
    overallPercent,
    totalNonRestDays,
    series,
  };
}
