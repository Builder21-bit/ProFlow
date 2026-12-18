import { useState } from 'react';
import { Check, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'settings' | 'compact';
}

export function PWAInstallButton({ variant = 'settings' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (variant === 'compact') {
    if (!isInstallable) return null;
    return (
      <button
        type="button"
        onClick={() => void promptInstall()}
        aria-label="Install PROFLOW app"
        title="Install PROFLOW to Home Screen"
        className="inline-flex items-center justify-center rounded-[10px] border border-[#a62cff]/50 bg-[#7b2cff]/20 text-[var(--ink)] hover:bg-[#7b2cff]/30 min-h-[38px] min-w-[38px] transition-colors cursor-pointer"
      >
        <Download className="h-4 w-4" />
      </button>
    );
  }

  return (
    <div className="mt-5 pt-5 border-t border-[var(--line)]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-[var(--ink)] flex items-center gap-1.5">
            <Smartphone className="h-3.5 w-3.5 text-[#a62cff]" />
            <span>Phone Home Screen App</span>
          </p>
          <p className="mt-0.5 text-xs text-[var(--mute)]">
            {isInstalled
              ? 'PROFLOW is installed on this device.'
              : isInstallable
              ? 'Install PROFLOW for standalone launch without browser bars.'
              : isIOS
              ? 'Add PROFLOW to your iPhone or iPad Home Screen via Safari.'
              : 'Installable on supported mobile browsers from your browser menu or when prompted.'}
          </p>
        </div>

        <div className="shrink-0">
          {isInstalled ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-[#4ade80]">
              <Check className="h-3.5 w-3.5" />
              <span>Installed</span>
            </span>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-gradient-to-br from-[#7b2cff] to-[#a62cff] hover:opacity-95 px-4 py-2 text-xs font-bold text-white transition-opacity min-h-[40px] whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install App</span>
            </button>
          ) : isIOS ? (
            <button
              type="button"
              onClick={() => setShowIosGuide((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#a62cff]/50 bg-[#7b2cff]/15 hover:bg-[#7b2cff]/25 px-4 py-2 text-xs font-bold text-[var(--ink)] transition-colors min-h-[40px] whitespace-nowrap cursor-pointer"
            >
              <Share className="h-3.5 w-3.5" />
              <span>Add to Home Screen</span>
            </button>
          ) : null}
        </div>
      </div>

      {isIOS && showIosGuide && (
        <div className="mt-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3.5 text-xs text-[var(--ink)] flex items-start justify-between gap-3">
          <ol className="list-decimal list-inside space-y-1">
            <li>
              Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
            </li>
            <li>
              Scroll down and tap <strong>Add to Home Screen</strong>.
            </li>
            <li>
              Tap <strong>Add</strong> in the top corner to install PROFLOW.
            </li>
          </ol>
          <button
            type="button"
            onClick={() => setShowIosGuide(false)}
            aria-label="Close instructions"
            className="text-[var(--mute)] hover:text-[var(--ink)] p-1 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
