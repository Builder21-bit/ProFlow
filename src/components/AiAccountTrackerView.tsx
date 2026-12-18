import { useCallback, useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { useProflow } from '../context/ProflowContext';
import { formatShortDateForDisplay } from '../lib/calendar';
import { getWeekdayShort, summarizeAiDay } from '../lib/trackers';
import {
  AI_STATUS_META,
  type AiAccountStatus,
  type DailyRecordPatch,
} from '../types/proflow';
import { TrackerShell } from './TrackerShell';

interface AiDraftRow {
  isRestDay: boolean;
  aiStatuses: Record<string, AiAccountStatus>;
}

const STATUS_OPTIONS: { value: '' | AiAccountStatus; label: string }[] = [
  { value: '', label: 'Unset' },
  { value: 'building', label: AI_STATUS_META.building.label },
  { value: 'pending', label: AI_STATUS_META.pending.label },
  { value: 'idle', label: AI_STATUS_META.idle.label },
];

export function AiAccountTrackerView() {
  const {
    aiAccounts,
    dailyRecords,
    calendarType,
    saveDailyRecords,
    setAiAccountTokenPercent,
  } = useProflow();
  const [drafts, setDrafts] = useState<Record<string, AiDraftRow>>({});
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const activeAccounts = useMemo(
    () => aiAccounts.filter((a) => !a.archived),
    [aiAccounts]
  );

  const getRowState = useCallback(
    (dateKey: string): AiDraftRow => {
      const draft = drafts[dateKey];
      if (draft) return draft;
      const saved = dailyRecords[dateKey];
      return {
        isRestDay: Boolean(saved?.isRestDay),
        aiStatuses: { ...(saved?.aiStatuses ?? {}) },
      };
    },
    [drafts, dailyRecords]
  );

  const isDirty = useMemo(() => {
    for (const [dateKey, draft] of Object.entries(drafts)) {
      const saved = dailyRecords[dateKey];
      const savedRest = Boolean(saved?.isRestDay);
      if (draft.isRestDay !== savedRest) return true;

      const savedStatuses = saved?.aiStatuses ?? {};
      const allKeys = new Set([
        ...Object.keys(savedStatuses),
        ...Object.keys(draft.aiStatuses),
      ]);
      for (const k of allKeys) {
        if (savedStatuses[k] !== draft.aiStatuses[k]) {
          return true;
        }
      }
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
        [dateKey]: {
          ...current,
          isRestDay: checked,
        },
      };
    });
  };

  const handleChangeAccountStatus = (
    dateKey: string,
    accountId: string,
    nextValue: '' | AiAccountStatus
  ) => {
    setJustSaved(false);
    setSaveError(null);
    setDrafts((prev) => {
      const current = prev[dateKey] ?? getRowState(dateKey);
      const nextStatuses = { ...current.aiStatuses };
      if (nextValue === '') {
        delete nextStatuses[accountId];
      } else {
        nextStatuses[accountId] = nextValue;
      }
      return {
        ...prev,
        [dateKey]: {
          ...current,
          aiStatuses: nextStatuses,
        },
      };
    });
  };

  const handleSaveChanges = useCallback(async () => {
    const patches: DailyRecordPatch[] = [];
    for (const [dateKey, draft] of Object.entries(drafts)) {
      const saved = dailyRecords[dateKey];
      const savedRest = Boolean(saved?.isRestDay);
      const savedStatuses = saved?.aiStatuses ?? {};
      const keys = new Set([...Object.keys(savedStatuses), ...Object.keys(draft.aiStatuses)]);
      let changed = draft.isRestDay !== savedRest;
      if (!changed) {
        for (const k of keys) {
          if (savedStatuses[k] !== draft.aiStatuses[k]) {
            changed = true;
            break;
          }
        }
      }
      if (changed) {
        patches.push({
          date: dateKey,
          isRestDay: draft.isRestDay,
          aiStatuses: draft.aiStatuses,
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

  const getSelectClasses = (status: AiAccountStatus | undefined, disabled: boolean) => {
    if (disabled) {
      return 'border-[var(--line)] bg-[var(--bg)]/50 text-[var(--mute)] cursor-not-allowed';
    }
    if (!status) {
      return 'border-[var(--line)] bg-[var(--bg)] text-[var(--mute)]';
    }
    return `${AI_STATUS_META[status].solidClass} font-bold`;
  };

  return (
    <TrackerShell
      title="AI Account Tracker"
      description="Daily status per AI account"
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
            <span>Building</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#fbaa47]" aria-hidden="true" />
            <span>Pending / Token Exhausted</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#4b9cff]" aria-hidden="true" />
            <span>Idle / Free</span>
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
        const summary = summarizeAiDay(record.aiStatuses);
        if (summary.totalRecorded === 0) return null;
        return (
          <>
            <div className="sm:hidden flex items-center gap-1 py-0.5" aria-hidden="true">
              {summary.building > 0 && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#4ade80]" />
              )}
              {summary.pending > 0 && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#fbaa47]" />
              )}
              {summary.idle > 0 && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#4b9cff]" />
              )}
            </div>
            <div className="hidden sm:flex flex-wrap items-center gap-1 tabular-nums text-[10px] font-bold leading-tight">
              {summary.building > 0 && (
                <span
                  className={`inline-flex items-center gap-0.5 ${
                    isSelected ? 'text-white' : 'text-emerald-600 dark:text-[#4ade80]'
                  }`}
                >
                  <i className="inline-block h-1.5 w-1.5 rounded-full bg-[#4ade80]" />
                  {summary.building}B
                </span>
              )}
              {summary.pending > 0 && (
                <span
                  className={`inline-flex items-center gap-0.5 ${
                    isSelected ? 'text-white' : 'text-orange-600 dark:text-[#fbaa47]'
                  }`}
                >
                  <i className="inline-block h-1.5 w-1.5 rounded-full bg-[#fbaa47]" />
                  {summary.pending}P
                </span>
              )}
              {summary.idle > 0 && (
                <span
                  className={`inline-flex items-center gap-0.5 ${
                    isSelected ? 'text-white' : 'text-blue-600 dark:text-[#4b9cff]'
                  }`}
                >
                  <i className="inline-block h-1.5 w-1.5 rounded-full bg-[#4b9cff]" />
                  {summary.idle}I
                </span>
              )}
            </div>
          </>
        );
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
        const statuses = record?.aiStatuses ?? {};
        const archivedRecorded = aiAccounts.filter(
          (a) => a.archived && statuses[a.id] !== undefined
        );
        const displayAccounts = [...activeAccounts, ...archivedRecorded];

        if (displayAccounts.length === 0) {
          return (
            <p className="text-xs text-[var(--mute)]">
              No AI accounts configured. Add accounts in Settings.
            </p>
          );
        }

        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {displayAccounts.map((acc) => {
              const st = statuses[acc.id];
              const meta = st ? AI_STATUS_META[st] : null;
              return (
                <div
                  key={acc.id}
                  className="rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2 flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-bold text-[var(--ink)] truncate">
                    {acc.name}
                    {acc.archived ? ' (Archived)' : ''}
                  </span>
                  {meta ? (
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-bold ${meta.textClass} shrink-0`}
                    >
                      <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                      <span>{meta.label}</span>
                    </span>
                  ) : (
                    <span className="text-xs text-[var(--mute)] shrink-0">Unset</span>
                  )}
                </div>
              );
            })}
          </div>
        );
      }}
      renderTableView={({ dateKeys, todayKey }) => {
        if (activeAccounts.length === 0) {
          return (
            <p className="py-6 text-sm text-[var(--mute)]">
              No active AI accounts. Add or restore accounts in Settings.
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
                  {activeAccounts.map((acc) => {
                    const tokenPct = acc.tokenRemainingPercent ?? 100;
                    const fillColor =
                      tokenPct >= 50
                        ? '#4ade80'
                        : tokenPct >= 20
                        ? '#fbaa47'
                        : '#f43f5e';
                    const textTone =
                      tokenPct >= 50
                        ? 'text-emerald-600 dark:text-[#4ade80]'
                        : tokenPct >= 20
                        ? 'text-orange-600 dark:text-[#fbaa47]'
                        : 'text-rose-600 dark:text-rose-400';

                    return (
                      <th
                        key={acc.id}
                        className="min-w-[172px] sm:min-w-[200px] px-2.5 sm:px-3 py-2.5 text-left align-top"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-[var(--ink)] truncate">
                            {acc.name}
                          </span>
                          <span className="text-[10px] font-medium text-[var(--mute)] shrink-0">
                            {acc.provider}
                          </span>
                        </div>

                        <div className="mt-1.5 space-y-1">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            value={tokenPct}
                            aria-label={`${acc.name} remaining tokens percentage`}
                            onChange={(e) =>
                              setAiAccountTokenPercent(acc.id, Number(e.target.value))
                            }
                            style={{
                              background: `linear-gradient(to right, ${fillColor} 0%, ${fillColor} ${tokenPct}%, var(--line) ${tokenPct}%, var(--line) 100%)`,
                            }}
                            className="proflow-token-slider w-full block"
                          />
                          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums leading-none">
                            <span className={`font-bold ${textTone}`}>{tokenPct}% left</span>
                            <span className="text-[var(--mute)]">{100 - tokenPct}% used</span>
                          </div>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {dateKeys.map((dateKey) => {
                  const isFuture = dateKey > todayKey;
                  const isToday = dateKey === todayKey;
                  const row = getRowState(dateKey);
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
                              row.isRestDay
                                ? 'font-bold text-[#c084fc]'
                                : 'text-[var(--mute)]'
                            }`}
                          >
                            Rest Day
                          </span>
                        </label>
                      </td>

                      {activeAccounts.map((acc) => {
                        const value = row.aiStatuses[acc.id] ?? '';
                        const disabled = isFuture || row.isRestDay;
                        return (
                          <td key={acc.id} className="px-3 py-2.5">
                            {row.isRestDay ? (
                              <span className="text-xs font-bold text-[#c084fc]">
                                Rest Day
                              </span>
                            ) : (
                              <select
                                aria-label={`${acc.name} status on ${dateKey}`}
                                value={value}
                                disabled={disabled}
                                onChange={(e) =>
                                  handleChangeAccountStatus(
                                    dateKey,
                                    acc.id,
                                    e.target.value as '' | AiAccountStatus
                                  )
                                }
                                className={`w-full rounded-[10px] border px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#a62cff] min-h-[36px] cursor-pointer ${getSelectClasses(
                                  value || undefined,
                                  disabled
                                )}`}
                              >
                                {STATUS_OPTIONS.map((opt) => (
                                  <option
                                    key={opt.value || 'unset'}
                                    value={opt.value}
                                    className="bg-[var(--card)] text-[var(--ink)] font-medium"
                                  >
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                        );
                      })}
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
