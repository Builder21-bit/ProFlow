import { useCallback, useMemo, useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { useProflow } from '../context/ProflowContext';
import { formatShortDateForDisplay } from '../lib/calendar';
import {
  evaluateStudyDayStatus,
  getWeekdayShort,
  isWednesdayOrThursday,
} from '../lib/trackers';
import type { DailyRecordPatch } from '../types/proflow';
import { TrackerShell } from './TrackerShell';

interface StudyDraftRow {
  isRestDay: boolean;
  studySubjectIds: string[];
  studyLabDsa: boolean;
  studyLabNm: boolean;
}

function listsEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  for (const item of b) {
    if (!setA.has(item)) return false;
  }
  return true;
}

export function StudySessionView() {
  const { subjects, dailyRecords, calendarType, saveDailyRecords } = useProflow();
  const [drafts, setDrafts] = useState<Record<string, StudyDraftRow>>({});
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const activeSubjects = useMemo(
    () => subjects.filter((s) => !s.archived),
    [subjects]
  );

  const getRowState = useCallback(
    (dateKey: string): StudyDraftRow => {
      const draft = drafts[dateKey];
      if (draft) return draft;
      const saved = dailyRecords[dateKey];
      return {
        isRestDay: Boolean(saved?.isRestDay),
        studySubjectIds: [...(saved?.studySubjectIds ?? [])],
        studyLabDsa: Boolean(saved?.studyLabDsa),
        studyLabNm: Boolean(saved?.studyLabNm),
      };
    },
    [drafts, dailyRecords]
  );

  const isDirty = useMemo(() => {
    for (const [dateKey, draft] of Object.entries(drafts)) {
      const saved = dailyRecords[dateKey];
      if (draft.isRestDay !== Boolean(saved?.isRestDay)) return true;
      if (draft.studyLabDsa !== Boolean(saved?.studyLabDsa)) return true;
      if (draft.studyLabNm !== Boolean(saved?.studyLabNm)) return true;
      if (!listsEqual(draft.studySubjectIds, saved?.studySubjectIds ?? [])) return true;
    }
    return false;
  }, [drafts, dailyRecords]);

  const handleToggleRestDay = (dateKey: string, checked: boolean) => {
    setJustSaved(false);
    setSaveError(null);
    setDrafts((prev) => {
      const current = prev[dateKey] ?? getRowState(dateKey);
      return {
        ...prev,
        [dateKey]: { ...current, isRestDay: checked },
      };
    });
  };

  const handleToggleSubject = (dateKey: string, subjectId: string, checked: boolean) => {
    setJustSaved(false);
    setSaveError(null);
    setDrafts((prev) => {
      const current = prev[dateKey] ?? getRowState(dateKey);
      const nextSet = new Set(current.studySubjectIds);
      if (checked) {
        nextSet.add(subjectId);
      } else {
        nextSet.delete(subjectId);
      }
      return {
        ...prev,
        [dateKey]: { ...current, studySubjectIds: Array.from(nextSet) },
      };
    });
  };

  const handleToggleLab = (
    dateKey: string,
    field: 'studyLabDsa' | 'studyLabNm',
    checked: boolean
  ) => {
    setJustSaved(false);
    setSaveError(null);
    setDrafts((prev) => {
      const current = prev[dateKey] ?? getRowState(dateKey);
      return {
        ...prev,
        [dateKey]: { ...current, [field]: checked },
      };
    });
  };

  const handleSaveChanges = useCallback(async () => {
    const patches: DailyRecordPatch[] = [];
    for (const [dateKey, draft] of Object.entries(drafts)) {
      const saved = dailyRecords[dateKey];
      const changed =
        draft.isRestDay !== Boolean(saved?.isRestDay) ||
        draft.studyLabDsa !== Boolean(saved?.studyLabDsa) ||
        draft.studyLabNm !== Boolean(saved?.studyLabNm) ||
        !listsEqual(draft.studySubjectIds, saved?.studySubjectIds ?? []);
      if (changed) {
        patches.push({
          date: dateKey,
          isRestDay: draft.isRestDay,
          studySubjectIds: draft.studySubjectIds,
          studyLabDsa: draft.studyLabDsa,
          studyLabNm: draft.studyLabNm,
        });
      }
    }

    if (patches.length === 0) {
      setDrafts({});
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      await saveDailyRecords(patches);
      setDrafts({});
      setJustSaved(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save changes.');
      throw err;
    } finally {
      setSaving(false);
    }
  }, [drafts, dailyRecords, saveDailyRecords]);

  const handleDiscardChanges = useCallback(() => {
    setDrafts({});
    setSaveError(null);
  }, []);

  return (
    <TrackerShell
      title="Study Session"
      description="Min 2 subjects/day · Wed & Thu require DSA Lab Sheet + Numerical Methods Lab"
      isDirty={isDirty}
      saving={saving}
      justSaved={justSaved}
      saveError={saveError}
      onSaveChanges={handleSaveChanges}
      onDiscardChanges={handleDiscardChanges}
      calendarLegend={
        <>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#4ade80]" aria-hidden="true" />
            <span>Complete</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#fbaa47]" aria-hidden="true" />
            <span>Incomplete</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#c084fc]" aria-hidden="true" />
            <span>Rest Day</span>
          </span>
        </>
      }
      renderCalendarCell={(cell, isSelected) => {
        const record = dailyRecords[cell.dateKey];
        if (!record) return null;
        const evalResult = evaluateStudyDayStatus(record, cell.dateKey, '9999-12-31');
        if (evalResult.code === 'rest') {
          return (
            <div
              className={`text-[9px] sm:text-[10px] font-bold truncate ${
                isSelected ? 'text-white' : 'text-[#c084fc]'
              }`}
            >
              <span className="sm:hidden">Rest</span>
              <span className="hidden sm:inline">Rest Day</span>
            </div>
          );
        }
        if (evalResult.code === 'complete') {
          return (
            <div
              className={`inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold ${
                isSelected ? 'text-white' : 'text-emerald-600 dark:text-[#4ade80]'
              }`}
            >
              <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0" />
              <span>Done</span>
            </div>
          );
        }
        if (evalResult.code === 'incomplete') {
          return (
            <div
              className={`inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold truncate ${
                isSelected ? 'text-white' : 'text-orange-600 dark:text-[#fbaa47]'
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#fbaa47] shrink-0" />
              <span className="sm:hidden">Part</span>
              <span className="hidden sm:inline">Partial</span>
            </div>
          );
        }
        return null;
      }}
      renderDayDetails={(dateKey) => {
        const record = dailyRecords[dateKey];
        const isWedThu = isWednesdayOrThursday(dateKey);
        if (record?.isRestDay) {
          return (
            <p className="text-xs font-bold text-[#c084fc]">
              Rest Day — applies across all trackers.
            </p>
          );
        }
        const checkedIds = new Set(record?.studySubjectIds ?? []);
        const displaySubjects = subjects.filter((s) => !s.archived || checkedIds.has(s.id));

        return (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[var(--mute)]">Completed subjects:</span>
              {displaySubjects.filter((s) => checkedIds.has(s.id)).length === 0 ? (
                <span className="text-[var(--mute)]">None recorded</span>
              ) : (
                displaySubjects
                  .filter((s) => checkedIds.has(s.id))
                  .map((s) => (
                    <span
                      key={s.id}
                      className="font-bold text-emerald-600 dark:text-[#4ade80]"
                    >
                      {s.name}
                      {s.archived ? ' (Archived)' : ''}
                    </span>
                  ))
              )}
            </div>
            {isWedThu && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                <span className="text-[var(--mute)]">Wed/Thu Labs:</span>
                <span
                  className={
                    record?.studyLabDsa
                      ? 'font-bold text-emerald-600 dark:text-[#4ade80]'
                      : 'text-orange-600 dark:text-[#fbaa47]'
                  }
                >
                  DSA Lab Sheet: {record?.studyLabDsa ? 'Done' : 'Pending'}
                </span>
                <span
                  className={
                    record?.studyLabNm
                      ? 'font-bold text-emerald-600 dark:text-[#4ade80]'
                      : 'text-orange-600 dark:text-[#fbaa47]'
                  }
                >
                  Numerical Methods Lab: {record?.studyLabNm ? 'Done' : 'Pending'}
                </span>
              </div>
            )}
          </div>
        );
      }}
      renderTableView={({ dateKeys, todayKey }) => {
        if (activeSubjects.length === 0) {
          return (
            <p className="py-6 text-sm text-[var(--mute)]">
              No active subjects. Add or restore study subjects in Settings.
            </p>
          );
        }

        return (
          <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--line)] bg-[var(--side)]">
                  <th className="sticky left-0 z-20 min-w-[116px] sm:min-w-[168px] bg-[var(--side)] px-2.5 sm:px-3.5 py-3 text-xs font-bold text-[var(--ink)] border-r border-[var(--line)] shadow-[4px_0_12px_-4px_rgba(0,0,0,0.22)]">
                    Date
                  </th>
                  <th className="min-w-[92px] px-2.5 sm:px-3 py-3 text-xs font-bold text-[var(--ink)] whitespace-nowrap">
                    Rest Day
                  </th>
                  <th className="min-w-[145px] sm:min-w-[155px] px-2.5 sm:px-3 py-3 text-xs font-bold text-[var(--ink)] whitespace-nowrap">
                    Daily Status
                  </th>
                  {activeSubjects.map((subj) => (
                    <th
                      key={subj.id}
                      className="min-w-[138px] px-3 py-3 text-xs font-bold text-[var(--ink)] whitespace-nowrap"
                    >
                      {subj.name}
                    </th>
                  ))}
                  <th className="min-w-[155px] px-3 py-3 text-xs font-bold text-[var(--ink)] whitespace-nowrap">
                    DSA Lab Sheet
                  </th>
                  <th className="min-w-[180px] px-3 py-3 text-xs font-bold text-[var(--ink)] whitespace-nowrap">
                    Numerical Methods Lab
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {dateKeys.map((dateKey) => {
                  const isFuture = dateKey > todayKey;
                  const isToday = dateKey === todayKey;
                  const isWedThu = isWednesdayOrThursday(dateKey);
                  const row = getRowState(dateKey);
                  const statusEval = evaluateStudyDayStatus(row, dateKey, todayKey);

                  const rowBg = isToday
                    ? 'bg-[#eef0fc] dark:bg-[#1e2152]'
                    : row.isRestDay
                    ? 'bg-[#f5f3ff] dark:bg-[#1c1845]'
                    : isFuture
                    ? 'bg-[var(--bg)]'
                    : 'bg-[var(--card)]';

                  const statusClass =
                    statusEval.code === 'complete'
                      ? 'text-emerald-600 dark:text-[#4ade80]'
                      : statusEval.code === 'incomplete'
                      ? 'text-orange-600 dark:text-[#fbaa47]'
                      : statusEval.code === 'rest'
                      ? 'text-[#c084fc]'
                      : 'text-[var(--mute)]';

                  const archivedCountOnRow = row.studySubjectIds.filter((id) =>
                    subjects.some((s) => s.id === id && s.archived)
                  ).length;

                  return (
                    <tr
                      key={dateKey}
                      className={`${rowBg} ${isFuture ? 'opacity-55' : ''}`}
                    >
                      <td
                        className={`sticky left-0 z-10 px-2.5 sm:px-3.5 py-2.5 border-r border-[var(--line)] shadow-[4px_0_12px_-4px_rgba(0,0,0,0.22)] ${rowBg}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-[var(--ink)] tabular-nums whitespace-nowrap">
                              {formatShortDateForDisplay(dateKey, calendarType)}
                            </div>
                            <div className="text-[11px] text-[var(--mute)] tabular-nums whitespace-nowrap">
                              {getWeekdayShort(dateKey)}
                              {isToday ? ' · Today' : ''}
                              {isWedThu ? ' · Lab Day' : ''}
                            </div>
                          </div>
                          {isFuture && (
                            <Lock
                              className="h-3.5 w-3.5 text-[var(--mute)] shrink-0"
                              aria-label="Locked future date"
                            />
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <label className="inline-flex items-center gap-2 cursor-pointer min-h-[36px]">
                          <input
                            type="checkbox"
                            checked={row.isRestDay}
                            disabled={isFuture}
                            onChange={(e) => handleToggleRestDay(dateKey, e.target.checked)}
                            className="h-4 w-4 rounded border-[var(--line)] accent-[#7b2cff]"
                          />
                          <span
                            className={`text-xs ${
                              row.isRestDay ? 'font-bold text-[#c084fc]' : 'text-[var(--mute)]'
                            }`}
                          >
                            Rest Day
                          </span>
                        </label>
                      </td>

                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className={`text-xs font-bold ${statusClass}`}>
                          {statusEval.label}
                        </div>
                        <div className="text-[11px] text-[var(--mute)] tabular-nums">
                          {statusEval.detail}
                          {archivedCountOnRow > 0 ? ` (+${archivedCountOnRow} archived)` : ''}
                        </div>
                      </td>

                      {activeSubjects.map((subj) => {
                        const checked = row.studySubjectIds.includes(subj.id);
                        const disabled = isFuture || row.isRestDay;
                        return (
                          <td key={subj.id} className="px-3 py-2.5 whitespace-nowrap">
                            <label
                              className={`inline-flex items-center gap-2 min-h-[36px] ${
                                disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                              }`}
                            >
                              <input
                                type="checkbox"
                                aria-label={`${subj.name} on ${dateKey}`}
                                checked={checked}
                                disabled={disabled}
                                onChange={(e) =>
                                  handleToggleSubject(dateKey, subj.id, e.target.checked)
                                }
                                className="h-4 w-4 rounded border-[var(--line)] accent-[#7b2cff]"
                              />
                              <span
                                className={`text-xs ${
                                  checked ? 'font-bold text-[var(--ink)]' : 'text-[var(--mute)]'
                                }`}
                              >
                                {checked ? 'Done' : '—'}
                              </span>
                            </label>
                          </td>
                        );
                      })}

                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <label
                          className={`inline-flex items-center gap-2 min-h-[36px] ${
                            isFuture || row.isRestDay || !isWedThu
                              ? 'cursor-not-allowed opacity-45'
                              : 'cursor-pointer'
                          }`}
                        >
                          <input
                            type="checkbox"
                            aria-label={`DSA Lab Sheet on ${dateKey}`}
                            checked={row.studyLabDsa}
                            disabled={isFuture || row.isRestDay || !isWedThu}
                            onChange={(e) =>
                              handleToggleLab(dateKey, 'studyLabDsa', e.target.checked)
                            }
                            className="h-4 w-4 rounded border-[var(--line)] accent-[#a62cff]"
                          />
                          <span
                            className={`text-xs ${
                              row.studyLabDsa && isWedThu
                                ? 'font-bold text-[var(--ink)]'
                                : 'text-[var(--mute)]'
                            }`}
                          >
                            {!isWedThu ? 'Wed/Thu only' : row.studyLabDsa ? 'Done' : 'Required'}
                          </span>
                        </label>
                      </td>

                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <label
                          className={`inline-flex items-center gap-2 min-h-[36px] ${
                            isFuture || row.isRestDay || !isWedThu
                              ? 'cursor-not-allowed opacity-45'
                              : 'cursor-pointer'
                          }`}
                        >
                          <input
                            type="checkbox"
                            aria-label={`Numerical Methods Lab on ${dateKey}`}
                            checked={row.studyLabNm}
                            disabled={isFuture || row.isRestDay || !isWedThu}
                            onChange={(e) =>
                              handleToggleLab(dateKey, 'studyLabNm', e.target.checked)
                            }
                            className="h-4 w-4 rounded border-[var(--line)] accent-[#a62cff]"
                          />
                          <span
                            className={`text-xs ${
                              row.studyLabNm && isWedThu
                                ? 'font-bold text-[var(--ink)]'
                                : 'text-[var(--mute)]'
                            }`}
                          >
                            {!isWedThu ? 'Wed/Thu only' : row.studyLabNm ? 'Done' : 'Required'}
                          </span>
                        </label>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      }}
    />
  );
}
