import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'drawer' | 'footer';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  const buttonClasses =
    variant === 'drawer'
      ? 'flex w-full items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-4 py-2.5 text-sm font-semibold text-[#102544] transition-colors hover:bg-[#E2E8F0] dark:border-[#24385C] dark:bg-[#16294B] dark:text-[#F1F5F9] dark:hover:bg-[#1E355E]'
      : variant === 'footer'
      ? 'inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-[#24385C] bg-[#16294B] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1B3A6B]'
      : 'inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-2.5 text-xs font-semibold text-[#102544] transition-colors hover:bg-[#E2E8F0] sm:px-3 dark:border-[#24385C] dark:bg-[#16294B] dark:text-[#F1F5F9] dark:hover:bg-[#1E355E]';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={isIOS ? 'Install Learn With TG on iOS' : 'Install Learn With TG App'}
        className={buttonClasses}
      >
        {isIOS ? <Smartphone className="h-3.5 w-3.5 shrink-0" /> : <Download className="h-3.5 w-3.5 shrink-0" />}
        <span className={variant === 'header' ? 'hidden xl:inline' : ''}>
          {isIOS ? 'Add App' : 'Install App'}
        </span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1730]/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-pwa-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xl dark:border-[#24385C] dark:bg-[#122443]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="ios-pwa-title"
                  className="font-display text-base font-bold text-[#172033] dark:text-[#F1F5F9]"
                >
                  Install Learn With TG
                </h3>
                <p className="mt-1 text-xs text-[#64748B] dark:text-[#9FB0C8]">
                  Add to your iPhone or iPad Home Screen for full-screen app access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install instructions"
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#EDF2FA] hover:text-[#172033] dark:text-[#9FB0C8] dark:hover:bg-[#16294B] dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="mt-4 space-y-2.5 text-sm text-[#172033] dark:text-[#F1F5F9]">
              <li className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] p-2.5 dark:border-[#24385C] dark:bg-[#0B1730]">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#102544] font-mono-num text-xs font-bold text-[#FACC15]">
                  1
                </span>
                <span>
                  Tap the <strong className="inline-flex items-center gap-1">Share <Share className="inline h-3.5 w-3.5" /></strong> button in the Safari toolbar.
                </span>
              </li>
              <li className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] p-2.5 dark:border-[#24385C] dark:bg-[#0B1730]">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#102544] font-mono-num text-xs font-bold text-[#FACC15]">
                  2
                </span>
                <span>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full rounded-xl bg-[#FACC15] py-2.5 text-sm font-bold text-[#102544] transition-colors hover:bg-[#EAB308]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 left-4 z-50 flex items-center gap-2 rounded-xl border border-[#FACC15]/40 bg-[#102544] px-3 py-2 text-xs font-medium text-[#FACC15] shadow-lg lg:bottom-4"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#FACC15]" />
      <span>Offline Mode — Cached pages active</span>
    </div>
  );
};
