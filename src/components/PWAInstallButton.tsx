import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu';
  onAction?: () => void;
}

export function PWAInstallButton({ variant = 'header', onAction }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onAction?.();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'menu' ? (
        <button
          type="button"
          onClick={handleClick}
          className="flex w-full items-center gap-3 rounded-xl border border-[#d4af61]/50 bg-[#faf2e3] dark:bg-[#1e1b15] px-4 py-3 text-sm font-semibold text-[#641c32] dark:text-[#f4a4b8] transition-colors hover:bg-[#f5ebd7] dark:hover:bg-[#2b251b] cursor-pointer"
        >
          <Download className="h-4 w-4 shrink-0 text-[#641c32] dark:text-[#f4a4b8]" aria-hidden="true" />
          <span>{isInstallable ? 'Install App' : 'Install on iPhone / iPad'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          aria-label={isInstallable ? 'Install Lumen app' : 'Install Lumen on iOS'}
          title={isInstallable ? 'Install Lumen app' : 'Install Lumen on iPhone or iPad'}
          className="hidden sm:inline-flex min-h-[36px] sm:min-h-[40px] items-center gap-1.5 rounded-xl border border-[#d4af61]/60 bg-[#faf2e3] dark:bg-[#1e1b15] px-3 py-1.5 sm:py-2 text-xs font-semibold text-[#641c32] dark:text-[#f4a4b8] transition-colors hover:border-[#641c32] dark:hover:border-[#e68ea6] hover:bg-[#f5ebd7] dark:hover:bg-[#2b251b] whitespace-nowrap cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Install</span>
        </button>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#202b43]/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install Lumen on iPhone or iPad"
        >
          <div className="modal-pop w-full max-w-sm rounded-2xl border border-[#d4af61]/60 bg-sheet p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-[#641c32] dark:text-[#f4a4b8]">
                Install Lumen on iOS
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowIOSGuide(false);
                  onAction?.();
                }}
                aria-label="Close install instructions"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[#202b43] dark:text-[#f3f0e8]">
              <li className="flex items-start gap-2">
                <span className="font-mono text-xs font-bold text-[#641c32] dark:text-[#f4a4b8] pt-0.5">1.</span>
                <span>
                  Tap the <Share className="inline h-3.5 w-3.5 -mt-0.5 text-[#641c32] dark:text-[#f4a4b8]" />{' '}
                  <strong>Share</strong> button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono text-xs font-bold text-[#641c32] dark:text-[#f4a4b8] pt-0.5">2.</span>
                <span>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono text-xs font-bold text-[#641c32] dark:text-[#f4a4b8] pt-0.5">3.</span>
                <span>
                  Tap <strong>Add</strong> to launch Lumen like an app.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => {
                setShowIOSGuide(false);
                onAction?.();
              }}
              className="mt-4 w-full rounded-xl bg-[#641c32] py-2.5 text-xs font-bold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
