import {
  BS_MAX_YEAR,
  BS_MIN_YEAR,
  formatDateForDisplay,
  getNepaliMonthDaysCount,
  gregorianToNepali,
  NEPALI_MONTHS,
  nepaliToGregorian,
} from '../lib/calendar';
import type { CalendarType } from '../types/proflow';

interface DualDateInputProps {
  id: string;
  label: string;
  value: string; // canonical YYYY-MM-DD
  calendarType: CalendarType;
  onChange: (nextDateKey: string) => void;
  minDateKey?: string;
}

export function DualDateInput({
  id,
  label,
  value,
  calendarType,
  onChange,
  minDateKey,
}: DualDateInputProps) {
  const validKey = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '2026-04-14';
  const bs = gregorianToNepali(validKey);
  const daysInBsMonth = getNepaliMonthDaysCount(bs.year, bs.monthIndex);

  const handleBsChange = (nextYear: number, nextMonthIdx: number, nextDay: number) => {
    const clampedYear = Math.min(BS_MAX_YEAR, Math.max(BS_MIN_YEAR, nextYear));
    const maxDays = getNepaliMonthDaysCount(clampedYear, nextMonthIdx);
    const clampedDay = Math.min(maxDays, Math.max(1, nextDay));
    onChange(nepaliToGregorian(clampedYear, nextMonthIdx, clampedDay));
  };

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-bold text-[var(--ink)] mb-1.5"
      >
        {label}
      </label>

      {calendarType === 'gregorian' ? (
        <input
          id={id}
          type="date"
          value={validKey}
          min={minDateKey}
          onChange={(e) => {
            if (e.target.value) {
              onChange(e.target.value);
            }
          }}
          className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-sm font-mono tabular-nums text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[#a62cff] min-h-[44px]"
        />
      ) : (
        <div id={id} className="grid grid-cols-[64px_minmax(0,1fr)_78px] gap-2">
          <select
            aria-label={`${label} Bikram Sambat day`}
            value={bs.date}
            onChange={(e) => handleBsChange(bs.year, bs.monthIndex, Number(e.target.value))}
            className="rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2.5 text-sm font-mono tabular-nums text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[#a62cff] min-h-[44px]"
          >
            {Array.from({ length: daysInBsMonth }, (_, idx) => idx + 1).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            aria-label={`${label} Bikram Sambat month`}
            value={bs.monthIndex}
            onChange={(e) => handleBsChange(bs.year, Number(e.target.value), bs.date)}
            className="rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2.5 text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[#a62cff] min-h-[44px]"
          >
            {NEPALI_MONTHS.map((mName, idx) => (
              <option key={mName} value={idx}>
                {mName}
              </option>
            ))}
          </select>
          <select
            aria-label={`${label} Bikram Sambat year`}
            value={bs.year}
            onChange={(e) => handleBsChange(Number(e.target.value), bs.monthIndex, bs.date)}
            className="rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2.5 text-sm font-mono tabular-nums text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[#a62cff] min-h-[44px]"
          >
            {Array.from({ length: BS_MAX_YEAR - BS_MIN_YEAR + 1 }, (_, idx) => BS_MIN_YEAR + idx).map(
              (yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              )
            )}
          </select>
        </div>
      )}

      <p className="mt-1.5 text-xs text-[var(--mute)] tabular-nums">
        {calendarType === 'gregorian'
          ? `Nepali BS: ${formatDateForDisplay(validKey, 'nepali')}`
          : `Gregorian AD: ${formatDateForDisplay(validKey, 'gregorian')} (${validKey})`}
      </p>
    </div>
  );
}
