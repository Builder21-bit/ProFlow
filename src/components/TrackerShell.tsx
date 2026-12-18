import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Repeat,
  Save,
} from 'lucide-react';
import { useProflow } from '../context/ProflowContext';
import {
  BS_MAX_YEAR,
  BS_MIN_YEAR,
  buildGregorianMonthGrid,
  buildNepaliMonthGrid,
  formatDateForDisplay,
  GREGORIAN_MONTHS,
  gregorianToNepali,
  NEPALI_MONTHS,
  parseLocalDateKey,
  WEEKDAYS_SHORT,
  type CalendarCell,
} from '../lib/calendar';
import { getDateRangeKeys, getMonthRangeForDisplay } from '../lib/trackers';
import { UnsavedChangesModal } from './UnsavedChangesModal';

export type TrackerViewMode = 'calendar' | 'table';

interface TrackerShellProps {
  title: string;
  description: string;
  isDirty: boolean;
  saving: boolean;
  justSaved: boolean;
  saveError: string | null;
  onSaveChanges: () => Promise<void>;
  onDiscardChanges: () => void;
  renderCalendarCell: (cell: CalendarCell, isSelected: boolean) => ReactNode;
  renderDayDetails: (dateKey: string) => ReactNode;
  calendarLegend?: ReactNode;
  renderTableView: (params: {
    dateKeys: string[];
    todayKey: string;
  }) => ReactNode;
}

