import { useEffect, useMemo, useRef, useState } from 'react';
import { useProflow } from '../context/ProflowContext';
import {
  formatDateForDisplay,
  formatShortDateForDisplay,
} from '../lib/calendar';
import { calculatePeriodScore } from '../lib/scoring';
import type { NavSection } from '../types/proflow';

interface DashboardViewProps {
  onNavigate: (section: NavSection) => void;
}

function formatScore(value: number): string {
  return Number.isInteger(value) ? `${value}` : value.toFixed(1);
}

function formatDeltaPp(
  delta: number | null,
  compact = false
): { text: string; toneClass: string } {
  if (delta === null) {
    return {
      text: compact ? 'First non-rest day' : 'First non-rest day',
      toneClass: 'text-[var(--mute)]',
    };
  }
  if (delta > 0) {
    return {
      text: compact
        ? `+${formatScore(delta)} pp vs prev day`
        : `+${formatScore(delta)} pp vs previous non-rest day`,
      toneClass: 'text-emerald-600 dark:text-[#4ade80]',
    };
  }
  if (delta < 0) {
    return {
      text: compact
        ? `${formatScore(delta)} pp vs prev day`
        : `${formatScore(delta)} pp vs previous non-rest day`,
      toneClass: 'text-orange-600 dark:text-[#fbaa47]',
    };
  }
  return {
    text: compact ? '0 pp vs prev day' : '0 pp vs previous non-rest day',
    toneClass: 'text-[var(--mute)]',
  };
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const {
    calendarType,
    activePeriod,
    aiAccounts,
    dailyRecords,
    todayKey,
  } = useProflow();

  const activeAccountsCount = useMemo(
    () => aiAccounts.filter((a) => !a.archived).length,
    [aiAccounts]
  );

  const scoreResult = useMemo(
    () =>
      calculatePeriodScore(
        activePeriod,
        dailyRecords,
        activeAccountsCount,
        todayKey
      ),
    [activePeriod, dailyRecords, activeAccountsCount, todayKey]
  );

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const [chartWidth, setChartWidth] = useState<number>(640);

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) {
        setChartWidth((prev) => (Math.abs(prev - next) >= 4 ? next : prev));
      }
    };

    updateWidth();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Circular gauge math
  const ringRadius = 92;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const clampedPercent = Math.min(100, Math.max(0, scoreResult.overallPercent));
  const strokeDashoffset =
    ringCircumference - (clampedPercent / 100) * ringCircumference;

  // Responsive SVG geometry matched 1:1 to rendered container CSS pixels
  const isCompact = chartWidth < 500;
  const svgW = Math.max(272, chartWidth);
  const svgH = isCompact ? 224 : 290;
  const padLeft = isCompact ? 34 : 44;
  const padRight = isCompact ? 12 : 20;
  const padTop = isCompact ? 18 : 24;
  const padBottom = isCompact ? 30 : 36;
  const plotW = Math.max(120, svgW - padLeft - padRight);
  const plotH = svgH - padTop - padBottom;

  const series = scoreResult.series;
  const plottedPoints = useMemo(() => {
    if (series.length === 0) return [];
    return series.map((pt, idx) => {
      const x =
        series.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (series.length - 1)) * plotW;
      const y = padTop + plotH - (Math.min(100, Math.max(0, pt.score)) / 100) * plotH;
      return {
        ...pt,
        x,
        y,
        idx,
      };
    });
  }, [series, padLeft, padTop, plotW, plotH]);

  const linePath = useMemo(() => {
    if (plottedPoints.length === 0) return '';
    return plottedPoints
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`)
      .join(' ');
  }, [plottedPoints]);

  const areaPath = useMemo(() => {
    if (plottedPoints.length < 2) return '';
    const first = plottedPoints[0];
    const last = plottedPoints[plottedPoints.length - 1];
    const baselineY = padTop + plotH;
    return `${linePath} L ${last.x.toFixed(2)} ${baselineY} L ${first.x.toFixed(2)} ${baselineY} Z`;
  }, [linePath, plottedPoints, padTop, plotH]);

  const xTickIndices = useMemo(() => {
    const n = plottedPoints.length;
    if (n === 0) return [];
    const targetCount = isCompact ? 3 : 5;
    if (n <= targetCount) return plottedPoints.map((_, i) => i);
    const indices = new Set<number>();
    for (let i = 0; i < targetCount; i += 1) {
      indices.add(Math.round((i / (targetCount - 1)) * (n - 1)));
    }
    return Array.from(indices);
  }, [plottedPoints, isCompact]);

  const activeIndex =
    hoveredIndex !== null && hoveredIndex >= 0 && hoveredIndex < plottedPoints.length
      ? hoveredIndex
      : null;
  const activePoint = activeIndex !== null ? plottedPoints[activeIndex] : null;
  const activeDelta = activePoint
    ? formatDeltaPp(activePoint.deltaFromPrevious, isCompact)
    : null;

  const lineRangeEnd =
    activePeriod && activePeriod.endDate < todayKey ? activePeriod.endDate : todayKey;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5 items-stretch">
      {/* Container 1: Large Circular Chart of Overall Percentage Toward 100% */}
      <section className="lg:col-span-5 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-6 flex flex-col justify-between min-w-0">
        <div>
          <h2 className="font-display text-base sm:text-[17px] font-bold text-[var(--ink)] truncate">
            {activePeriod ? activePeriod.name : 'Overall Productivity'}
          </h2>
          <p className="mt-0.5 sm:mt-1 text-xs text-[var(--mute)] tabular-nums truncate">
            {activePeriod ? (
              <>
                <span className="sm:hidden">
                  {formatShortDateForDisplay(activePeriod.startDate, calendarType)} –{' '}
                  {formatShortDateForDisplay(activePeriod.endDate, calendarType)}
                </span>
                <span className="hidden sm:inline">
                  {formatDateForDisplay(activePeriod.startDate, calendarType)} –{' '}
                  {formatDateForDisplay(activePeriod.endDate, calendarType)}
                </span>
              </>
            ) : (
              'No tracking period selected'
            )}
          </p>
        </div>

        <div className="my-3 sm:my-5 flex items-center justify-center">
          <div className="relative w-44 h-44 sm:w-56 sm:h-56 flex items-center justify-center">
            <svg
              viewBox="0 0 240 240"
              className="w-full h-full -rotate-90"
              role="img"
              aria-label={`Overall period score ${formatScore(clampedPercent)} percent of 100 percent`}
            >
              <defs>
                <linearGradient id="proflow-score-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#4b4bff" />
                  <stop offset="50%" stopColor="#7b2cff" />
                  <stop offset="100%" stopColor="#a62cff" />
                </linearGradient>
              </defs>
              <circle
                cx="120"
                cy="120"
                r={ringRadius}
                fill="none"
                strokeWidth="22"
                stroke="var(--line)"
              />
              <circle
                cx="120"
                cy="120"
                r={ringRadius}
                fill="none"
                stroke="url(#proflow-score-ring)"
                strokeWidth="22"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-500 ease-out"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="font-display text-[38px] sm:text-[44px] font-bold text-[var(--ink)] tabular-nums leading-none">
                {formatScore(clampedPercent)}%
              </span>
              <span className="mt-1.5 text-xs font-medium text-[var(--mute)]">
                of 100%
              </span>
            </div>
          </div>
        </div>

        {!activePeriod ? (
          <div className="pt-1 flex items-center justify-center">
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="px-4 py-2.5 rounded-[10px] bg-gradient-to-br from-[#7b2cff] to-[#a62cff] hover:opacity-95 text-xs font-bold text-white transition-opacity min-h-[42px] cursor-pointer"
            >
              Create Period in Settings
            </button>
          </div>
        ) : (
          <div className="hidden lg:block min-h-[12px]" />
        )}
      </section>

      {/* Container 2: Line Graph of Daily Scores from Period Start Up to Today */}
      <section className="lg:col-span-7 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-6 flex flex-col justify-between min-w-0">
        <div className="flex items-baseline justify-between gap-2 min-w-0">
          <h2 className="font-display text-base sm:text-[17px] font-bold text-[var(--ink)] shrink-0">
            Daily Score
          </h2>
          {activePeriod && (
            <p className="text-xs text-[var(--mute)] tabular-nums truncate text-right">
              {formatShortDateForDisplay(activePeriod.startDate, calendarType)} –{' '}
              {formatShortDateForDisplay(lineRangeEnd, calendarType)}
            </p>
          )}
        </div>

        <div ref={chartContainerRef} className="relative mt-3 sm:mt-4 flex-1 flex flex-col justify-center min-w-0">
          {!activePeriod ? (
            <div className="py-12 sm:py-16 text-center text-sm text-[var(--mute)]">
              Select or create a tracking period in Settings to plot daily scores.
            </div>
          ) : plottedPoints.length === 0 ? (
            <div className="py-12 sm:py-16 text-center text-sm text-[var(--mute)]">
              {todayKey < activePeriod.startDate
                ? `Period starts ${formatDateForDisplay(activePeriod.startDate, calendarType)}.`
                : 'No non-rest days recorded up to today.'}
            </div>
          ) : (
            <div className="relative w-full">
              {/* Compact Inline Tooltip Bar on Mobile; Floating Tooltip Overlay on Desktop */}
              {isCompact ? (
                <div className="mb-2 min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)]/80 px-3 py-2 flex items-center justify-between gap-2">
                  {activePoint && activeDelta ? (
                    <>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[var(--mute)] tabular-nums truncate">
                          {formatDateForDisplay(activePoint.dateKey, calendarType)}
                        </p>
                        <p
                          className={`text-[11px] font-bold tabular-nums truncate ${activeDelta.toneClass}`}
                        >
                          {activeDelta.text}
                        </p>
                      </div>
                      <span className="font-display text-base font-bold text-[var(--ink)] tabular-nums shrink-0">
                        {formatScore(activePoint.score)}%
                      </span>
                    </>
                  ) : (
                    <p className="text-[11px] text-[var(--mute)]">
                      Tap any point on the graph to view score &amp; change
                    </p>
                  )}
                </div>
              ) : (
                activePoint &&
                activeDelta && (
                  <div
                    className="pointer-events-none absolute z-20 -top-2 rounded-xl border border-[var(--line)] bg-[var(--card)]/95 backdrop-blur-sm px-3 py-2 shadow-lg min-w-[190px] max-w-[240px]"
                    style={{
                      left: `${Math.min(72, Math.max(28, (activePoint.x / svgW) * 100))}%`,
                      transform: 'translateX(-50%)',
                    }}
                  >
                    <p className="text-[11px] font-medium text-[var(--mute)] tabular-nums">
                      {formatDateForDisplay(activePoint.dateKey, calendarType)}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-[var(--ink)] tabular-nums">
                      {formatScore(activePoint.score)}%
                    </p>
                    <p
                      className={`mt-0.5 text-[11px] font-bold tabular-nums ${activeDelta.toneClass}`}
                    >
                      {activeDelta.text}
                    </p>
                  </div>
                )
              )}

              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto overflow-visible select-none touch-pan-y"
                onPointerLeave={(e) => {
                  if (e.pointerType === 'mouse') {
                    setHoveredIndex(null);
                  }
                }}
                role="img"
                aria-label="Line graph of daily productivity scores from period start up to today"
              >
                <defs>
                  <linearGradient id="proflow-line-area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7b2cff" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#7b2cff" stopOpacity="0.0" />
                  </linearGradient>
                  <linearGradient id="proflow-line-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#7b2cff" />
                    <stop offset="100%" stopColor="#a62cff" />
                  </linearGradient>
                </defs>

                {/* Horizontal Gridlines & Y Labels */}
                {[0, 25, 50, 75, 100].map((tick) => {
                  const y = padTop + plotH - (tick / 100) * plotH;
                  return (
                    <g key={tick}>
                      <line
                        x1={padLeft}
                        x2={svgW - padRight}
                        y1={y}
                        y2={y}
                        stroke="var(--line)"
                        strokeWidth="1"
                        strokeDasharray={tick === 0 ? undefined : '3 3'}
                      />
                      <text
                        x={padLeft - 6}
                        y={y + 3.5}
                        textAnchor="end"
                        fill="var(--mute)"
                        style={{ fontSize: isCompact ? '10px' : '11px' }}
                        className="font-mono tabular-nums"
                      >
                        {tick}%
                      </text>
                    </g>
                  );
                })}

                {/* Area Fill */}
                {areaPath && <path d={areaPath} fill="url(#proflow-line-area)" />}

                {/* Score Line */}
                {plottedPoints.length > 1 && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="url(#proflow-line-stroke)"
                    strokeWidth={isCompact ? 2.5 : 3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Vertical Crosshair */}
                {activePoint && (
                  <line
                    x1={activePoint.x}
                    x2={activePoint.x}
                    y1={padTop}
                    y2={padTop + plotH}
                    stroke="#9b3cff"
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />
                )}

                {/* Visible Data Points */}
                {plottedPoints.map((pt) => {
                  const isActive = activeIndex === pt.idx;
                  const baseRadius = isCompact
                    ? plottedPoints.length <= 14
                      ? 4
                      : 3
                    : plottedPoints.length <= 14
                    ? 5
                    : 4;
                  return (
                    <g key={pt.dateKey}>
                      {isActive && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isCompact ? 9 : 10}
                          fill="#a62cff"
                          fillOpacity="0.24"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? (isCompact ? 6 : 7) : baseRadius}
                        fill={isActive ? '#ffffff' : '#7b2cff'}
                        stroke="#d8b4ff"
                        strokeWidth={isCompact ? 1.5 : 2}
                      />
                    </g>
                  );
                })}

                {/* X-Axis Labels */}
                {xTickIndices.map((idx) => {
                  const pt = plottedPoints[idx];
                  if (!pt) return null;
                  return (
                    <text
                      key={pt.dateKey}
                      x={pt.x}
                      y={svgH - (isCompact ? 6 : 8)}
                      textAnchor={
                        idx === 0 && plottedPoints.length > 1
                          ? 'start'
                          : idx === plottedPoints.length - 1 && plottedPoints.length > 1
                          ? 'end'
                          : 'middle'
                      }
                      fill="var(--mute)"
                      style={{ fontSize: isCompact ? '10px' : '11px' }}
                      className="font-mono tabular-nums"
                    >
                      {formatShortDateForDisplay(pt.dateKey, calendarType)}
                    </text>
                  );
                })}

                {/* Wide Hit Targets (Pointer Enter for mouse, Click for tap/mouse toggle) */}
                {plottedPoints.map((pt, idx) => {
                  const prevX = idx > 0 ? plottedPoints[idx - 1].x : padLeft;
                  const nextX =
                    idx < plottedPoints.length - 1
                      ? plottedPoints[idx + 1].x
                      : svgW - padRight;
                  const sliceLeft = idx === 0 ? padLeft - 8 : (prevX + pt.x) / 2;
                  const sliceRight =
                    idx === plottedPoints.length - 1 ? svgW - padRight + 8 : (pt.x + nextX) / 2;

                  return (
                    <rect
                      key={`hit-${pt.dateKey}`}
                      x={sliceLeft}
                      y={padTop - 8}
                      width={Math.max(10, sliceRight - sliceLeft)}
                      height={plotH + 20}
                      fill="transparent"
                      className="cursor-pointer"
                      onPointerEnter={(e) => {
                        if (e.pointerType === 'mouse') {
                          setHoveredIndex(idx);
                        }
                      }}
                      onClick={() =>
                        setHoveredIndex((prev) => (prev === idx ? null : idx))
                      }
                    />
                  );
                })}
              </svg>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
