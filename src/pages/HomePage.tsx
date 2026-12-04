import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  ChevronDown,
  Clock,
  Cpu,
  Download,
  Eye,
  FileText,
  Flame,
  HelpCircle,
  Keyboard,
  Layers,
  Newspaper,
  Search,
  Sparkles,
  Swords,
  Trophy,
  Video,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DemoLabel, EmptyState } from '../components/CommonUI';
import { MegaMockBanner } from '../components/MegaMockBanner';
import { EXAM_CATEGORIES, LEADERBOARD_DATA } from '../data/demoData';

export const HomePage: React.FC = () => {
  const { state, t, liveVisitorCount, totalVisitorCount } = useApp();
  const [heroSelected, setHeroSelected] = useState<number | null>(null);
  const [heroSeconds, setHeroSeconds] = useState(3599);
  const [examSearch, setExamSearch] = useState('');
  const [examFilter, setExamFilter] = useState<'All' | 'All India' | 'State & WB' | 'Computer'>('All');
  const [targetExamId, setTargetExamId] = useState<string>('all');
  const [gkSelected, setGkSelected] = useState<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setHeroSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const formatTimer = (secs: number) =>
    `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;

  const filteredExams = useMemo(
    () =>
      EXAM_CATEGORIES.filter((item) => {
        const matchesGroup = examFilter === 'All' || item.group === examFilter;
        const matchesTarget = targetExamId === 'all' || item.id === targetExamId;
        const matchesSearch =
          !examSearch.trim() ||
          item.name.toLowerCase().includes(examSearch.trim().toLowerCase()) ||
          item.description.toLowerCase().includes(examSearch.trim().toLowerCase());
        return matchesGroup && matchesTarget && matchesSearch;
      }),
    [examFilter, targetExamId, examSearch]
  );

  const prioritizedTests = useMemo(() => {
    const published = state.tests.filter((x) => x.published !== false);
    if (targetExamId === 'all') return published.slice(0, 3);
    const matched = published.filter((x) => (x.examIds || []).includes(targetExamId));
    if (matched.length >= 3) return matched.slice(0, 3);
    const matchedIds = new Set(matched.map((m) => m.id));
    return [...matched, ...published.filter((x) => !matchedIds.has(x.id))].slice(0, 3);
  }, [state.tests, targetExamId]);

  const dailyQuizTest = useMemo(
    () =>
      state.tests.find((x) => x.published !== false && x.type === 'Daily Quiz') ||
      state.tests.find((x) => x.published !== false) ||
      null,
    [state.tests]
  );

  const featuredMaterials = useMemo(
    () => state.materials.filter((m) => m.published !== false).slice(0, 3),
    [state.materials]
  );

  const publishedFlashcardsCount = useMemo(
    () => state.flashcards.filter((fc) => fc.published !== false).length,
    [state.flashcards]
  );

  const publishedCoursesCount = useMemo(
    () => state.courses.filter((c) => c.published !== false).length,
    [state.courses]
  );

  const filterChips: Array<{ id: 'All' | 'All India' | 'State & WB' | 'Computer'; label: string }> = [
    { id: 'All', label: t.home.catAll },
    { id: 'All India', label: t.home.catAllIndia },
    { id: 'State & WB', label: 'West Bengal & State' },
    { id: 'Computer', label: t.home.catComputer },
  ];

  const isSectionVisible = (key: string) => {
    const found = state.homepageSections.find((s) => s.key === key);
    return found ? found.visible : true;
  };

  const getSectionHeading = (key: string, fallback: string) => {
    const found = state.homepageSections.find((s) => s.key === key);
    if (!found) return fallback;
    return state.language === 'en' ? found.heading : fallback;
  };

  const heroBanner = state.banners.find((b) => b.id === 'b1') || state.banners[0];
  const heroTitleText =
    heroBanner &&
    (state.language === 'en' ||
      heroBanner.title !== 'Your Complete Destination for Exam Preparation')
      ? heroBanner.title
      : t.home.heroTitle;
  const heroSubtitleText =
    heroBanner &&
    (state.language === 'en' ||
      heroBanner.subtitle !==
        'Prepare smarter with free mock tests, daily quizzes, previous-year questions and study materials.')
      ? heroBanner.subtitle
      : 'Prepare smarter with free mock tests, daily quizzes, previous-year questions and study materials.';
  const heroButtonText =
    heroBanner && (state.language === 'en' || heroBanner.buttonText !== 'Start Learning')
      ? heroBanner.buttonText
      : t.home.startLearning;
  const extraVisibleBanners = state.banners.filter(
    (b) => b.visible && b.id !== heroBanner?.id
  );

  const dailyQuizQuestionCount = dailyQuizTest
    ? dailyQuizTest.questionCount ??
      dailyQuizTest.questionLimit ??
      (dailyQuizTest.questionIds?.length || 10)
    : 10;

  return (
    <div className="pb-14">
      {/* Section 1: Authoritative Navy Hero + Interactive Mock Preview */}
      {isSectionVisible('hero') && (
        <section className="border-b border-[#1B3A6B] bg-[#102544] text-white">
          <div className="mx-auto max-w-[1280px] px-4 py-7 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
              {/* Left Column: Mission, CTAs, Search, Metrics */}
              <div className="flex flex-col justify-between lg:col-span-7">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-xl border border-[#24385C] bg-[#16294B] px-3 py-1.5 text-xs font-semibold text-[#FACC15]">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {t.brand.freeBannerPrefix} · {t.brand.freeBannerText}
                    </span>
                  </div>

                  <h1 className="mt-3.5 font-display text-[1.85rem] font-extrabold leading-[1.15] tracking-tight text-white sm:mt-4 sm:text-4xl lg:text-[2.85rem] text-balance">
                    {heroTitleText}
                  </h1>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#CBD5E1] sm:mt-3.5 sm:text-lg">
                    {heroSubtitleText}
                  </p>

                  <div className="mt-5 grid grid-cols-2 gap-2.5 sm:mt-6 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
                    <Link
                      to={targetExamId !== 'all' ? `/tests?exam=${targetExamId}` : '/tests'}
                      className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#FACC15] px-4 text-xs font-bold text-[#102544] shadow-xs transition-transform active:scale-[0.98] hover:bg-[#EAB308] sm:px-6 sm:text-sm"
                    >
                      <span>{heroButtonText}</span>
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </Link>
                    <Link
                      to="/tests?type=Mock+Test"
                      className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-semibold text-white transition-transform active:scale-[0.98] hover:bg-white/20 sm:px-5 sm:text-sm"
                    >
                      {t.home.exploreMocks}
                    </Link>
                  </div>

                  {/* Hero Search Bar */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setExamFilter('All');
                      setTargetExamId('all');
                      document.getElementById('exam-categories')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="mt-5 flex max-w-xl overflow-hidden rounded-xl border border-[#24385C] bg-white shadow-sm sm:mt-6"
                    role="search"
                  >
                    <div className="flex flex-1 items-center gap-2.5 pl-3.5">
                      <Search className="h-4 w-4 shrink-0 text-[#64748B]" />
                      <input
                        type="search"
                        value={examSearch}
                        onChange={(e) => setExamSearch(e.target.value)}
                        placeholder="Search SSC, Railway, WBP, WBCS..."
                        aria-label="Search SSC, Railway, WBP, WBCS..."
                        className="h-12 min-w-0 flex-1 border-0 bg-transparent text-sm text-[#172033] placeholder:text-[#64748B] focus:outline-none sm:h-11"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex shrink-0 items-center gap-1.5 bg-[#EDF2FA] px-4 text-xs font-bold text-[#102544] transition-colors hover:bg-[#FACC15] sm:text-sm"
                    >
                      <span>{t.home.searchExamBtn}</span>
                    </button>
                  </form>
                </div>

                {/* Tabular Portal Metrics */}
                <div className="mt-8 grid grid-cols-3 gap-4 border-t border-[#1B3A6B] pt-5">
                  <div>
                    <div className="font-mono-num text-xl font-extrabold text-[#FACC15] sm:text-2xl">
                      {liveVisitorCount}
                    </div>
                    <div className="text-xs text-[#9FB0C8]">Live Learners</div>
                  </div>
                  <div>
                    <div className="font-mono-num text-xl font-extrabold text-white sm:text-2xl">
                      {totalVisitorCount.toLocaleString()}
                    </div>
                    <div className="text-xs text-[#9FB0C8]">Total Visitors</div>
                  </div>
                  <div>
                    <div className="font-mono-num text-xl font-extrabold text-[#FACC15] sm:text-2xl">
                      100%
                    </div>
                    <div className="text-xs text-[#9FB0C8]">Free Access</div>
                  </div>
                </div>
              </div>

              {/* Right Column: Interactive Mock Test Preview Card */}
              <div className="flex flex-col lg:col-span-5">
                <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#24385C] bg-white text-[#172033] shadow-xl dark:bg-[#122443] dark:text-[#F1F5F9]">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#EDF2FA] px-4 py-3 text-xs sm:text-sm dark:border-[#24385C] dark:bg-[#0B1730]">
                    <span className="font-bold text-[#102544] dark:text-white">
                      {t.home.samplePaperLabel}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#102544] px-2.5 py-1 font-mono-num text-xs font-bold text-[#FACC15]">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{formatTimer(heroSeconds)}</span>
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <DemoLabel text={t.home.demoQuestionTag} />
                      <h2 className="mt-2 font-display text-lg font-bold leading-snug text-[#172033] dark:text-white">
                        {t.home.heroQuestion}
                      </h2>

                      <div className="mt-4 space-y-2">
                        {t.home.heroOptions.map((opt, idx) => {
                          const isSel = heroSelected === idx;
                          const isCorrect = idx === 0;
                          let style =
                            'border-[#E2E8F0] bg-white text-[#172033] hover:border-[#102544] hover:bg-[#F4F7FC] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#F1F5F9] dark:hover:border-[#FACC15]';
                          if (heroSelected !== null) {
                            if (isCorrect) {
                              style =
                                'border-[#16A36A] bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200';
                            } else if (isSel) {
                              style =
                                'border-[#E5484D] bg-red-50 text-red-950 dark:bg-red-950/40 dark:text-red-200';
                            }
                          }

                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setHeroSelected(idx)}
                              className={`flex min-h-[48px] w-full items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition-all active:scale-[0.99] ${style}`}
                            >
                              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[#EDF2FA] font-mono-num text-xs font-bold text-[#102544] dark:bg-[#16294B] dark:text-[#FACC15]">
                                {'ABCD'[idx]}
                              </span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>

                      {heroSelected !== null && (
                        <p
                          className={`mt-3 text-xs font-semibold ${
                            heroSelected === 0 ? 'text-[#16A36A]' : 'text-[#E5484D]'
                          }`}
                        >
                          {heroSelected === 0 ? t.home.heroCorrectNote : t.home.heroWrongNote}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 border-t border-[#E2E8F0] pt-4 dark:border-[#24385C]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5" aria-hidden="true">
                          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                            <span
                              key={n}
                              className={`grid h-7 w-7 place-items-center rounded-lg font-mono-num text-xs font-bold ${
                                n === 1
                                  ? heroSelected !== null
                                    ? 'bg-[#16A36A] text-white'
                                    : 'bg-[#FACC15] text-[#102544]'
                                  : 'bg-[#EDF2FA] text-[#64748B] dark:bg-[#16294B] dark:text-[#9FB0C8]'
                              }`}
                            >
                              {n}
                            </span>
                          ))}
                        </div>
                        <Link
                          to="/tests"
                          className="text-xs font-bold text-[#102544] hover:underline dark:text-[#FACC15]"
                        >
                          Open Full Engine →
                        </Link>
                      </div>
                      <p className="mt-2 text-xs text-[#64748B] dark:text-[#9FB0C8]">
                        {t.home.heroPaletteNote}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Additional Admin Promotional Banners */}
      {extraVisibleBanners.length > 0 && (
        <section className="mx-auto max-w-[1280px] px-4 pt-6 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-3">
            {extraVisibleBanners.map((b) => (
              <div
                key={b.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:flex-row sm:items-center dark:border-[#24385C] dark:bg-[#122443]"
              >
                <div
                  className={`flex-1 ${
                    b.align === 'center'
                      ? 'text-center'
                      : b.align === 'right'
                        ? 'text-right'
                        : 'text-left'
                  }`}
                >
                  <h2 className="font-display text-lg font-extrabold text-[#102544] dark:text-white">
                    {b.title}
                  </h2>
                  {b.subtitle && (
                    <p className="mt-0.5 text-sm text-[#64748B] dark:text-[#9FB0C8]">
                      {b.subtitle}
                    </p>
                  )}
                </div>
                {b.buttonText && (
                  <Link
                    to="/tests?type=Daily+Quiz"
                    className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-[#FACC15] px-4 text-xs font-bold text-[#102544] transition-colors hover:bg-[#EAB308] sm:text-sm"
                  >
                    {b.buttonText}
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Scheduled / Live Mega Mock Banner */}
      <MegaMockBanner />

      {/* Section 2: Daily GK Quiz Challenge Highlight */}
      <section className="mx-auto max-w-[1280px] px-4 pt-8 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-5 rounded-2xl border border-[#FACC15]/50 bg-[#EDF2FA] p-6 sm:flex-row sm:items-center dark:border-[#FACC15]/30 dark:bg-[#122443]">
          <div className="flex items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#FACC15] text-[#102544] shadow-xs">
              <Flame className="h-6 w-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#102544] dark:text-[#FACC15]">
                <span>Daily GK Quiz Challenge</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {dailyQuizQuestionCount} Questions · {dailyQuizTest?.minutes || 10} Min
                </span>
                {state.testHistory.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#16A36A]">
                      {state.testHistory.length} Completed
                    </span>
                  </>
                )}
              </div>
              <h2 className="mt-1 font-display text-xl font-extrabold text-[#102544] sm:text-2xl dark:text-white">
                {dailyQuizTest ? dailyQuizTest.name : 'Daily Current Affairs & Static GK Sprint'}
              </h2>
              <p className="mt-1 text-sm text-[#64748B] dark:text-[#9FB0C8]">
                Build daily accuracy across Indian Polity, History, West Bengal GK, Geography &amp; Computer basics.
              </p>
            </div>
          </div>

          <Link
            to={dailyQuizTest ? `/tests?start=${dailyQuizTest.id}` : '/tests?type=Daily+Quiz'}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#102544] px-6 text-sm font-bold text-white transition-colors hover:bg-[#1B3A6B] dark:bg-[#FACC15] dark:text-[#102544] dark:hover:bg-[#EAB308]"
          >
            <HelpCircle className="h-4 w-4 text-[#FACC15] dark:text-[#102544]" />
            <span>Take the Quiz</span>
          </Link>
        </div>
      </section>

      {/* Section 3: Explore Exam Categories */}
      {isSectionVisible('exams') && (
        <section id="exam-categories" className="mx-auto max-w-[1280px] px-4 pt-12 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#24385C]">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#102544] sm:text-3xl dark:text-white">
                {getSectionHeading('exams', t.home.exploreExamsTitle)}
              </h2>
              <p className="mt-1 text-sm text-[#64748B] dark:text-[#9FB0C8]">
                {t.home.exploreExamsSub}
              </p>
            </div>

            <Link
              to="/exams"
              className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-bold text-[#102544] hover:underline dark:text-[#FACC15]"
            >
              <span>{t.common.viewAll}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="no-scrollbar flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white p-1 sm:inline-flex sm:flex-wrap dark:border-[#24385C] dark:bg-[#122443]">
              {filterChips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setExamFilter(chip.id)}
                  className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors sm:min-h-[36px] sm:text-sm ${
                    examFilter === chip.id
                      ? 'bg-[#102544] text-white shadow-xs dark:bg-[#FACC15] dark:text-[#102544]'
                      : 'text-[#64748B] hover:bg-[#EDF2FA] hover:text-[#102544] dark:text-[#9FB0C8] dark:hover:bg-[#16294B] dark:hover:text-white'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {targetExamId !== 'all' && (
              <button
                type="button"
                onClick={() => setTargetExamId('all')}
                className="text-xs font-bold text-[#102544] hover:underline dark:text-[#FACC15]"
              >
                Clear exam focus
              </button>
            )}
          </div>

          <div className="mt-5">
            {filteredExams.length === 0 ? (
              <EmptyState
                onReset={() => {
                  setExamFilter('All');
                  setExamSearch('');
                  setTargetExamId('all');
                }}
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredExams.map((exam) => (
                  <div
                    key={exam.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-[#102544]/40 hover:shadow-md dark:border-[#24385C] dark:bg-[#122443] dark:hover:border-[#FACC15]/50"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                        {exam.group === 'State & WB' ? 'West Bengal & State' : exam.group}
                      </div>
                      <h3 className="mt-1 font-display text-lg font-bold text-[#102544] dark:text-white">
                        {exam.name}
                      </h3>
                      <p className="mt-1.5 text-sm text-[#64748B] dark:text-[#9FB0C8]">
                        {exam.description}
                      </p>
                    </div>

                    <div className="mt-5">
                      <div className="mb-3 flex flex-wrap gap-x-2.5 gap-y-1 font-mono-num text-xs text-[#64748B] dark:text-[#9FB0C8]">
                        <span>
                          <strong className="text-[#172033] dark:text-white">{exam.quizzesCount}</strong>{' '}
                          {t.common.questionsCount}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          <strong className="text-[#172033] dark:text-white">{exam.mocksCount}</strong>{' '}
                          {t.nav.mockTests}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          <strong className="text-[#172033] dark:text-white">{exam.pdfsCount}</strong> PDFs
                        </span>
                      </div>
                      <Link
                        to={`/exams/${exam.id}`}
                        className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-4 text-xs font-bold text-[#102544] transition-colors hover:border-[#102544] hover:bg-[#102544] hover:text-white dark:border-[#24385C] dark:bg-[#16294B] dark:text-white dark:hover:border-[#FACC15] dark:hover:bg-[#FACC15] dark:hover:text-[#102544]"
                      >
                        {t.common.explore}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <p className="mt-3 text-xs text-[#64748B] dark:text-[#9FB0C8]">{t.home.demoCountsNote}</p>
        </section>
      )}

      {/* Section 4: Popular Mock Tests */}
      {isSectionVisible('mocks') && (
        <section className="mx-auto max-w-[1280px] px-4 pt-12 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#24385C]">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#102544] sm:text-3xl dark:text-white">
                {getSectionHeading('mocks', t.home.popularMocksTitle)}
              </h2>
              <p className="mt-1 text-sm text-[#64748B] dark:text-[#9FB0C8]">
                {t.home.popularMocksSub}
              </p>
            </div>
            <Link
              to="/tests"
              className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-bold text-[#102544] hover:underline dark:text-[#FACC15]"
            >
              <span>{t.common.viewAll}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {prioritizedTests.map((test) => {
              const count =
                test.questionCount ??
                test.questionLimit ??
                (test.questionIds && test.questionIds.length > 0
                  ? state.questions.filter(
                      (q) => q.published && test.questionIds?.includes(q.id)
                    ).length
                  : test.type === 'Daily Quiz'
                    ? 10
                    : test.type === 'Mock Test'
                      ? 50
                      : state.questions.filter(
                          (q) => q.published && test.subjectKeys.includes(q.subjectKey)
                        ).length);

              return (
                <div
                  key={test.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]"
                >
                  <div>
                    <div className="text-xs font-bold text-[#102544] dark:text-[#FACC15]">
                      {test.type} · {test.negativeMarking > 0 ? `-${test.negativeMarking} Neg.` : 'No Neg. Mark'}
                    </div>
                    <h3 className="mt-1.5 font-display text-lg font-bold text-[#172033] dark:text-white">
                      {test.name}
                    </h3>
                    <div className="mt-2 flex items-center gap-2.5 font-mono-num text-xs text-[#64748B] dark:text-[#9FB0C8]">
                      <span>
                        <strong className="text-[#172033] dark:text-white">{count}</strong>{' '}
                        {t.common.questionsCount}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="text-[#172033] dark:text-white">{test.minutes}</strong>{' '}
                        {t.common.minutes}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5">
                    <Link
                      to={`/tests?start=${test.id}`}
                      className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#FACC15] px-4 text-xs font-bold text-[#102544] transition-colors hover:bg-[#EAB308] sm:text-sm"
                    >
                      {t.home.startTest}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Section 5: Daily GK Question & Leaderboard Preview */}
      {isSectionVisible('quiz') && (
        <section className="mx-auto max-w-[1280px] px-4 pt-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
            {/* Daily GK Question */}
            <div className="flex flex-col">
              <div className="border-b border-[#E2E8F0] pb-3 dark:border-[#24385C]">
                <h2 className="font-display text-2xl font-extrabold text-[#102544] dark:text-white">
                  {getSectionHeading('quiz', t.home.dailyGkTitle)}
                </h2>
                <p className="mt-1 text-sm text-[#64748B] dark:text-[#9FB0C8]">
                  {t.home.dailyGkSub}
                </p>
              </div>

              <div className="mt-4 flex-1 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
                <DemoLabel />
                <h3 className="mt-2 font-display text-lg font-bold text-[#172033] dark:text-white">
                  {t.home.dailyGkQuestion}
                </h3>
                <div className="mt-4 space-y-2">
                  {t.home.dailyGkOptions.map((opt, idx) => {
                    const isCorrect = idx === 1;
                    const isSel = gkSelected === idx;
                    let cls =
                      'border-[#E2E8F0] bg-white text-[#172033] hover:border-[#102544] hover:bg-[#F4F7FC] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#F1F5F9] dark:hover:border-[#FACC15]';
                    if (gkSelected !== null) {
                      if (isCorrect)
                        cls =
                          'border-[#16A36A] bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200';
                      else if (isSel)
                        cls =
                          'border-[#E5484D] bg-red-50 text-red-950 dark:bg-red-950/40 dark:text-red-200';
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          if (gkSelected === null) setGkSelected(idx);
                        }}
                        className={`block w-full rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition-colors ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {gkSelected !== null && (
                  <p
                    className={`mt-3 text-xs font-semibold ${
                      gkSelected === 1 ? 'text-[#16A36A]' : 'text-[#E5484D]'
                    }`}
                  >
                    {gkSelected === 1 ? t.home.dailyGkCorrect : t.home.dailyGkWrong}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3.5 dark:border-[#24385C]">
                  <span className="text-xs font-medium text-[#64748B] dark:text-[#9FB0C8]">
                    Want to challenge friends live?
                  </span>
                  <Link
                    to="/battle"
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#102544] px-3.5 text-xs font-bold text-[#FACC15] transition-colors hover:bg-[#1B3A6B]"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    <span>1v1 Quiz Battle</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Leaderboard Preview */}
            <div className="flex flex-col">
              <div className="flex items-end justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#24385C]">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-[#102544] dark:text-white">
                    {t.home.leaderboardTitle}
                  </h2>
                  <p className="mt-1 text-sm text-[#64748B] dark:text-[#9FB0C8]">
                    {t.home.leaderboardSub}
                  </p>
                </div>
                <Link
                  to="/leaderboard"
                  className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-bold text-[#102544] hover:underline dark:text-[#FACC15]"
                >
                  <span>View Full Leaderboard</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-4 flex-1 divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] bg-white px-5 shadow-xs dark:divide-[#24385C] dark:border-[#24385C] dark:bg-[#122443]">
                {LEADERBOARD_DATA.Weekly.slice(0, 4).map((entry, idx) => (
                  <div key={entry.name} className="flex items-center justify-between py-3.5">
                    <div className="flex items-center gap-3">
                      <span
                        className={`grid h-8 w-8 place-items-center rounded-xl font-mono-num text-sm font-extrabold ${
                          idx === 0
                            ? 'bg-[#FACC15] text-[#102544]'
                            : idx === 1
                              ? 'bg-[#102544] text-white'
                              : 'bg-[#EDF2FA] text-[#102544] dark:bg-[#16294B] dark:text-[#F1F5F9]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-bold text-[#172033] dark:text-white">
                          <span>{entry.name}</span>
                          {idx === 0 && <Trophy className="h-3.5 w-3.5 text-[#EAB308]" />}
                          {idx === 1 && <Award className="h-3.5 w-3.5 text-[#102544] dark:text-[#FACC15]" />}
                        </div>
                        <div className="text-xs text-[#64748B] dark:text-[#9FB0C8]">
                          {t.home.weeklyPoints}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-num text-sm font-bold text-[#102544] dark:text-[#FACC15]">
                      {entry.points.toLocaleString('en-IN')} pts
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-[#64748B] dark:text-[#9FB0C8]">
                {t.home.sampleDataOnly}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Section 6: Study Materials & Learning Hub */}
      <section className="mx-auto max-w-[1280px] px-4 pt-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#24385C]">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-[#102544] sm:text-3xl dark:text-white">
              Study Materials &amp; Learning Hub
            </h2>
            <p className="mt-1 text-sm text-[#64748B] dark:text-[#9FB0C8]">
              Download revision PDFs and practice across Computer Knowledge, Flashcards, Typing &amp; Current Affairs.
            </p>
          </div>
          <Link
            to="/materials"
            className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-bold text-[#102544] hover:underline dark:text-[#FACC15]"
          >
            <span>All Study Notes</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Real Published Study Materials Preview */}
        {featuredMaterials.length > 0 && (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {featuredMaterials.map((mat) => (
              <div
                key={mat.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]"
              >
                <div>
                  <div className="text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                    {mat.subject} · {mat.pages ? `${mat.pages} Pages` : 'PDF'}
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold text-[#102544] dark:text-white">
                    {mat.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-[#64748B] dark:text-[#9FB0C8]">
                    {mat.summary}
                  </p>
                  <div className="mt-2.5 flex items-center gap-3 text-[11px] font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3.5 w-3.5 text-[#102544] dark:text-[#FACC15]" />
                      <span className="font-mono-num text-[#102544] dark:text-white">
                        {(mat.viewCount || 0).toLocaleString()}
                      </span>
                      <span>views</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Download className="h-3.5 w-3.5 text-[#16A36A]" />
                      <span className="font-mono-num text-[#102544] dark:text-white">
                        {(mat.downloadCount || 0).toLocaleString()}
                      </span>
                      <span>downloads</span>
                    </span>
                  </div>
                </div>
                <Link
                  to="/materials"
                  className="mt-4 inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#EDF2FA] px-3.5 text-xs font-bold text-[#102544] transition-colors hover:bg-[#102544] hover:text-white dark:bg-[#16294B] dark:text-white dark:hover:bg-[#FACC15] dark:hover:text-[#102544]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Open Notes</span>
                </Link>
              </div>
            ))}
          </div>
        )}

        {/* 6 Learning Hub Cards */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              to: '/flashcards',
              title: 'Quick Revision Flashcards',
              desc: `${publishedFlashcardsCount} one-liner cards for Polity, History, WB GK & Computer shortcuts.`,
              icon: Layers,
            },
            {
              to: '/exams/computer',
              title: 'Computer Knowledge',
              desc: 'MS Office, Shortcuts, Networking, DBMS & Cyber Security questions.',
              icon: Cpu,
            },
            {
              to: '/tests?type=Sectional+Test',
              title: 'General Knowledge Hub',
              desc: 'Subject-wise MCQs on Indian Polity, History, Geography & Science.',
              icon: BookOpen,
            },
            {
              to: '/typing',
              title: 'Typing Practice',
              desc: 'Timed WPM & accuracy test tailored for SSC CHSL, CGL & WB Clerkship.',
              icon: Keyboard,
            },
            {
              to: '/affairs',
              title: 'Current Affairs',
              desc: 'Daily news capsules and monthly exam-focused summaries.',
              icon: Newspaper,
            },
            {
              to: '/courses',
              title: 'Free Video Courses',
              desc: `${publishedCoursesCount} curated playlists for Maths, Reasoning, English & GK.`,
              icon: Video,
            },
          ].map((hub) => {
            const Icon = hub.icon;
            return (
              <Link
                key={hub.title}
                to={hub.to}
                className="group flex items-start gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white p-5 transition-all hover:border-[#102544]/40 hover:shadow-md dark:border-[#24385C] dark:bg-[#122443] dark:hover:border-[#FACC15]/50"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#EDF2FA] text-[#102544] transition-colors group-hover:bg-[#FACC15] dark:bg-[#16294B] dark:text-[#FACC15] dark:group-hover:text-[#102544]">
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-base font-bold text-[#102544] dark:text-white">
                    {hub.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#64748B] dark:text-[#9FB0C8]">
                    {hub.desc}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Section 7: Job Updates, Why Learn With TG & FAQ */}
      {(isSectionVisible('jobs') || isSectionVisible('why') || isSectionVisible('faq')) && (
        <section className="mx-auto max-w-[1280px] px-4 pt-12 sm:px-6 lg:px-8">
          {isSectionVisible('jobs') && (
            <div>
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8F0] pb-3 dark:border-[#24385C]">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-[#102544] dark:text-white">
                    {getSectionHeading('jobs', t.home.jobsTitle)}
                  </h2>
                  <p className="mt-1 text-sm text-[#64748B] dark:text-[#9FB0C8]">{t.home.jobsSub}</p>
                </div>
                <Link
                  to="/jobs"
                  className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-bold text-[#102544] hover:underline dark:text-[#FACC15]"
                >
                  <span>{t.common.viewAll}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-4 divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] bg-white px-5 shadow-xs dark:divide-[#24385C] dark:border-[#24385C] dark:bg-[#122443]">
                {state.jobs
                  .filter((j) => j.published !== false)
                  .slice(0, 3)
                  .map((job) => (
                    <div
                      key={job.id}
                      className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#EDF2FA] text-[#102544] dark:bg-[#16294B] dark:text-[#FACC15]">
                          <Briefcase className="h-4 w-4" />
                        </span>
                        <div>
                          <div className="font-bold text-[#172033] dark:text-white">{job.title}</div>
                          <div className="mt-0.5 text-xs text-[#64748B] dark:text-[#9FB0C8]">
                            {job.organization} · {t.updates.deadline}: {job.deadline}
                          </div>
                        </div>
                      </div>
                      <Link
                        to="/jobs"
                        className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-4 text-xs font-bold text-[#102544] transition-colors hover:bg-[#102544] hover:text-white dark:border-[#24385C] dark:bg-[#16294B] dark:text-white dark:hover:bg-[#FACC15] dark:hover:text-[#102544]"
                      >
                        {t.common.details}
                      </Link>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {isSectionVisible('why') && (
            <div className="mt-12">
              <h2 className="border-b border-[#E2E8F0] pb-3 font-display text-2xl font-extrabold text-[#102544] dark:border-[#24385C] dark:text-white">
                {getSectionHeading('why', t.home.whyTitle)}
              </h2>
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {t.home.whyItems.map((item) => (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]"
                  >
                    <h3 className="font-display text-base font-bold text-[#102544] dark:text-white">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-[#9FB0C8]">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isSectionVisible('faq') && (
            <div className="mt-12 max-w-3xl">
              <h2 className="font-display text-2xl font-extrabold text-[#102544] dark:text-white">
                {getSectionHeading('faq', t.home.faqTitle)}
              </h2>
              <div className="mt-4 divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] bg-white shadow-xs dark:divide-[#24385C] dark:border-[#24385C] dark:bg-[#122443]">
                {t.home.faqs.map((faq) => (
                  <details key={faq.q} className="group p-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold text-[#172033] dark:text-white">
                      <span>{faq.q}</span>
                      <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B] transition-transform group-open:rotate-180 dark:text-[#9FB0C8]" />
                    </summary>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#64748B] dark:text-[#9FB0C8]">
                      {faq.a}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
