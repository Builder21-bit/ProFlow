import { useCallback, useMemo, useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { useProflow } from '../context/ProflowContext';
import { formatShortDateForDisplay } from '../lib/calendar';
import { evaluateReadingDayStatus, getWeekdayShort } from '../lib/trackers';
import type { DailyRecordPatch } from '../types/proflow';
import { TrackerShell } from './TrackerShell';

interface ReadingDraftRow {
  isRestDay: boolean;
  didRead: boolean;
}

export function ReadingTrackerView() {
  const { dailyRecords, calendarType, saveDailyRecords } = useProflow();
  const [drafts, setDrafts] = useState<Record<string, ReadingDraftRow>>({});
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const getRowState = useCallback(
    (dateKey: string): ReadingDraftRow => {
      const draft = drafts[dateKey];
      if (draft) return draft;
      const saved = dailyRecords[dateKey];
      return {
        isRestDay: Boolean(saved?.isRestDay),
        didRead: Boolean(saved?.didRead),
      };
    },
    [drafts, dailyRecords]
  );

  const isDirty = useMemo(() => {
    for (const [dateKey, draft] of Object.entries(drafts)) {
      const saved = dailyRecords[dateKey];
      if (draft.isRestDay !== Boolean(saved?.isRestDay)) return true;
      if (draft.didRead !== Boolean(saved?.didRead)) return true;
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

  const handleToggleDidRead = (dateKey: string, checked: boolean) => {
    setJustSaved(false);
    setSaveError(null);
    setDrafts((prev) => {
      const current = prev[dateKey] ?? getRowState(dateKey);
      return {
        ...prev,
        [dateKey]: { ...current, didRead: checked },
      };
    });
  };

  const handleSaveChanges = useCallback(async () => {
    const patches: DailyRecordPatch[] = [];
    for (const [dateKey, draft] of Object.entries(drafts)) {
      const saved = dailyRecords[dateKey];
      const changed =
        draft.isRestDay !== Boolean(saved?.isRestDay) ||
        draft.didRead !== Boolean(saved?.didRead);
      if (changed) {
        patches.push({
          date: dateKey,
          isRestDay: draft.isRestDay,
          didRead: draft.didRead,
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
      title="Reading Tracker"
      description="Daily reading check-in"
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
            <span>Read</span>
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
        if (record.isRestDay) {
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
        if (record.didRead) {
          return (
            <div
              className={`inline-flex items-center gap-0.5 sm:gap-1 text-[9px] sm:text-[10px] font-bold ${
                isSelected ? 'text-white' : 'text-emerald-600 dark:text-[#4ade80]'
              }`}
            >
              <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0" />
              <span>Read</span>
            </div>
          );
        }
        return null;
      }}
      renderDayDetails={(dateKey) => {
        const record = dailyRecords[dateKey];
        if (record?.isRestDay) {
          return (
            <p className="text-xs font-bold text-[#c084fc]">
              Rest Day — applies across all trackers.
            </p>
          );
        }
        return (
          <p className="text-xs text-[var(--mute)]">
            Did I read today?{' '}
            <span
              className={
                record?.didRead
                  ? 'font-bold text-emerald-600 dark:text-[#4ade80]'
                  : 'text-[var(--mute)]'
              }
            >
              {record?.didRead ? 'Yes, completed' : 'Not recorded'}
            </span>
          </p>
        );
      }}
      renderTableView={({ dateKeys, todayKey }) => (
        <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--line)] bg-[var(--side)]">
                <th className="sticky left-0 z-20 min-w-[116px] sm:min-w-[168px] bg-[var(--side)] px-2.5 sm:px-3.5 py-3 text-xs font-bold text-[var(--ink)] border-r border-[var(--line)] shadow-[4px_0_12px_-4px_rgba(0,0,0,0.22)]">
                  Date
                </th>
                <th className="min-w-[96px] px-2.5 sm:px-3.5 py-3 text-xs font-bold text-[var(--ink)] whitespace-nowrap">
                  Rest Day
                </th>
                <th className="min-w-[170px] sm:min-w-[200px] px-2.5 sm:px-3.5 py-3 text-xs font-bold text-[var(--ink)] whitespace-nowrap">
                  Did I read today?
                </th>
                <th className="min-w-[110px] sm:min-w-[120px] px-2.5 sm:px-3.5 py-3 text-xs font-bold text-[var(--ink)] whitespace-nowrap">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {dateKeys.map((dateKey) => {
                const isFuture = dateKey > todayKey;
                const isToday = dateKey === todayKey;
                const row = getRowState(dateKey);
                const status = evaluateReadingDayStatus(row, dateKey, todayKey);
                const rowBg = isToday
                  ? 'bg-[#eef0fc] dark:bg-[#1e2152]'
                  : row.isRestDay
                  ? 'bg-[#f5f3ff] dark:bg-[#1c1845]'
                  : isFuture
                  ? 'bg-[var(--bg)]'
                  : 'bg-[var(--card)]';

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

                    <td className="px-3.5 py-2.5 whitespace-nowrap">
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

                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      {row.isRestDay ? (
                        <span className="text-xs font-bold text-[#c084fc]">Rest Day</span>
                      ) : (
                        <label
                          className={`inline-flex items-center gap-2.5 min-h-[36px] ${
                            isFuture ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                          }`}
                        >
                          <input
                            type="checkbox"
                            aria-label={`Did I read today on ${dateKey}`}
                            checked={row.didRead}
                            disabled={isFuture}
                            onChange={(e) => handleToggleDidRead(dateKey, e.target.checked)}
                            className="h-4 w-4 rounded border-[var(--line)] accent-[#4ade80]"
                          />
                          <span
                            className={`text-xs ${
                              row.didRead
                                ? 'font-bold text-[var(--ink)]'
                                : 'font-medium text-[var(--mute)]'
                            }`}
                          >
                            Did I read today?
                          </span>
                        </label>
                      )}
                    </td>

                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span
                        className={`text-xs font-bold ${
                          status.code === 'read'
                            ? 'text-emerald-600 dark:text-[#4ade80]'
                            : status.code === 'rest'
                            ? 'text-[#c084fc]'
                            : 'text-[var(--mute)]'
                        }`}
                      >
                        {status.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    />
  );
}