export function TrackerShell({
  title,
  description,
  isDirty,
  saving,
  justSaved,
  saveError,
  onSaveChanges,
  onDiscardChanges,
  renderCalendarCell,
  renderDayDetails,
  calendarLegend,
  renderTableView,
}: TrackerShellProps) {
  const {
    calendarType,
    setCalendarType,
    activePeriod,
    todayKey,
    registerUnsavedGuard,
  } = useProflow();

  const [viewMode, setViewMode] = useState<TrackerViewMode>('calendar');
  const [isFlipping, setIsFlipping] = useState(false);
  const [flipTarget, setFlipTarget] = useState<TrackerViewMode>('calendar');
  const flipTimerRef = useRef<number | null>(null);
  const [flipPromptOpen, setFlipPromptOpen] = useState(false);

  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  const initialAd = parseLocalDateKey(todayKey);
  const initialBs = gregorianToNepali(todayKey);
  const [adYear, setAdYear] = useState<number>(initialAd.year);
  const [adMonthIdx, setAdMonthIdx] = useState<number>(initialAd.month - 1);
  const [bsYear, setBsYear] = useState<number>(initialBs.year);
  const [bsMonthIdx, setBsMonthIdx] = useState<number>(initialBs.monthIndex);

  const syncMonthToDateKey = (dateKey: string) => {
    const ad = parseLocalDateKey(dateKey);
    const bs = gregorianToNepali(dateKey);
    setAdYear(ad.year);
    setAdMonthIdx(ad.month - 1);
    setBsYear(bs.year);
    setBsMonthIdx(bs.monthIndex);
  };

  useEffect(() => {
    setSelectedDateKey(todayKey);
    syncMonthToDateKey(todayKey);
  }, [todayKey]);

  useEffect(() => {
    syncMonthToDateKey(selectedDateKey);
  }, [calendarType]);

  useEffect(() => {
    registerUnsavedGuard({
      isDirty: viewMode === 'table' && isDirty,
      saveChanges: onSaveChanges,
      discardChanges: onDiscardChanges,
    });
  }, [viewMode, isDirty, onSaveChanges, onDiscardChanges, registerUnsavedGuard]);

  useEffect(() => {
    return () => {
      registerUnsavedGuard(null);
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
      }
    };
  }, [registerUnsavedGuard]);

  useEffect(() => {
    if (!(viewMode === 'table' && isDirty)) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [viewMode, isDirty]);

  const executeFlip = (nextMode: TrackerViewMode) => {
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
    }
    setFlipTarget(nextMode);
    setIsFlipping(true);
    flipTimerRef.current = window.setTimeout(() => {
      setViewMode(nextMode);
      setIsFlipping(false);
      flipTimerRef.current = null;
    }, 480);
  };

  const handleFlipClick = () => {
    const nextMode: TrackerViewMode = viewMode === 'calendar' ? 'table' : 'calendar';
    if (viewMode === 'table' && isDirty) {
      setFlipPromptOpen(true);
      return;
    }
    executeFlip(nextMode);
  };

  const calendarCells = useMemo(() => {
    if (calendarType === 'nepali') {
      return buildNepaliMonthGrid(bsYear, bsMonthIdx, todayKey);
    }
    return buildGregorianMonthGrid(adYear, adMonthIdx, todayKey);
  }, [calendarType, adYear, adMonthIdx, bsYear, bsMonthIdx, todayKey]);

  const tableDateKeys = useMemo(() => {
    if (activePeriod) {
      return getDateRangeKeys(activePeriod.startDate, activePeriod.endDate);
    }
    return getMonthRangeForDisplay(calendarType, adYear, adMonthIdx, bsYear, bsMonthIdx);
  }, [activePeriod, calendarType, adYear, adMonthIdx, bsYear, bsMonthIdx]);

  const monthHeading =
    calendarType === 'nepali'
      ? `${NEPALI_MONTHS[bsMonthIdx]} ${bsYear}`
      : `${GREGORIAN_MONTHS[adMonthIdx]} ${adYear}`;

  const handlePrevMonth = () => {
    if (calendarType === 'nepali') {
      if (bsMonthIdx === 0) {
        if (bsYear > BS_MIN_YEAR) {
          setBsYear((y) => y - 1);
          setBsMonthIdx(11);
        }
      } else {
        setBsMonthIdx((m) => m - 1);
      }
      return;
    }
    if (adMonthIdx === 0) {
      setAdYear((y) => y - 1);
      setAdMonthIdx(11);
    } else {
      setAdMonthIdx((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calendarType === 'nepali') {
      if (bsMonthIdx === 11) {
        if (bsYear < BS_MAX_YEAR) {
          setBsYear((y) => y + 1);
          setBsMonthIdx(0);
        }
      } else {
        setBsMonthIdx((m) => m + 1);
      }
      return;
    }
    if (adMonthIdx === 11) {
      setAdYear((y) => y + 1);
      setAdMonthIdx(0);
    } else {
      setAdMonthIdx((m) => m + 1);
    }
  };

  const scopeLabel = activePeriod
    ? `${activePeriod.name} · ${formatDateForDisplay(
        activePeriod.startDate,
        calendarType
      )} – ${formatDateForDisplay(activePeriod.endDate, calendarType)}`
    : `${monthHeading} · No period selected`;

  const flipButton = (
    <button
      type="button"
      onClick={handleFlipClick}
      disabled={isFlipping}
      className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-gradient-to-br from-[#7b2cff] to-[#a62cff] hover:opacity-95 disabled:opacity-50 px-3.5 sm:px-4 py-2 text-xs font-bold text-white transition-opacity min-h-[40px] whitespace-nowrap shadow-sm shadow-[#7b2cff]/25 cursor-pointer"
    >
      <Repeat className="h-3.5 w-3.5 shrink-0" />
      <span>{viewMode === 'calendar' ? 'Flip to Tracking Table' : 'Back to Calendar'}</span>
    </button>
  );

  const calendarContent = (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3 sm:p-5 min-w-0 overflow-x-clip">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[var(--line)]">
        <div>
          <h3 className="font-display text-[17px] font-bold text-[var(--ink)] tabular-nums">
            {monthHeading}
          </h3>
          <p className="mt-0.5 text-xs text-[var(--mute)]">
            Week starts Sunday ·{' '}
            {calendarType === 'nepali' ? 'Bikram Sambat (BS)' : 'Gregorian (AD)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Calendar system"
            className="inline-flex items-center rounded-[10px] bg-[var(--bg)] p-1 border border-[var(--line)]"
          >
            <button
              type="button"
              onClick={() => void setCalendarType('gregorian')}
              className={`px-2.5 py-1 text-xs font-bold rounded-[7px] transition-all whitespace-nowrap min-h-[30px] cursor-pointer ${
                calendarType === 'gregorian'
                  ? 'bg-gradient-to-br from-[#7b2cff] to-[#a62cff] text-white'
                  : 'text-[var(--mute)] hover:text-[var(--ink)]'
              }`}
            >
              Gregorian
            </button>
            <button
              type="button"
              onClick={() => void setCalendarType('nepali')}
              className={`px-2.5 py-1 text-xs font-bold rounded-[7px] transition-all whitespace-nowrap min-h-[30px] cursor-pointer ${
                calendarType === 'nepali'
                  ? 'bg-gradient-to-br from-[#7b2cff] to-[#a62cff] text-white'
                  : 'text-[var(--mute)] hover:text-[var(--ink)]'
              }`}
            >
              Nepali (BS)
            </button>
          </div>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="inline-flex items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:border-[#a62cff] min-h-[36px] min-w-[36px] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedDateKey(todayKey);
                syncMonthToDateKey(todayKey);
              }}
              className="px-3 py-1.5 rounded-[10px] border border-[var(--line)] bg-[var(--bg)] text-xs font-bold text-[var(--ink)] hover:border-[#a62cff] min-h-[36px] cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="inline-flex items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--bg)] text-[var(--ink)] hover:border-[#a62cff] min-h-[36px] min-w-[36px] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {calendarLegend && (
        <div className="pt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--mute)]">
          {calendarLegend}
        </div>
      )}

      {/* Sunday-Start Header */}
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 pt-3 pb-1.5">
        {WEEKDAYS_SHORT.map((day, idx) => (
          <div
            key={day}
            className={`text-center text-xs font-bold py-1 ${
              idx === 6 ? 'text-[#fbaa47]' : 'text-[var(--mute)]'
            }`}
          >
            {day}
          </div>
        ))}
      </div>

      {/* Prototype-inspired Clean Calendar Cells */}
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {calendarCells.map((cell) => {
          const isSelected = cell.dateKey === selectedDateKey;
          const isFuture = cell.dateKey > todayKey;
          const inActivePeriod =
            activePeriod !== null &&
            cell.dateKey >= activePeriod.startDate &&
            cell.dateKey <= activePeriod.endDate;

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => setSelectedDateKey(cell.dateKey)}
              className={`relative flex flex-col justify-between rounded-[9px] sm:rounded-[10px] p-1 sm:p-2 min-h-[54px] sm:min-h-[74px] text-left transition-all border min-w-0 cursor-pointer ${
                isSelected
                  ? 'bg-gradient-to-br from-[#7b2cff] to-[#a62cff] text-white border-transparent shadow-sm shadow-[#7b2cff]/30'
                  : inActivePeriod
                  ? 'border-[#7b2cff]/40 bg-[#7b2cff]/10 hover:border-[#a62cff]'
                  : 'border-[var(--line)] bg-[var(--bg)]/60 hover:border-[#a62cff]/60'
              } ${!cell.inCurrentMonth ? 'opacity-40' : ''}`}
            >
              <div className="w-full flex items-center justify-between gap-0.5">
                <span
                  className={`text-[11px] sm:text-sm font-bold tabular-nums leading-none ${
                    isSelected
                      ? 'text-white'
                      : cell.isToday
                      ? 'text-[#a62cff] underline decoration-2 underline-offset-4'
                      : cell.dayOfWeek === 6
                      ? 'text-[#fbaa47]'
                      : 'text-[var(--ink)]'
                  }`}
                >
                  {cell.primaryDay}
                </span>
                {isFuture && (
                  <Lock
                    className={`h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0 ${
                      isSelected ? 'text-white/80' : 'text-[var(--mute)]'
                    }`}
                  />
                )}
              </div>

              <div className="mt-1 w-full space-y-0.5 min-w-0">
                {renderCalendarCell(cell, isSelected)}
                <p
                  className={`text-[8.5px] sm:text-[10px] font-mono tabular-nums truncate leading-tight ${
                    isSelected ? 'text-white/80' : 'text-[var(--mute)]'
                  }`}
                >
                  {cell.secondaryLabel}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Day Inspector */}
      <div className="mt-4 pt-3.5 border-t border-[var(--line)]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-[var(--ink)] tabular-nums">
            <span>
              {formatDateForDisplay(
                selectedDateKey,
                calendarType === 'nepali' ? 'nepali' : 'gregorian'
              )}
            </span>
            <span className="text-[var(--mute)]" aria-hidden="true">
              ·
            </span>
            <span className="text-[var(--mute)] font-medium">
              {formatDateForDisplay(
                selectedDateKey,
                calendarType === 'nepali' ? 'gregorian' : 'nepali'
              )}
            </span>
            <span className="text-[var(--mute)]" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-xs text-[var(--mute)]">{selectedDateKey}</span>
          </div>

          {selectedDateKey <= todayKey && (
            <button
              type="button"
              onClick={handleFlipClick}
              className="px-2.5 py-1.5 rounded-lg border border-[#a62cff]/40 bg-[#7b2cff]/10 text-xs font-bold text-[#7b2cff] dark:text-[#c084fc] hover:bg-[#7b2cff]/20 cursor-pointer min-h-[34px]"
            >
              Edit in Table View
            </button>
          )}
        </div>
        {renderDayDetails(selectedDateKey)}
      </div>

      <div className="mt-4 pt-3 border-t border-[var(--line)] flex justify-center">
        {flipButton}
      </div>
    </div>
  );

  const tableContent = (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3 sm:p-5 space-y-4 min-w-0 overflow-x-clip">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-[17px] font-bold text-[var(--ink)]">
            Daily Table ({tableDateKeys.length} days)
          </h3>
          <p className="text-xs text-[var(--mute)]">
            Past days and today are editable. Future dates are locked. Marking Rest Day applies to
            all trackers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isDirty && (
            <span className="text-xs font-bold text-[#fbaa47]">Unsaved changes</span>
          )}
          {!isDirty && justSaved && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#4ade80]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Saved
            </span>
          )}
          {isDirty && (
            <button
              type="button"
              onClick={onDiscardChanges}
              disabled={saving}
              className="px-3 py-2 rounded-[10px] border border-[var(--line)] text-xs font-bold text-[var(--ink)] hover:border-[#fbaa47] min-h-[40px] cursor-pointer"
            >
              Discard
            </button>
          )}
          <button
            type="button"
            onClick={() => void onSaveChanges()}
            disabled={!isDirty || saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-gradient-to-br from-[#7b2cff] to-[#a62cff] hover:opacity-95 disabled:opacity-45 text-xs font-bold text-white transition-opacity min-h-[40px] whitespace-nowrap cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {saveError && (
        <div
          role="alert"
          className="rounded-xl border border-[#fbaa47]/50 bg-[#fbaa47]/15 px-4 py-2.5 text-xs text-[#fbaa47]"
        >
          {saveError}
        </div>
      )}

      {renderTableView({ dateKeys: tableDateKeys, todayKey })}

      <div className="pt-2 flex justify-center">{flipButton}</div>
    </div>
  );

  return (
    <div className="space-y-4 min-w-0">
      {/* Tracker Action Header */}
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2 className="font-display text-base sm:text-lg font-bold text-[var(--ink)]">{title}</h2>
            <span className="text-xs font-bold text-[#a62cff]">
              · {viewMode === 'calendar' ? 'Calendar View' : 'Table View'}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[var(--mute)] break-words sm:truncate">
            {description} · {scopeLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {viewMode === 'table' && (
            <button
              type="button"
              onClick={() => void onSaveChanges()}
              disabled={!isDirty || saving}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-gradient-to-br from-[#7b2cff] to-[#a62cff] hover:opacity-95 disabled:opacity-45 px-3.5 py-2 text-xs font-bold text-white transition-opacity min-h-[40px] whitespace-nowrap cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          )}
          {flipButton}
        </div>
      </div>

      {/* 3D Flip Stage during animation, flat flow when settled for native sticky table support */}
      {isFlipping ? (
        <div className="flip-stage">
          <div
            className={`flip-card grid grid-cols-1 ${
              flipTarget === 'table' ? 'is-flipped' : ''
            }`}
          >
            <div className="col-start-1 row-start-1 flip-face pointer-events-none">
              {calendarContent}
            </div>
            <div className="col-start-1 row-start-1 flip-face flip-face-back pointer-events-none max-h-[680px] overflow-hidden">
              {tableContent}
            </div>
          </div>
        </div>
      ) : viewMode === 'calendar' ? (
        calendarContent
      ) : (
        tableContent
      )}

      <UnsavedChangesModal
        open={flipPromptOpen}
        onSaveAndContinue={async () => {
          await onSaveChanges();
          setFlipPromptOpen(false);
          executeFlip('calendar');
        }}
        onDiscardAndContinue={() => {
          onDiscardChanges();
          setFlipPromptOpen(false);
          executeFlip('calendar');
        }}
        onCancel={() => setFlipPromptOpen(false)}
      />
    </div>
  );
}
