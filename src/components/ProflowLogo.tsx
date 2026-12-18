interface ProflowLogoProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'inline' | 'sidebar';
  showWordmark?: boolean;
}

export function ProflowLogo({
  size = 'md',
  variant = 'inline',
  showWordmark = true,
}: ProflowLogoProps) {
  if (variant === 'sidebar') {
    return (
      <div className="flex flex-col items-center text-center select-none px-4 pt-5 pb-3">
        <img
          src="/assets/proflow-mountain-logo.jpg"
          alt="PROFLOW mountain emblem"
          className="w-36 h-auto mx-auto proflow-logo-img pointer-events-none"
        />
        <span className="mt-1.5 font-display text-xl font-bold tracking-tight text-[var(--ink)]">
          PROFLOW
        </span>
        <span className="mt-0.5 text-xs text-[var(--mute)]">
          Track • Focus • Improve
        </span>
      </div>
    );
  }

  const imgWidth =
    size === 'lg' ? 'w-14' : size === 'sm' ? 'w-7 sm:w-9' : 'w-10 sm:w-11';
  const textSize =
    size === 'lg'
      ? 'text-xl tracking-tight'
      : size === 'sm'
      ? 'text-[15px] sm:text-base tracking-tight'
      : 'text-lg tracking-tight';

  return (
    <div className="inline-flex items-center gap-1.5 sm:gap-2 select-none whitespace-nowrap shrink-0">
      <img
        src="/assets/proflow-mountain-logo.jpg"
        alt="PROFLOW mountain emblem"
        className={`${imgWidth} h-auto shrink-0 proflow-logo-img pointer-events-none`}
      />
      {showWordmark && (
        <span className={`font-display font-bold text-[var(--ink)] ${textSize}`}>
          PROFLOW
        </span>
      )}
    </div>
  );
}
