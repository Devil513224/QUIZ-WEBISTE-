import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck, RotateCcw, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DemoLabel, EmptyState } from '../components/CommonUI';

export const NotificationsPage: React.FC = () => {
  const {
    state,
    t,
    toggleNotifRead,
    markAllNotifsRead,
    clearAllNotifs,
    restoreNotifs,
    unreadNotificationsCount,
  } = useApp();

  const [viewMode, setViewMode] = useState<'all' | 'unread'>('all');
  const [audience, setAudience] = useState<string>('All');
  const [typeFilter, setTypeFilter] = useState<string>('All');

  const activeNotifs = useMemo(
    () => state.notificationsList.filter((n) => n.published !== false),
    [state.notificationsList]
  );

  const audiences = useMemo(
    () => ['All', ...Array.from(new Set(activeNotifs.map((n) => n.audience)))],
    [activeNotifs]
  );
  const types = useMemo(
    () => ['All', ...Array.from(new Set(activeNotifs.map((n) => n.type)))],
    [activeNotifs]
  );

  const visibleList = activeNotifs.filter((item) => {
    if (state.notifications.clearedIds.includes(item.id)) return false;
    const isRead = state.notifications.readIds.includes(item.id);
    if (viewMode === 'unread' && isRead) return false;
    if (audience !== 'All' && item.audience !== audience) return false;
    if (typeFilter !== 'All' && item.type !== typeFilter) return false;
    return true;
  });

  const allCleared =
    activeNotifs.length > 0 &&
    activeNotifs.every((n) => state.notifications.clearedIds.includes(n.id));

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-white shadow-sm sm:flex-row sm:items-end sm:justify-between sm:p-8">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Bell className="h-5 w-5 text-[#FACC15]" />
            <DemoLabel text={t.common.sample} />
          </div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            {t.notifications.title}
          </h1>
          <p className="mt-1 text-sm text-[#CBD5E1]">
            {t.notifications.unreadCount.replace('{count}', String(unreadNotificationsCount))}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={markAllNotifsRead}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-white/20"
          >
            <CheckCheck className="h-4 w-4" />
            <span>{t.notifications.markAllRead}</span>
          </button>

          {allCleared ? (
            <button
              type="button"
              onClick={restoreNotifs}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FACC15] px-4 text-xs sm:text-sm font-bold text-[#102544] transition-colors hover:bg-[#EAB308]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{t.notifications.restoreCleared}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={clearAllNotifs}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-400/40 bg-red-500/15 px-4 text-xs sm:text-sm font-semibold text-red-200 transition-colors hover:bg-red-500/25"
            >
              <Trash2 className="h-4 w-4" />
              <span>{t.notifications.clearAll}</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-[#E2E8F0] p-1 dark:border-[#24385C]">
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors ${
                viewMode === 'all'
                  ? 'bg-[#102544] text-white dark:bg-[#FACC15] dark:text-[#102544]'
                  : 'text-[#64748B] dark:text-[#9FB0C8]'
              }`}
            >
              {t.notifications.all}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('unread')}
              className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors ${
                viewMode === 'unread'
                  ? 'bg-[#102544] text-white dark:bg-[#FACC15] dark:text-[#102544]'
                  : 'text-[#64748B] dark:text-[#9FB0C8]'
              }`}
            >
              {t.notifications.unread}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#64748B] dark:text-[#9FB0C8]">
              {t.notifications.forAudience}:
            </span>
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs sm:text-sm text-[#172033] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-white"
            >
              {audiences.map((aud) => (
                <option key={aud} value={aud}>
                  {aud === 'All' ? t.common.all : aud}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {types.map((tp) => (
            <button
              key={tp}
              type="button"
              onClick={() => setTypeFilter(tp)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                typeFilter === tp
                  ? 'border-[#102544] bg-[#102544] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#102544]'
                  : 'border-[#E2E8F0] bg-[#F4F7FC] text-[#172033] hover:bg-[#EDF2FA] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#F1F5F9] dark:hover:bg-[#16294B]'
              }`}
            >
              {tp === 'All' ? t.common.all : tp}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {allCleared ? (
        <EmptyState
          title={t.notifications.emptyCleared}
          onReset={restoreNotifs}
          resetLabel={t.notifications.restoreCleared}
        />
      ) : visibleList.length === 0 ? (
        <EmptyState
          title={t.notifications.emptyFiltered}
          onReset={() => {
            setViewMode('all');
            setAudience('All');
            setTypeFilter('All');
          }}
        />
      ) : (
        <div className="space-y-3">
          {visibleList.map((item) => {
            const isRead = state.notifications.readIds.includes(item.id);
            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                  isRead
                    ? 'border-[#E2E8F0] bg-white/85 dark:border-[#24385C] dark:bg-[#122443]/70'
                    : 'border-[#102544]/35 bg-white shadow-xs dark:border-[#FACC15]/40 dark:bg-[#122443]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {!isRead && (
                      <span className="rounded bg-[#FACC15] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#102544]">
                        New
                      </span>
                    )}
                    <span className="font-bold text-[#102544] dark:text-[#FACC15]">
                      {item.type}
                    </span>
                    <span className="text-[#64748B]">·</span>
                    <span className="text-[#64748B] dark:text-[#9FB0C8]">{item.audience}</span>
                    <span className="text-[#64748B]">·</span>
                    <span className="font-mono-num text-[#64748B] dark:text-[#9FB0C8]">
                      {item.date}
                    </span>
                  </div>
                  <h2 className="mt-1 font-display text-base font-bold text-[#102544] dark:text-white">
                    {item.title}
                  </h2>
                  <p className="mt-0.5 text-sm text-[#64748B] dark:text-[#9FB0C8]">
                    {item.message}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleNotifRead(item.id)}
                  className="shrink-0 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#102544] hover:bg-[#EDF2FA] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-white dark:hover:bg-[#16294B]"
                >
                  {isRead ? t.notifications.unread : t.common.saved.replace('d', '') === 'Save' ? 'Mark read' : '✓'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
