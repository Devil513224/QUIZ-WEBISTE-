import React from 'react';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const DemoLabel: React.FC<{ text?: string; className?: string }> = ({ text, className = '' }) => {
  const { t } = useApp();
  return (
    <span
      className={`inline-block text-xs font-semibold tracking-wide text-[#102544] dark:text-[#FACC15] ${className}`}
    >
      {text || t.common.demo}
    </span>
  );
};

export const EmptyState: React.FC<{
  title?: string;
  subtitle?: string;
  onReset?: () => void;
  resetLabel?: string;
  onAction?: () => void;
  actionLabel?: string;
}> = ({ title, subtitle, onReset, resetLabel, onAction, actionLabel }) => {
  const { t } = useApp();
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white px-6 py-12 text-center shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-xl bg-[#EDF2FA] text-[#102544] dark:bg-[#16294B] dark:text-[#FACC15]">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="font-display text-lg font-bold text-[#172033] dark:text-white">
        {title || t.common.emptyTitle}
      </h3>
      <p className="mt-1 max-w-md text-sm text-[#64748B] dark:text-[#9FB0C8]">
        {subtitle || t.common.emptySubtitle}
      </p>
      {(onAction || onReset) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {onAction && actionLabel && (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-xl bg-[#102544] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1B3A6B] dark:bg-[#FACC15] dark:text-[#102544] dark:hover:bg-[#FDE047]"
            >
              {actionLabel}
            </button>
          )}
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-4 text-sm font-semibold text-[#172033] transition-colors hover:bg-[#E2E8F0] dark:border-[#24385C] dark:bg-[#16294B] dark:text-slate-100 dark:hover:bg-[#1D355E]"
            >
              {resetLabel || t.common.resetFilters}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export const LoadingState: React.FC<{ message?: string }> = ({ message }) => {
  const { t } = useApp();
  return (
    <div className="flex items-center justify-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-6 py-12 text-[#64748B] shadow-xs dark:border-[#24385C] dark:bg-[#122443] dark:text-[#9FB0C8]">
      <Loader2 className="h-5 w-5 animate-spin text-[#102544] dark:text-[#FACC15]" />
      <span className="text-sm font-medium">{message || t.common.loading}</span>
    </div>
  );
};

export const ErrorState: React.FC<{ message?: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => {
  const { t } = useApp();
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E5484D]/30 bg-white px-6 py-12 text-center shadow-xs dark:border-[#E5484D]/40 dark:bg-[#122443]">
      <AlertCircle className="mb-3 h-9 w-9 text-[#E5484D]" />
      <h3 className="font-display text-lg font-bold text-[#172033] dark:text-white">
        {t.common.errorTitle}
      </h3>
      <p className="mt-1 text-sm text-[#64748B] dark:text-[#9FB0C8]">
        {message || t.common.errorSubtitle}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 h-10 rounded-xl bg-[#102544] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1B3A6B] dark:bg-[#FACC15] dark:text-[#102544]"
        >
          {t.common.retry}
        </button>
      )}
    </div>
  );
};
