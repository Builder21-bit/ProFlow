import { Calendar, Layers, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useProflow } from '../context/ProflowContext';
import { ProflowLogo } from './ProflowLogo';

export function SignInView() {
  const { signInWithGoogle, signingIn, authError, theme, setTheme } = useProflow();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <ProflowLogo size="md" />
        <button
          type="button"
          onClick={() => void setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--card)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[#a62cff] transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-4 w-4 text-[#fbaa47]" />
              <span>Light mode</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-[#7b2cff]" />
              <span>Dark mode</span>
            </>
          )}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <section className="lg:col-span-7 space-y-6">
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[var(--ink)] leading-tight [text-wrap:balance]">
              Track your habits. Build a better arc.
            </h1>
            <p className="text-base sm:text-lg text-[var(--mute)] max-w-xl leading-relaxed">
              PROFLOW organizes your AI accounts, study sessions, and reading logs around local
              daily records, custom tracking periods, and dual Gregorian &amp; Bikram Sambat
              calendars.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
                <Calendar className="h-5 w-5 text-[#a62cff]" />
                <h2 className="mt-3 text-sm font-bold text-[var(--ink)]">Dual Calendar</h2>
                <p className="mt-1 text-xs text-[var(--mute)] leading-relaxed">
                  Switch cleanly between Gregorian and Bikram Sambat with Sunday-start grids.
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
                <Layers className="h-5 w-5 text-[#4b9cff]" />
                <h2 className="mt-3 text-sm font-bold text-[var(--ink)]">Custom Periods</h2>
                <p className="mt-1 text-xs text-[var(--mute)] leading-relaxed">
                  Define non-overlapping sprints while preserving every archived record.
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
                <ShieldCheck className="h-5 w-5 text-[#4ade80]" />
                <h2 className="mt-3 text-sm font-bold text-[var(--ink)]">Private Cloud Sync</h2>
                <p className="mt-1 text-xs text-[var(--mute)] leading-relaxed">
                  Protected by user-isolated security rules and local YYYY-MM-DD keys.
                </p>
              </div>
            </div>
          </section>

          <section className="lg:col-span-5">
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 sm:p-8 shadow-lg">
              <ProflowLogo variant="sidebar" />
              <h2 className="mt-2 font-display text-lg font-bold text-[var(--ink)] text-center">
                Sign in to your workspace
              </h2>
              <p className="mt-1.5 text-xs text-[var(--mute)] text-center">
                Sync settings, tracking periods, AI accounts, and study logs across laptop and phone.
              </p>

              {authError && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-[#fbaa47]/50 bg-[#fbaa47]/15 px-4 py-3 text-xs text-[#fbaa47]"
                >
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={signingIn}
                className="mt-6 w-full inline-flex items-center justify-center gap-3 rounded-[10px] bg-gradient-to-br from-[#7b2cff] to-[#a62cff] hover:opacity-95 disabled:opacity-60 px-5 py-3 text-sm font-bold text-white transition-opacity min-h-[48px] shadow-md shadow-[#7b2cff]/25 cursor-pointer"
              >
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.98h5.27c-.45 2.38-2.55 4.02-5.27 4.02-3.22 0-5.84-2.62-5.84-5.84s2.62-5.84 5.84-5.84c1.49 0 2.84.56 3.88 1.48l2.24-2.24C16.72 4.35 14.57 3.5 12.18 3.5 7.34 3.5 3.4 7.44 3.4 12.26s3.94 8.76 8.78 8.76c4.99 0 8.52-3.51 8.52-8.45 0-.5-.06-.99-.15-1.47z"
                  />
                </svg>
                <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
              </button>

              <p className="mt-4 text-xs text-[var(--mute)] text-center">
                Your workspace records are isolated to your verified Google account.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
