import {
  addDaysToLocalKey,
  getNepaliMonthDaysCount,
  localDateFromKey,
  nepaliToGregorian,
  toLocalDateKey,
} from './calendar';
import type { AiAccountStatus, CalendarType, DailyRecord } from '../types/proflow';

export function getDateRangeKeys(startDate: string, endDate: string): string[] {
  if (!startDate || !endDate || startDate > endDate) return [];
  const keys: string[] = [];
  let cursor = startDate;
  for (let i = 0; i < 400; i += 1) {
    keys.push(cursor);
    if (cursor >= endDate) break;
    cursor = addDaysToLocalKey(cursor, 1);
  }
  return keys;
}

export function getMonthRangeForDisplay(
  calendarType: CalendarType,
  adYear: number,
  adMonthIdx: number,
  bsYear: number,
  bsMonthIdx: number
): string[] {
  if (calendarType === 'nepali') {
    const startKey = nepaliToGregorian(bsYear, bsMonthIdx, 1);
    const daysCount = getNepaliMonthDaysCount(bsYear, bsMonthIdx);
    const endKey = addDaysToLocalKey(startKey, daysCount - 1);
    return getDateRangeKeys(startKey, endKey);
  }
  const daysInAdMonth = new Date(adYear, adMonthIdx + 1, 0).getDate();
  const startKey = toLocalDateKey(adYear, adMonthIdx + 1, 1);
  const endKey = toLocalDateKey(adYear, adMonthIdx + 1, daysInAdMonth);
  return getDateRangeKeys(startKey, endKey);
}

export function isWednesdayOrThursday(dateKey: string): boolean {
  const day = localDateFromKey(dateKey).getDay();
  return day === 3 || day === 4;
}

export function getWeekdayShort(dateKey: string): string {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return days[localDateFromKey(dateKey).getDay()] ?? '';
}

export type StudyDayStatusCode = 'complete' | 'incomplete' | 'unrecorded' | 'rest' | 'locked';

export interface StudyDayEvaluation {
  code: StudyDayStatusCode;
  label: string;
  detail: string;
}

export function evaluateStudyDayStatus(
  record: Pick<DailyRecord, 'isRestDay' | 'studySubjectIds' | 'studyLabDsa' | 'studyLabNm'> | undefined,
  dateKey: string,
  todayKey: string
): StudyDayEvaluation {
  if (dateKey > todayKey) {
    return { code: 'locked', label: 'Locked', detail: 'Future date' };
  }
  if (record?.isRestDay) {
    return { code: 'rest', label: 'Rest Day', detail: 'Rest Day' };
  }

  const subjectCount = record?.studySubjectIds?.length ?? 0;
  const isWedThu = isWednesdayOrThursday(dateKey);
  const labDsa = Boolean(record?.studyLabDsa);
  const labNm = Boolean(record?.studyLabNm);

  if (isWedThu) {
    const labsDone = (labDsa ? 1 : 0) + (labNm ? 1 : 0);
    if (subjectCount >= 2 && labDsa && labNm) {
      return { code: 'complete', label: 'Complete', detail: `${subjectCount} subj · 2 labs` };
    }
    if (subjectCount === 0 && labsDone === 0) {
      return { code: 'unrecorded', label: 'Unrecorded', detail: 'Need 2 subj + 2 labs' };
    }
    const missing: string[] = [];
    if (subjectCount < 2) missing.push(`${subjectCount}/2 subj`);
    if (labsDone < 2) missing.push(`${labsDone}/2 labs`);
    return { code: 'incomplete', label: 'Incomplete', detail: missing.join(' · ') };
  }

  if (subjectCount >= 2) {
    return { code: 'complete', label: 'Complete', detail: `${subjectCount} subjects` };
  }
  if (subjectCount === 1) {
    return { code: 'incomplete', label: 'Incomplete', detail: '1/2 subjects' };
  }
  return { code: 'unrecorded', label: 'Unrecorded', detail: '0/2 subjects' };
}

export interface AiDaySummary {
  building: number;
  pending: number;
  idle: number;
  totalRecorded: number;
}

export function summarizeAiDay(
  statuses: Record<string, AiAccountStatus> | undefined
): AiDaySummary {
  let building = 0;
  let pending = 0;
  let idle = 0;

  if (statuses) {
    for (const status of Object.values(statuses)) {
      if (status === 'building') building += 1;
      else if (status === 'pending') pending += 1;
      else if (status === 'idle') idle += 1;
    }
  }

  return {
    building,
    pending,
    idle,
    totalRecorded: building + pending + idle,
  };
}

export type ReadingDayStatusCode = 'read' | 'unrecorded' | 'rest' | 'locked';

export function evaluateReadingDayStatus(
  record: Pick<DailyRecord, 'isRestDay' | 'didRead'> | undefined,
  dateKey: string,
  todayKey: string
): { code: ReadingDayStatusCode; label: string } {
  if (dateKey > todayKey) return { code: 'locked', label: 'Locked' };
  if (record?.isRestDay) return { code: 'rest', label: 'Rest Day' };
  if (record?.didRead) return { code: 'read', label: 'Read' };
  return { code: 'unrecorded', label: 'Unrecorded' };
}
