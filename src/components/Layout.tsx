import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  BookOpen,
  Briefcase,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FileText,
  Globe,
  HelpCircle,
  Home,
  Info,
  Keyboard,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  Newspaper,
  Search,
  Shield,
  Sun,
  Swords,
  Trophy,
  User,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EXAM_CATEGORIES, LOGO_URL } from '../data/demoData';
import { LANGUAGE_OPTIONS, type LanguageCode } from '../i18n';
import {
  FooterSocialLinks,
  SESSION_POPUP_KEY,
  WelcomeNotificationPopup,
} from './SocialCommunity';
import { OfflineIndicator, PWAInstallButton } from './PWAInstall';
import { SeoHead } from './SeoHead';
import { YouTubePlayBadgeIcon } from './YouTubeMedia';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    t,
    toastMessage,
    toggleTheme,
    setLanguage,
    unreadNotificationsCount,
    firebaseUser,
    isAdmin,
    liveVisitorCount,
    totalVisitorCount,
    reportVisitorPath,
  } = useApp();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [welcomePopupOpen, setWelcomePopupOpen] = useState(false);

  const moreDropdownRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const isAdminRoute = location.pathname.startsWith('/admin');

  useEffect(() => {
    reportVisitorPath(location.pathname);
  }, [location.pathname, reportVisitorPath]);

  useEffect(() => {
    setDrawerOpen(false);
    setSearchOpen(false);
    setMoreOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!moreOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (moreDropdownRef.current && !moreDropdownRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [moreOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [drawerOpen]);

  useEffect(() => {
    if (isAdminRoute || !state.communityConfig.popupEnabled) return;
    try {
      if (sessionStorage.getItem(SESSION_POPUP_KEY) === '1') return;
    } catch {
      // Ignore storage access restrictions
    }
    const timer = window.setTimeout(() => {
      setWelcomePopupOpen(true);
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [isAdminRoute, state.communityConfig.popupEnabled]);

  const dismissWelcomePopup = () => {
    setWelcomePopupOpen(false);
    try {
      sessionStorage.setItem(SESSION_POPUP_KEY, '1');
    } catch {
      // Ignore storage access restrictions
    }
  };

  const primaryLinks = useMemo(
    () => [
      { to: '/', label: t.nav.home, icon: Home, end: true },
      { to: '/exams', label: t.nav.exams, icon: BookOpen },
      { to: '/tests?type=Mock+Test', label: t.nav.mockTests, icon: ClipboardList },
      { to: '/tests?type=Daily+Quiz', label: t.nav.quizzes, icon: HelpCircle },
      { to: '/videos', label: t.nav.videos, icon: YouTubePlayBadgeIcon },
      { to: '/materials', label: t.nav.materials, icon: FileText },
    ],
    [t]
  );

  const moreLinks = useMemo(
    () => [
      { to: '/battle', label: t.nav.battle, desc: '1v1 & Group live MCQ battle room', icon: Swords },
      { to: '/courses', label: t.nav.courses, desc: 'Structured course playlists & checklists', icon: Video },
      { to: '/flashcards', label: 'Flashcards', desc: 'Quick GK & static revision cards', icon: Layers },
      { to: '/typing', label: t.nav.typing, desc: 'SSC & Clerkship WPM speed test', icon: Keyboard },
      { to: '/affairs', label: t.nav.affairs, desc: 'Daily current affairs & capsules', icon: Newspaper },
      { to: '/jobs', label: t.nav.jobs, desc: 'Govt job alerts & official portals', icon: Briefcase },
      { to: '/planner', label: t.nav.planner, desc: 'Daily study targets & checklist', icon: CalendarDays },
      { to: '/leaderboard', label: t.nav.leaderboard, desc: 'Weekly aspirant ranking table', icon: Trophy },
      { to: '/saved', label: 'Saved Bookmarks', desc: 'Saved PDFs, questions, videos & jobs', icon: Bookmark },
      { to: '/dashboard', label: t.nav.dashboard, desc: 'Accuracy chart & test history', icon: LayoutDashboard },
      { to: '/about', label: t.nav.about, desc: 'Mission & platform information', icon: Info },
      ...(isAdmin
        ? [{ to: '/admin', label: t.nav.admin, desc: 'Manage content, tests & settings', icon: Shield }]
        : []),
    ],
    [t, isAdmin]
  );

  const sheetTools = useMemo(
    () => [
      { to: '/exams', label: t.nav.exams, icon: BookOpen },
      { to: '/tests?type=Daily+Quiz', label: t.nav.quizzes, icon: HelpCircle },
      ...moreLinks.map((m) => ({ to: m.to, label: m.label, icon: m.icon })),
    ],
    [t.nav.exams, t.nav.quizzes, moreLinks]
  );

  const isNavItemActive = (to: string, end?: boolean) => {
    const [targetPath, targetSearch] = to.split('?');
    if (end) return location.pathname === targetPath;
    if (targetPath === '/tests' && targetSearch) {
      return (
        location.pathname === '/tests' &&
        location.search.includes(targetSearch.split('=')[1] || '')
      );
    }
    return location.pathname === targetPath || location.pathname.startsWith(`${targetPath}/`);
  };

  const isMoreActive = useMemo(
    () => moreLinks.some((item) => isNavItemActive(item.to)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [location.pathname, location.search, moreLinks]
  );

  const searchResults = quickQuery.trim()
    ? [
        ...EXAM_CATEGORIES.filter(
          (e) =>
            e.name.toLowerCase().includes(quickQuery.toLowerCase()) ||
            e.description.toLowerCase().includes(quickQuery.toLowerCase())
        ).map((e) => ({ title: e.name, type: t.nav.exams, to: `/exams/${e.id}` })),
        ...state.videos
          .filter(
            (v) =>
              v.published &&
              (v.title.toLowerCase().includes(quickQuery.toLowerCase()) ||
                v.category.toLowerCase().includes(quickQuery.toLowerCase()))
          )
          .map((v) => ({ title: v.title, type: t.nav.videos, to: `/videos?v=${encodeURIComponent(v.id)}` })),
        ...state.materials
          .filter((m) => m.published !== false && m.title.toLowerCase().includes(quickQuery.toLowerCase()))
          .map((m) => ({ title: m.title, type: t.nav.materials, to: '/materials' })),
        ...state.affairs
          .filter((a) => a.published !== false && a.title.toLowerCase().includes(quickQuery.toLowerCase()))
          .map((a) => ({ title: a.title, type: t.nav.affairs, to: '/affairs' })),
      ].slice(0, 6)
    : [];

  if (isAdminRoute) {
    return (
      <div className="min-h-screen bg-[#F4F7FC] text-[#172033] dark:bg-[#0B1730] dark:text-[#F1F5F9]">
        <SeoHead />
        {children}
        <OfflineIndicator />
        {toastMessage && (
          <div
            role="status"
            className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-[#FACC15]/40 bg-[#102544] px-5 py-2.5 text-sm font-semibold text-white shadow-lg"
          >
            {toastMessage}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#F4F7FC] text-[#172033] dark:bg-[#0B1730] dark:text-[#F1F5F9]">
      <SeoHead />

      {/* Sticky Global Top Navigation Header (Compact 52px on Mobile, 64px on Desktop) */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md dark:border-[#24385C] dark:bg-[#0B1730]/95">
        <div className="mx-auto flex h-[54px] max-w-[1280px] items-center justify-between gap-2 px-3 sm:px-6 lg:h-16 lg:gap-3 lg:px-8">
          {/* Brand Logo */}
          <Link
            to="/"
            className="flex min-w-0 shrink-0 items-center gap-2 whitespace-nowrap sm:gap-2.5"
            title={t.brand.name}
          >
            <img
              src={LOGO_URL}
              alt={t.brand.logoAlt}
              className="h-8 w-8 shrink-0 rounded-xl border border-[#E2E8F0] bg-white object-cover sm:h-9 sm:w-9 dark:border-[#24385C]"
              referrerPolicy="no-referrer"
            />
            <div className="hidden sm:block">
              <div className="font-display text-base font-extrabold leading-none tracking-tight text-[#102544] dark:text-white">
                {t.brand.name}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[#64748B] dark:text-[#9FB0C8]">
                {t.brand.tagline}
              </div>
            </div>
            <span className="truncate font-display text-sm font-extrabold tracking-tight text-[#102544] sm:hidden dark:text-white">
              {t.brand.name}
            </span>
          </Link>

          {/* Desktop Primary Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {primaryLinks.map((item) => {
              const active = isNavItemActive(item.to, item.end);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`relative inline-flex h-10 items-center whitespace-nowrap rounded-xl px-3 text-sm transition-colors ${
                    active
                      ? 'bg-[#EDF2FA] font-bold text-[#102544] dark:bg-[#16294B] dark:text-[#FACC15]'
                      : 'font-medium text-[#64748B] hover:bg-[#F4F7FC] hover:text-[#102544] dark:text-[#9FB0C8] dark:hover:bg-[#122443] dark:hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 bottom-0.5 h-0.5 rounded-full bg-[#FACC15]"
                    />
                  )}
                </Link>
              );
            })}

            {/* More Dropdown */}
            <div ref={moreDropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                className={`inline-flex h-10 items-center gap-1 whitespace-nowrap rounded-xl px-3 text-sm transition-colors ${
                  moreOpen || isMoreActive
                    ? 'bg-[#EDF2FA] font-bold text-[#102544] dark:bg-[#16294B] dark:text-[#FACC15]'
                    : 'font-medium text-[#64748B] hover:bg-[#F4F7FC] hover:text-[#102544] dark:text-[#9FB0C8] dark:hover:bg-[#122443] dark:hover:text-white'
                }`}
              >
                <span>More</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${moreOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {moreOpen && (
                <div
                  role="menu"
                  className="absolute left-0 top-full z-50 mt-2 w-72 rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-xl dark:border-[#24385C] dark:bg-[#122443]"
                >
                  <div className="space-y-0.5">
                    {moreLinks.map((item) => {
                      const Icon = item.icon;
                      const active = isNavItemActive(item.to);
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          role="menuitem"
                          onClick={() => setMoreOpen(false)}
                          className={`flex items-start gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
                            active
                              ? 'bg-[#EDF2FA] text-[#102544] dark:bg-[#16294B] dark:text-[#FACC15]'
                              : 'text-[#172033] hover:bg-[#F4F7FC] dark:text-[#F1F5F9] dark:hover:bg-[#16294B]'
                          }`}
                        >
                          <Icon
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              active ? 'text-[#102544] dark:text-[#FACC15]' : 'text-[#64748B] dark:text-[#9FB0C8]'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold leading-snug">{item.label}</div>
                            <div className="text-[11px] text-[#64748B] dark:text-[#9FB0C8]">
                              {item.desc}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </nav>

          {/* Utility Controls & Profile (Streamlined 3-action layout on mobile, full utility bar on lg+) */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label={t.common.search}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#172033] transition-colors hover:bg-[#EDF2FA] lg:h-9 lg:w-9 lg:border lg:border-[#E2E8F0] lg:bg-white dark:text-[#F1F5F9] dark:hover:bg-[#16294B] dark:lg:border-[#24385C] dark:lg:bg-[#122443]"
            >
              <Search className="h-[18px] w-[18px] lg:h-4 lg:w-4" />
            </button>

            <div className="relative hidden items-center lg:flex">
              <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#64748B] dark:text-[#9FB0C8]" />
              <select
                aria-label={t.nav.languageLabel}
                value={state.language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="h-9 cursor-pointer rounded-xl border border-[#E2E8F0] bg-white pl-8 pr-2.5 text-xs font-semibold text-[#172033] dark:border-[#24385C] dark:bg-[#122443] dark:text-[#F1F5F9]"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t.nav.toggleTheme}
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#172033] transition-colors hover:bg-[#EDF2FA] lg:inline-flex dark:border-[#24385C] dark:bg-[#122443] dark:text-[#F1F5F9] dark:hover:bg-[#16294B]"
            >
              {state.theme === 'dark' ? <Sun className="h-4 w-4 text-[#FACC15]" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to="/notifications"
              aria-label={t.nav.notifications}
              className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#172033] transition-colors hover:bg-[#EDF2FA] lg:h-9 lg:w-9 lg:border lg:border-[#E2E8F0] lg:bg-white dark:text-[#F1F5F9] dark:hover:bg-[#16294B] dark:lg:border-[#24385C] dark:lg:bg-[#122443]"
            >
              <Bell className="h-[18px] w-[18px] lg:h-4 lg:w-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FACC15] px-1 font-mono-num text-[10px] font-extrabold text-[#102544] shadow-xs lg:-right-1 lg:-top-1">
                  {unreadNotificationsCount}
                </span>
              )}
            </Link>

            <div className="hidden lg:block">
              <PWAInstallButton variant="header" />
            </div>

            {/* Mobile Account Pill / Avatar */}
            <Link
              to="/account"
              aria-label={firebaseUser ? state.profile.name : t.nav.account}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#FACC15] px-3 text-xs font-bold text-[#102544] transition-transform active:scale-[0.97] hover:bg-[#EAB308] lg:h-9 lg:gap-2 lg:px-3.5 lg:text-sm"
            >
              <User className="h-4 w-4 shrink-0" />
              <span className="max-w-[74px] truncate sm:max-w-[110px]">
                {firebaseUser ? state.profile.name.split(' ')[0] : t.nav.login}
              </span>
            </Link>
          </div>
        </div>

        {/* Expandable Quick Search Overlay */}
        {searchOpen && (
          <div className="border-t border-[#E2E8F0] bg-[#EDF2FA] px-3 py-3 sm:px-4 dark:border-[#24385C] dark:bg-[#122443]">
            <div className="mx-auto max-w-2xl">
              <div className="relative flex items-center gap-2">
                <Search className="h-4 w-4 shrink-0 text-[#64748B] dark:text-[#9FB0C8]" />
                <input
                  type="search"
                  autoFocus
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && quickQuery.trim()) {
                      navigate(`/exams?q=${encodeURIComponent(quickQuery.trim())}`);
                      setSearchOpen(false);
                    }
                  }}
                  placeholder={t.nav.searchPlaceholder}
                  className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#172033] outline-hidden focus:border-[#102544] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-white dark:focus:border-[#FACC15]"
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label={t.nav.close}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#64748B] hover:bg-white dark:text-[#9FB0C8] dark:hover:bg-[#16294B]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {searchResults.length > 0 && (
                <div className="mt-2 divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white dark:divide-[#24385C] dark:border-[#24385C] dark:bg-[#0B1730]">
                  {searchResults.map((res, idx) => (
                    <Link
                      key={idx}
                      to={res.to}
                      onClick={() => setSearchOpen(false)}
                      className="flex min-h-[44px] items-center justify-between px-3.5 py-2.5 text-sm hover:bg-[#F4F7FC] dark:hover:bg-[#16294B]"
                    >
                      <span className="font-semibold text-[#172033] dark:text-[#F1F5F9]">{res.title}</span>
                      <span className="text-xs font-medium text-[#64748B] dark:text-[#9FB0C8]">{res.type}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Target Exam Slide Bar (shown across public pages) */}
      {!isAdminRoute && (
        <div className="border-b border-[#E2E8F0] bg-white dark:border-[#24385C] dark:bg-[#122443]">
          <div className="no-scrollbar mx-auto flex max-w-[1280px] items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
            <span className="shrink-0 text-xs font-bold text-[#102544] dark:text-[#FACC15]">
              Target Exam:
            </span>
            <Link
              to="/exams"
              className={`inline-flex min-h-[38px] shrink-0 items-center whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                location.pathname === '/exams'
                  ? 'bg-[#FACC15] font-bold text-[#102544]'
                  : location.pathname === '/'
                    ? 'bg-[#102544] text-white dark:bg-[#FACC15] dark:text-[#102544]'
                    : 'text-[#64748B] hover:bg-[#EDF2FA] hover:text-[#102544] dark:text-[#9FB0C8] dark:hover:bg-[#16294B] dark:hover:text-white'
              }`}
            >
              All Exams
            </Link>
            {EXAM_CATEGORIES.map((ex) => {
              const isSelectedExam = location.pathname === `/exams/${ex.id}`;
              return (
                <Link
                  key={ex.id}
                  to={`/exams/${ex.id}`}
                  className={`inline-flex min-h-[38px] shrink-0 items-center whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                    isSelectedExam
                      ? 'bg-[#FACC15] font-bold text-[#102544]'
                      : 'text-[#64748B] hover:bg-[#EDF2FA] hover:text-[#102544] dark:text-[#9FB0C8] dark:hover:bg-[#16294B] dark:hover:text-white'
                  }`}
                >
                  {ex.name}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 pb-20 lg:pb-0">{children}</main>

      {/* Authoritative Navy 4-Column Footer */}
      <footer className="border-t border-[#1B3A6B] bg-[#102544] pb-20 text-[#CBD5E1] lg:pb-0">
        <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div className="md:col-span-1">
              <div className="flex items-center gap-3">
                <img
                  src={LOGO_URL}
                  alt={t.brand.logoAlt}
                  className="h-11 w-11 rounded-xl border border-[#FACC15]/40 bg-white object-cover"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <div className="font-display text-base font-extrabold text-white">
                    {t.brand.name}
                  </div>
                  <div className="text-xs font-semibold text-[#FACC15]">
                    {t.brand.tagline}
                  </div>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#9FB0C8]">
                {t.footer.aboutText}
              </p>
              <FooterSocialLinks onOpenPopup={() => setWelcomePopupOpen(true)} />
            </div>

            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:col-span-3 md:gap-8">
              <div>
                <h4 className="mb-3 font-display text-sm font-bold text-white">
                  {t.footer.learnCol}
                </h4>
                <ul className="space-y-2.5 text-sm">
                  <li><Link to="/exams" className="hover:text-[#FACC15]">{t.nav.exams}</Link></li>
                  <li><Link to="/tests?type=Mock+Test" className="hover:text-[#FACC15]">{t.nav.mockTests}</Link></li>
                  <li><Link to="/tests?type=Daily+Quiz" className="hover:text-[#FACC15]">{t.nav.quizzes}</Link></li>
                  <li><Link to="/materials" className="hover:text-[#FACC15]">{t.nav.materials}</Link></li>
                  <li><Link to="/videos" className="hover:text-[#FACC15]">{t.nav.videos}</Link></li>
                  <li><Link to="/courses" className="hover:text-[#FACC15]">{t.nav.courses}</Link></li>
                </ul>
              </div>

              <div>
                <h4 className="mb-3 font-display text-sm font-bold text-white">
                  {t.footer.toolsCol}
                </h4>
                <ul className="space-y-2.5 text-sm">
                  <li><Link to="/battle" className="hover:text-[#FACC15]">{t.nav.battle}</Link></li>
                  <li><Link to="/flashcards" className="hover:text-[#FACC15]">Flashcards</Link></li>
                  <li><Link to="/typing" className="hover:text-[#FACC15]">{t.nav.typing}</Link></li>
                  <li><Link to="/planner" className="hover:text-[#FACC15]">{t.nav.planner}</Link></li>
                  <li><Link to="/affairs" className="hover:text-[#FACC15]">{t.nav.affairs}</Link></li>
                  <li><Link to="/jobs" className="hover:text-[#FACC15]">{t.nav.jobs}</Link></li>
                </ul>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <h4 className="mb-3 font-display text-sm font-bold text-white">
                  {t.footer.platformCol}
                </h4>
                <ul className="space-y-2.5 text-sm">
                  <li><Link to="/dashboard" className="hover:text-[#FACC15]">{t.nav.dashboard}</Link></li>
                  <li><Link to="/leaderboard" className="hover:text-[#FACC15]">{t.nav.leaderboard}</Link></li>
                  <li><Link to="/about" className="hover:text-[#FACC15]">{t.nav.about}</Link></li>
                  <li><Link to="/account" className="hover:text-[#FACC15]">{t.nav.account}</Link></li>
                  {isAdmin && (
                    <li><Link to="/admin" className="font-semibold text-[#FACC15] hover:underline">{t.nav.admin}</Link></li>
                  )}
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#1B3A6B] pt-6 text-xs text-[#9FB0C8]">
            <span>{t.footer.copyright}</span>
            <div className="flex flex-wrap items-center gap-3">
              <PWAInstallButton variant="footer" />
              <span className="font-mono-num text-[#CBD5E1]">
                {liveVisitorCount} online · {totalVisitorCount.toLocaleString()} visits
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* Native-Style Mobile Bottom Tab Bar (Thumb Zone Anchor + Safe-Area Support) */}
      <nav
        aria-label="Mobile quick tabs"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[#E2E8F0] bg-white/95 backdrop-blur-md lg:hidden dark:border-[#24385C] dark:bg-[#0B1730]/95"
      >
        <div className="grid h-14 grid-cols-6">
          {[
            { to: '/', label: t.nav.home, icon: Home, end: true },
            { to: '/courses', label: t.nav.courses, icon: Video },
            { to: '/tests?type=Mock+Test', label: 'Tests', icon: ClipboardList },
            { to: '/videos', label: t.nav.videos, icon: YouTubePlayBadgeIcon },
            { to: '/materials', label: 'Notes', icon: FileText },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = isNavItemActive(tab.to, tab.end);
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-0.5 text-[10px] tracking-tight transition-colors active:scale-[0.95] ${
                  active
                    ? 'font-bold text-[#102544] dark:text-[#FACC15]'
                    : 'font-medium text-[#64748B] hover:text-[#102544] dark:text-[#9FB0C8] dark:hover:text-white'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-6 rounded-b-full bg-[#FACC15]"
                  />
                )}
                <Icon className="h-[19px] w-[19px] shrink-0" strokeWidth={active ? 2.4 : 1.9} />
                <span className="max-w-[54px] truncate">{tab.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-expanded={drawerOpen}
            className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-0.5 text-[10px] tracking-tight transition-colors active:scale-[0.95] ${
              drawerOpen || isMoreActive
                ? 'font-bold text-[#102544] dark:text-[#FACC15]'
                : 'font-medium text-[#64748B] hover:text-[#102544] dark:text-[#9FB0C8] dark:hover:text-white'
            }`}
          >
            {(drawerOpen || isMoreActive) && (
              <span
                aria-hidden="true"
                className="absolute top-0 h-0.5 w-6 rounded-b-full bg-[#FACC15]"
              />
            )}
            <Menu className="h-[19px] w-[19px] shrink-0" strokeWidth={drawerOpen || isMoreActive ? 2.4 : 1.9} />
            <span className="max-w-[54px] truncate">{t.nav.more}</span>
          </button>
        </div>
      </nav>

      {/* Mobile Slide-Up Bottom Action Sheet */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Learn With TG Tools Menu"
        >
          <div
            className="fixed inset-0 bg-[#0B1730]/70 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="pb-safe fixed inset-x-0 bottom-0 z-10 flex max-h-[86vh] flex-col rounded-t-3xl border-t border-[#E2E8F0] bg-white shadow-2xl dark:border-[#24385C] dark:bg-[#122443]">
            {/* Sheet Drag Handle */}
            <div className="mx-auto my-2.5 h-1.5 w-10 shrink-0 rounded-full bg-[#CBD5E1] dark:bg-[#24385C]" />

            {/* Sheet Header */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 pb-3.5 dark:border-[#24385C]">
              <div className="flex items-center gap-2.5">
                <img
                  src={LOGO_URL}
                  alt={t.brand.logoAlt}
                  className="h-9 w-9 rounded-xl border border-[#E2E8F0] bg-white object-cover dark:border-[#24385C]"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <div className="font-display text-sm font-extrabold text-[#102544] dark:text-white">
                    {firebaseUser ? state.profile.name : t.brand.name}
                  </div>
                  <div className="text-[11px] font-medium text-[#64748B] dark:text-[#9FB0C8]">
                    {firebaseUser ? state.profile.exam || t.brand.tagline : t.brand.tagline}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label={t.nav.close}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#64748B] hover:bg-[#EDF2FA] dark:text-[#9FB0C8] dark:hover:bg-[#16294B]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Sheet Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4">
              {/* Quick Preferences Row (Theme & Language inside Thumb Reach) */}
              <div className="mb-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3 text-xs font-bold text-[#102544] transition-colors active:scale-[0.98] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-white"
                >
                  {state.theme === 'dark' ? (
                    <>
                      <Sun className="h-4 w-4 text-[#FACC15]" />
                      <span>Light Mode</span>
                    </>
                  ) : (
                    <>
                      <Moon className="h-4 w-4 text-[#102544]" />
                      <span>Dark Mode</span>
                    </>
                  )}
                </button>

                <div className="relative flex min-h-[44px] items-center rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3 dark:border-[#24385C] dark:bg-[#0B1730]">
                  <Globe className="mr-2 h-4 w-4 shrink-0 text-[#64748B] dark:text-[#FACC15]" />
                  <select
                    aria-label={t.nav.languageLabel}
                    value={state.language}
                    onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                    className="h-full w-full cursor-pointer bg-transparent text-xs font-bold text-[#102544] focus:outline-none dark:text-white"
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code} className="bg-white text-[#102544] dark:bg-[#122443] dark:text-white">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 2-Column Thumb-Friendly Navigation Grid */}
              <div className="mb-2 px-1 text-[11px] font-bold text-[#64748B] dark:text-[#9FB0C8]">
                Study Hub &amp; Tools
              </div>
              <nav className="grid grid-cols-2 gap-2.5" aria-label="Mobile navigation">
                {sheetTools.map((item) => {
                  const Icon = item.icon;
                  const active = isNavItemActive(item.to);
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex min-h-[50px] items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-bold transition-all active:scale-[0.98] ${
                        active
                          ? 'border-[#102544] bg-[#EDF2FA] text-[#102544] dark:border-[#FACC15] dark:bg-[#16294B] dark:text-[#FACC15]'
                          : 'border-[#E2E8F0] bg-white text-[#172033] hover:bg-[#F4F7FC] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#F1F5F9]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#102544] dark:text-[#FACC15]' : 'text-[#64748B] dark:text-[#9FB0C8]'}`} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-40" />
                    </NavLink>
                  );
                })}
              </nav>
            </div>

            {/* Pinned Sheet Footer CTA */}
            <div className="space-y-2 border-t border-[#E2E8F0] bg-[#F4F7FC]/70 p-4 dark:border-[#24385C] dark:bg-[#0B1730]/80">
              <PWAInstallButton variant="drawer" />
              <Link
                to="/account"
                onClick={() => setDrawerOpen(false)}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 text-sm font-bold text-[#102544] shadow-xs transition-transform active:scale-[0.98] hover:bg-[#EAB308]"
              >
                <User className="h-4 w-4" />
                <span>{firebaseUser ? `${t.nav.account} · ${state.profile.name}` : `${t.nav.login} / ${t.nav.account}`}</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      <WelcomeNotificationPopup open={welcomePopupOpen} onClose={dismissWelcomePopup} />
      <OfflineIndicator />

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-18 left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border border-[#FACC15]/50 bg-[#102544] px-4 py-2.5 text-center text-sm font-semibold text-white shadow-lg lg:bottom-5"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};
