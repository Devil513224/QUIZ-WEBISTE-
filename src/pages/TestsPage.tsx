import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Flag,
  LayoutGrid,
  Lock,
  Maximize2,
  Minimize2,
  Search,
  Swords,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { DemoLabel, EmptyState } from '../components/CommonUI';
import {
  formatCountdownParts,
  formatScheduledDateLabel,
  getScheduledTargetMs,
  isTestLockedBySchedule,
} from '../components/MegaMockBanner';
import {
  EXAM_CATEGORIES,
  LOGO_URL,
  type QuestionItem,
  type QuestionLanguage,
  type TestDefinition,
} from '../data/demoData';
import { exportQuizToPdf } from '../utils/quizPdfExport';

type ViewMode = 'list' | 'instructions' | 'exam' | 'result' | 'review';

const SUBJECT_NAMES: Record<'gk' | 'cs', string> = {
  gk: 'General Knowledge',
  cs: 'Computer Knowledge',
};

const shuffleQuestions = (items: QuestionItem[]): QuestionItem[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

export const TestsPage: React.FC = () => {
  const { state, t, showToast, addTestAttempt } = useApp();
  const [searchParams] = useSearchParams();

  const typeParam = searchParams.get('type') || 'All';
  const examParam = searchParams.get('exam') || 'All';
  const startParam = searchParams.get('start');

  const [typeFilter, setTypeFilter] = useState<string>(typeParam);
  const [examFilter, setExamFilter] = useState<string>(examParam);
  const [subjectFilter, setSubjectFilter] = useState<'All' | 'gk' | 'cs'>('All');
  const [langFilter, setLangFilter] = useState<'All' | QuestionLanguage>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [pdfBusyId, setPdfBusyId] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>('list');
  const [activeTest, setActiveTest] = useState<TestDefinition | null>(null);
  const [examQuestions, setExamQuestions] = useState<QuestionItem[]>([]);

  // Custom Practice Test state
  const [customGk, setCustomGk] = useState(true);
  const [customCs, setCustomCs] = useState(true);
  const [customCount, setCustomCount] = useState(5);
  const [customMins, setCustomMins] = useState(5);
  const [customErr, setCustomErr] = useState('');

  // Active Exam state
  const [curIdx, setCurIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [marked, setMarked] = useState<Record<number, boolean>>({});
  const [visited, setVisited] = useState<Record<number, boolean>>({ 0: true });
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timeUsed, setTimeUsed] = useState(0);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showPostSubmitModal, setShowPostSubmitModal] = useState(false);
  const [paletteDrawerOpen, setPaletteDrawerOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'All' | 'Correct' | 'Incorrect' | 'Unanswered'>('All');

  useEffect(() => {
    setTypeFilter(typeParam);
  }, [typeParam]);

  useEffect(() => {
    setExamFilter(examParam);
  }, [examParam]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      showToast('Fullscreen is unavailable in this browser view.');
    }
  };

  const availableTests = useMemo(
    () => state.tests.filter((x) => x.published !== false),
    [state.tests]
  );

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const hasFutureScheduledTest = useMemo(
    () => availableTests.some((tst) => isTestLockedBySchedule(tst, nowMs)),
    [availableTests, nowMs]
  );

  useEffect(() => {
    if (!hasFutureScheduledTest) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasFutureScheduledTest]);

  useEffect(() => {
    if (startParam) {
      const found = availableTests.find((x) => x.id === startParam);
      if (found) {
        setActiveTest(found);
        setView('instructions');
      }
    }
  }, [startParam, availableTests]);

  const publishedQuestions = useMemo(
    () => state.questions.filter((q) => q.published),
    [state.questions]
  );

  const getStoredQuestionCount = (test: TestDefinition) =>
    test.questionCount ??
    test.questionLimit ??
    (test.questionIds && test.questionIds.length > 0
      ? test.questionIds.length
      : test.type === 'Daily Quiz'
      ? 10
      : test.type === 'Mock Test'
      ? 50
      : 20);

  const getQuestionsForTest = (
    test: TestDefinition,
    overrideLang?: 'All' | QuestionLanguage
  ) => {
    const activeLang = overrideLang ?? langFilter;
    let list =
      test.questionIds && test.questionIds.length > 0
        ? publishedQuestions.filter((q) => test.questionIds?.includes(q.id))
        : publishedQuestions.filter((q) => test.subjectKeys.includes(q.subjectKey));
    if (activeLang !== 'All') {
      list = list.filter((q) => (q.language || 'English') === activeLang);
    }
    if (test.shuffle || test.type === 'Daily Quiz') {
      list = shuffleQuestions(list);
    }
    const limit = test.questionLimit ?? test.questionCount;
    if (limit && limit > 0) {
      list = list.slice(0, limit);
    }
    return list;
  };

  const formatTime = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  const handleDownloadTestPdf = async (
    test: TestDefinition,
    qsOverride?: QuestionItem[],
    includeAnswers = true
  ) => {
    const qs = qsOverride && qsOverride.length > 0 ? qsOverride : getQuestionsForTest(test);
    if (!qs.length) {
      showToast('No published questions found for this test.');
      return;
    }
    setPdfBusyId(test.id);
    try {
      await exportQuizToPdf({
        testName: test.name,
        testType: test.type,
        minutes: test.minutes,
        questions: qs,
        branding: state.pdfBranding,
        includeAnswers,
      });
      showToast(
        includeAnswers
          ? 'Quiz Q&A PDF downloaded!'
          : 'Practice Question Paper PDF downloaded!'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'PDF download failed.');
    } finally {
      setPdfBusyId(null);
    }
  };

  const beginExam = (test: TestDefinition) => {
    if (isTestLockedBySchedule(test, Date.now())) {
      const label = formatScheduledDateLabel(test.scheduledAt);
      showToast(`This Mega Mock unlocks at ${label}.`);
      return;
    }
    const qs = getQuestionsForTest(test);
    if (!qs.length) {
      showToast('No published questions match the selected test or language.');
      return;
    }
    setActiveTest(test);
    setExamQuestions(qs);
    setCurIdx(0);
    setAnswers({});
    setMarked({});
    setVisited({ 0: true });
    setSecondsLeft(test.minutes * 60);
    setTimeUsed(0);
    setShowSubmitModal(false);
    setShowPostSubmitModal(false);
    setPaletteDrawerOpen(false);
    setView('exam');
  };

  const finalizeSubmit = () => {
    if (!activeTest) return;
    setShowSubmitModal(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    const used = Math.max(activeTest.minutes * 60 - Math.max(secondsLeft, 0), 1);
    setTimeUsed(used);

    let correct = 0;
    let incorrect = 0;
    examQuestions.forEach((q, idx) => {
      const chosen = answers[idx];
      if (chosen === undefined) return;
      if (chosen === q.correctIndex) correct += 1;
      else incorrect += 1;
    });

    const unanswered = examQuestions.length - correct - incorrect;
    const score = Number((correct - incorrect * activeTest.negativeMarking).toFixed(2));
    const accuracy = correct + incorrect > 0 ? Math.round((correct / (correct + incorrect)) * 100) : 0;

    addTestAttempt({
      id: `${activeTest.id}-${Date.now()}`,
      testId: activeTest.id,
      testName: activeTest.name,
      score,
      total: examQuestions.length,
      correct,
      incorrect,
      unanswered,
      accuracy,
      timeUsedSec: used,
      date: new Date().toISOString(),
    });

    setShowPostSubmitModal(true);
    setView('result');
  };

  useEffect(() => {
    if (view !== 'exam') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [view]);

  useEffect(() => {
    if (view === 'exam' && secondsLeft === 0) {
      finalizeSubmit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, view]);

  const filterTypes: Array<{ key: string; label: string }> = [
    { key: 'All', label: t.tests.filters[0] },
    { key: 'Daily Quiz', label: t.tests.filters[1] },
    { key: 'Mock Test', label: t.tests.filters[2] },
    { key: 'Sectional Test', label: t.tests.filters[3] },
    { key: 'Previous-Year Paper', label: t.tests.filters[4] },
  ];

  if (view === 'instructions' && activeTest) {
    const availCount = getQuestionsForTest(activeTest).length;
    const qCount = activeTest.id === 'custom' ? availCount : getStoredQuestionCount(activeTest);
    const activeTargetMs = getScheduledTargetMs(activeTest.scheduledAt);
    const activeLocked = activeTargetMs !== null && nowMs < activeTargetMs;
    const activeParts = activeTargetMs !== null ? formatCountdownParts(activeTargetMs, nowMs) : null;
    const activeScheduleLabel = formatScheduledDateLabel(activeTest.scheduledAt);

    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm dark:border-[#24385C] dark:bg-[#122443]">
          <div className="border-b border-[#1B3A6B] bg-[#102544] px-6 py-5 text-white">
            <div className="text-xs font-bold text-[#FACC15]">
              {activeTest.type} · {t.common.demo}
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              {activeTest.name}
            </h1>
            {activeTest.note && (
              <p className="mt-1.5 text-sm text-[#CBD5E1]">{activeTest.note}</p>
            )}
          </div>

          <div className="p-6 sm:p-8">
            {activeLocked && activeParts && (
              <div className="mb-5 rounded-xl border border-[#FACC15]/50 bg-[#FEF9C3]/60 p-4 dark:border-[#FACC15]/30 dark:bg-[#16294B]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#102544] dark:text-[#FACC15]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-4 w-4" />
                    <span>Scheduled Mega Mock — Opens at {activeScheduleLabel}</span>
                  </span>
                  <span className="font-mono-num">
                    Starts in {activeParts.days}d {String(activeParts.hours).padStart(2, '0')}h{' '}
                    {String(activeParts.minutes).padStart(2, '0')}m{' '}
                    {String(activeParts.seconds).padStart(2, '0')}s
                  </span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] p-4 text-center dark:border-[#24385C] dark:bg-[#0B1730]">
              <div>
                <div className="font-mono-num text-xl font-extrabold text-[#102544] dark:text-white">
                  {qCount}
                </div>
                <div className="text-xs text-[#64748B] dark:text-[#9FB0C8]">
                  {t.common.questionsCount}
                </div>
              </div>
              <div>
                <div className="font-mono-num text-xl font-extrabold text-[#102544] dark:text-[#FACC15]">
                  {activeTest.minutes}
                </div>
                <div className="text-xs text-[#64748B] dark:text-[#9FB0C8]">
                  {t.common.minutes}
                </div>
              </div>
              <div>
                <div className="font-mono-num text-xl font-extrabold text-[#102544] dark:text-white">
                  {activeTest.negativeMarking > 0 ? `−${activeTest.negativeMarking}` : '0'}
                </div>
                <div className="text-xs text-[#64748B] dark:text-[#9FB0C8]">
                  Neg. Marking
                </div>
              </div>
            </div>

            <h2 className="mt-6 font-display text-lg font-bold text-[#102544] dark:text-white">
              {t.tests.instructionsTitle}
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[#172033] dark:text-[#CBD5E1]">
              {t.tests.rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
              <li>
                {activeTest.negativeMarking > 0
                  ? t.tests.ruleNeg.replace('{neg}', String(activeTest.negativeMarking))
                  : t.tests.ruleNoNeg}
              </li>
            </ul>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setView('list')}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-5 text-sm font-bold text-[#102544] hover:bg-[#E2E8F0] dark:border-[#24385C] dark:bg-[#16294B] dark:text-white dark:hover:bg-[#1E355E]"
              >
                {t.common.back}
              </button>
              <button
                type="button"
                disabled={pdfBusyId === activeTest.id || availCount === 0 || activeLocked}
                onClick={() => void handleDownloadTestPdf(activeTest)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#172033] hover:bg-[#F4F7FC] disabled:opacity-50 dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#F1F5F9] dark:hover:bg-[#16294B]"
              >
                <Download className="h-4 w-4" />
                <span>{pdfBusyId === activeTest.id ? 'Generating PDF…' : 'Download Q&A PDF'}</span>
              </button>
              <button
                type="button"
                disabled={availCount === 0 || activeLocked}
                onClick={() => beginExam(activeTest)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#FACC15] px-6 text-sm font-bold text-[#102544] transition-colors hover:bg-[#EAB308] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {activeLocked && <Lock className="h-4 w-4" />}
                <span>{activeLocked ? 'Locked Until Schedule' : t.home.startTest}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'exam' && activeTest && examQuestions[curIdx]) {
    const q = examQuestions[curIdx];
    const answeredCount = Object.keys(answers).length;
    const markedCount = Object.values(marked).filter(Boolean).length;
    const unansweredCount = examQuestions.length - answeredCount;
    const notVisitedCount = examQuestions.filter((_, i) => !visited[i]).length;

    const goToQuestion = (idx: number) => {
      setCurIdx(idx);
      setVisited((prev) => ({ ...prev, [idx]: true }));
      setPaletteDrawerOpen(false);
    };

    // Exact CBT Palette Spec:
    // Yellow (#FACC15): Current Question
    // Green (#16A36A): Answered
    // Red (#E5484D): Not Answered (visited)
    // Purple (#7C3AED): Marked for Review
    // Grey: Not Visited
    const paletteStyle = (idx: number) => {
      const isCurrent = idx === curIdx;
      const isAns = answers[idx] !== undefined;
      const isMk = Boolean(marked[idx]);
      const isVis = Boolean(visited[idx]);
      if (isCurrent) {
        return 'bg-[#FACC15] text-[#102544] ring-2 ring-[#102544] ring-offset-2 dark:ring-[#FACC15] dark:ring-offset-[#122443]';
      }
      if (isMk && isAns) return 'bg-[#7C3AED] text-white ring-2 ring-[#16A36A]';
      if (isMk) return 'bg-[#7C3AED] text-white';
      if (isAns) return 'bg-[#16A36A] text-white';
      if (isVis) return 'bg-[#E5484D] text-white';
      return 'bg-[#E2E8F0] text-[#172033] dark:bg-[#1E355E] dark:text-[#CBD5E1]';
    };

    return (
      <div className="mx-auto max-w-[1280px] px-3 py-4 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-8">
        {/* Top Navy CBT Exam Header */}
        <div className="mb-4 flex items-center justify-between gap-2.5 rounded-2xl border border-[#1B3A6B] bg-[#102544] px-3.5 py-3 text-white shadow-sm sm:mb-5 sm:px-5 sm:py-3.5">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[11px] font-semibold text-[#FACC15] sm:text-xs">
              {activeTest.type} · Q {curIdx + 1} / {examQuestions.length}
            </div>
            <div className="truncate font-display text-sm font-bold sm:text-lg">
              {activeTest.name}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-[#24385C] bg-[#0B1730] px-2.5 py-2 font-mono-num text-xs sm:px-3.5 sm:text-sm">
              <Clock className="h-3.5 w-3.5 text-[#FACC15] sm:h-4 sm:w-4" />
              <span className="hidden text-[#CBD5E1] sm:inline">{t.home.timeLeft}:</span>
              <strong className={secondsLeft <= 60 ? 'text-[#E5484D]' : 'text-[#FACC15]'}>
                {formatTime(secondsLeft)}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => setShowSubmitModal(true)}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-[#FACC15] px-3 text-xs font-extrabold text-[#102544] active:scale-[0.97] lg:hidden"
            >
              Submit
            </button>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen mode'}
              className="hidden h-9 items-center gap-1.5 rounded-xl border border-[#24385C] bg-[#16294B] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1B3A6B] sm:inline-flex"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              <span className="hidden md:inline">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
            </button>
          </div>
        </div>

        {/* Section Tabs (Horizontal Swipe on Mobile) */}
        <div className="no-scrollbar mb-4 flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:mb-5 lg:flex-wrap lg:overflow-visible lg:pb-0">
          {activeTest.subjectKeys.map((sk) => (
            <button
              key={sk}
              type="button"
              onClick={() => {
                const idx = examQuestions.findIndex((item) => item.subjectKey === sk);
                if (idx >= 0) goToQuestion(idx);
              }}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition-colors sm:px-4 sm:text-sm ${
                q.subjectKey === sk
                  ? 'bg-[#102544] text-white dark:bg-[#FACC15] dark:text-[#102544]'
                  : 'border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#EDF2FA] hover:text-[#102544] dark:border-[#24385C] dark:bg-[#122443] dark:text-[#CBD5E1] dark:hover:bg-[#16294B]'
              }`}
            >
              {SUBJECT_NAMES[sk]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Question Stage */}
          <div className="min-w-0 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-6 lg:col-span-8 dark:border-[#24385C] dark:bg-[#122443]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3 text-xs font-semibold text-[#64748B] dark:border-[#24385C] dark:text-[#9FB0C8]">
              <span>
                {t.tests.questionOf
                  .replace('{cur}', String(curIdx + 1))
                  .replace('{total}', String(examQuestions.length))}{' '}
                · <span className="text-[#102544] dark:text-[#FACC15]">{q.subjectName}</span>
              </span>
              <div className="flex items-center gap-3">
                <span className="font-mono-num">
                  +1 / {activeTest.negativeMarking > 0 ? `−${activeTest.negativeMarking}` : '0'}
                </span>
                {answers[curIdx] !== undefined && (
                  <button
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => {
                        const copy = { ...prev };
                        delete copy[curIdx];
                        return copy;
                      })
                    }
                    className="rounded-lg bg-[#EDF2FA] px-2.5 py-1 text-[11px] font-bold text-[#102544] lg:hidden dark:bg-[#16294B] dark:text-[#FACC15]"
                  >
                    {t.tests.clearResponse}
                  </button>
                )}
              </div>
            </div>

            <h2 className="mt-4 text-base font-bold leading-relaxed text-[#172033] sm:text-xl dark:text-white">
              {q.question}
            </h2>

            <div className="mt-5 space-y-3">
              {q.options.map((opt, oIdx) => {
                const selected = answers[curIdx] === oIdx;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [curIdx]: oIdx }))}
                    className={`flex min-h-[54px] w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-sm transition-all active:scale-[0.99] sm:rounded-xl sm:text-base ${
                      selected
                        ? 'border-[#102544] bg-[#EDF2FA] font-semibold dark:border-[#FACC15] dark:bg-[#16294B]'
                        : 'border-[#E2E8F0] bg-white hover:border-[#102544]/50 hover:bg-[#F4F7FC] dark:border-[#24385C] dark:bg-[#0B1730] dark:hover:border-[#FACC15]/50'
                    }`}
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl font-mono-num text-xs font-bold sm:h-7 sm:w-7 sm:rounded-lg ${
                        selected
                          ? 'bg-[#102544] text-[#FACC15] dark:bg-[#FACC15] dark:text-[#102544]'
                          : 'bg-[#EDF2FA] text-[#102544] dark:bg-[#16294B] dark:text-[#CBD5E1]'
                      }`}
                    >
                      {'ABCD'[oIdx]}
                    </span>
                    <span className="text-[#172033] dark:text-[#F1F5F9]">{opt}</span>
                  </button>
                );
              })}
            </div>

            {/* Desktop Inline Question Controls */}
            <div className="mt-6 hidden flex-wrap gap-2.5 border-t border-[#E2E8F0] pt-5 lg:flex dark:border-[#24385C]">
              <button
                type="button"
                disabled={curIdx === 0}
                onClick={() => goToQuestion(curIdx - 1)}
                className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#172033] hover:bg-[#F4F7FC] disabled:opacity-40 dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#F1F5F9] dark:hover:bg-[#16294B]"
              >
                {t.common.previous}
              </button>
              <button
                type="button"
                onClick={() => setMarked((prev) => ({ ...prev, [curIdx]: !prev[curIdx] }))}
                className={`h-10 rounded-xl border px-4 text-sm font-semibold transition-colors ${
                  marked[curIdx]
                    ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#172033] hover:bg-[#F4F7FC] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#F1F5F9] dark:hover:bg-[#16294B]'
                }`}
              >
                {marked[curIdx] ? t.tests.unmarkReview : t.tests.markReview}
              </button>
              <button
                type="button"
                onClick={() =>
                  setAnswers((prev) => {
                    const copy = { ...prev };
                    delete copy[curIdx];
                    return copy;
                  })
                }
                className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#64748B] hover:bg-[#F4F7FC] hover:text-[#172033] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#9FB0C8] dark:hover:bg-[#16294B] dark:hover:text-white"
              >
                {t.tests.clearResponse}
              </button>
              <button
                type="button"
                disabled={curIdx >= examQuestions.length - 1}
                onClick={() => goToQuestion(curIdx + 1)}
                className="ml-auto h-10 rounded-xl bg-[#FACC15] px-5 text-sm font-bold text-[#102544] transition-colors hover:bg-[#EAB308] disabled:opacity-40"
              >
                {t.tests.saveAndNext}
              </button>
            </div>
          </div>

          {/* Desktop Question Palette Sidebar */}
          <aside className="hidden flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs lg:col-span-4 lg:flex dark:border-[#24385C] dark:bg-[#122443]">
            <div>
              <h3 className="font-display text-base font-bold text-[#102544] dark:text-white">
                {t.tests.questionPalette}
              </h3>

              {/* 4 Status Counters */}
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-2.5 py-1.5 dark:border-[#24385C] dark:bg-[#0B1730]">
                  <span className="flex items-center gap-1.5 text-[#172033] dark:text-[#CBD5E1]">
                    <span className="h-3 w-3 rounded bg-[#16A36A]" />
                    <span>{t.tests.answered}</span>
                  </span>
                  <strong className="font-mono-num text-[#102544] dark:text-white">{answeredCount}</strong>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-2.5 py-1.5 dark:border-[#24385C] dark:bg-[#0B1730]">
                  <span className="flex items-center gap-1.5 text-[#172033] dark:text-[#CBD5E1]">
                    <span className="h-3 w-3 rounded bg-[#E5484D]" />
                    <span>{t.tests.notAnswered}</span>
                  </span>
                  <strong className="font-mono-num text-[#102544] dark:text-white">
                    {Math.max(0, unansweredCount - notVisitedCount)}
                  </strong>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-2.5 py-1.5 dark:border-[#24385C] dark:bg-[#0B1730]">
                  <span className="flex items-center gap-1.5 text-[#172033] dark:text-[#CBD5E1]">
                    <span className="h-3 w-3 rounded bg-[#7C3AED]" />
                    <span>{t.tests.marked}</span>
                  </span>
                  <strong className="font-mono-num text-[#102544] dark:text-white">{markedCount}</strong>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-2.5 py-1.5 dark:border-[#24385C] dark:bg-[#0B1730]">
                  <span className="flex items-center gap-1.5 text-[#172033] dark:text-[#CBD5E1]">
                    <span className="h-3 w-3 rounded bg-[#E2E8F0] dark:bg-[#1E355E]" />
                    <span>{t.tests.notVisited}</span>
                  </span>
                  <strong className="font-mono-num text-[#102544] dark:text-white">{notVisitedCount}</strong>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {examQuestions.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => goToQuestion(idx)}
                    aria-label={`Question ${idx + 1}`}
                    className={`grid h-9 w-9 place-items-center rounded-xl font-mono-num text-xs font-bold transition-transform hover:scale-105 ${paletteStyle(
                      idx
                    )}`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2 text-[11px] text-[#64748B] dark:text-[#9FB0C8]">
                <span className="h-3 w-3 rounded bg-[#FACC15]" />
                <span>Yellow = Current Question</span>
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowSubmitModal(true)}
                className="h-11 w-full rounded-xl bg-[#102544] text-sm font-bold text-white transition-colors hover:bg-[#1B3A6B] dark:bg-[#FACC15] dark:text-[#102544] dark:hover:bg-[#EAB308]"
              >
                {t.tests.submitTest}
              </button>
              <button
                type="button"
                disabled={pdfBusyId === activeTest.id}
                onClick={() => void handleDownloadTestPdf(activeTest, examQuestions, false)}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-3 text-xs font-bold text-[#102544] hover:bg-[#E2E8F0] disabled:opacity-50 dark:border-[#24385C] dark:bg-[#16294B] dark:text-white dark:hover:bg-[#1E355E]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {pdfBusyId === activeTest.id
                    ? 'Generating PDF…'
                    : 'Download Question Paper PDF'}
                </span>
              </button>
            </div>
          </aside>
        </div>

        {/* Fixed Mobile Thumb-Zone Exam Dock (Replaces Global Bottom Nav During Exam) */}
        <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E8F0] bg-white/95 px-3 py-2.5 shadow-2xl backdrop-blur-md lg:hidden dark:border-[#24385C] dark:bg-[#0B1730]/95">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={curIdx === 0}
              onClick={() => goToQuestion(curIdx - 1)}
              aria-label={t.common.previous}
              className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-2.5 text-xs font-bold text-[#102544] active:scale-[0.96] disabled:opacity-40 dark:border-[#24385C] dark:bg-[#122443] dark:text-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setMarked((prev) => ({ ...prev, [curIdx]: !prev[curIdx] }))}
              aria-label={marked[curIdx] ? t.tests.unmarkReview : t.tests.markReview}
              className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-xl border px-3 text-xs font-bold transition-colors active:scale-[0.96] ${
                marked[curIdx]
                  ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#172033] dark:border-[#24385C] dark:bg-[#122443] dark:text-[#F1F5F9]'
              }`}
            >
              <Flag className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Mark</span>
            </button>

            <button
              type="button"
              onClick={() => setPaletteDrawerOpen(true)}
              aria-label="Open Question Palette"
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-3 text-xs font-bold text-[#102544] active:scale-[0.96] dark:border-[#24385C] dark:bg-[#16294B] dark:text-[#FACC15]"
            >
              <LayoutGrid className="h-4 w-4 shrink-0" />
              <span className="font-mono-num">
                {answeredCount}/{examQuestions.length}
              </span>
            </button>

            {curIdx >= examQuestions.length - 1 ? (
              <button
                type="button"
                onClick={() => setShowSubmitModal(true)}
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#16A36A] px-4 text-sm font-bold text-white shadow-xs active:scale-[0.98]"
              >
                <span>{t.tests.submitTest}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => goToQuestion(curIdx + 1)}
                className="inline-flex h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-[#FACC15] px-4 text-sm font-bold text-[#102544] shadow-xs active:scale-[0.98]"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Mobile Bottom Drawer Question Palette */}
        {paletteDrawerOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label={t.tests.questionPalette}
          >
            <div
              className="fixed inset-0 bg-[#0B1730]/70 backdrop-blur-xs"
              onClick={() => setPaletteDrawerOpen(false)}
              aria-hidden="true"
            />
            <div className="pb-safe fixed inset-x-0 bottom-0 z-10 max-h-[85vh] overflow-y-auto rounded-t-3xl border-t border-[#E2E8F0] bg-white p-5 shadow-2xl dark:border-[#24385C] dark:bg-[#122443]">
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#CBD5E1] dark:bg-[#24385C]" />
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#102544] dark:text-white">
                  {t.tests.questionPalette}
                </h3>
                <button
                  type="button"
                  onClick={() => setPaletteDrawerOpen(false)}
                  aria-label="Close palette"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#64748B] hover:bg-[#EDF2FA] dark:text-[#9FB0C8] dark:hover:bg-[#16294B]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-6 gap-2 sm:grid-cols-8">
                {examQuestions.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => goToQuestion(idx)}
                    aria-label={`Question ${idx + 1}`}
                    className={`grid h-11 w-full place-items-center rounded-xl font-mono-num text-xs font-bold ${paletteStyle(
                      idx
                    )}`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-[#64748B] dark:text-[#9FB0C8]">
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded bg-[#16A36A]" />
                  <span>{t.tests.answered} ({answeredCount})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded bg-[#E5484D]" />
                  <span>{t.tests.notAnswered}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded bg-[#7C3AED]" />
                  <span>{t.tests.marked} ({markedCount})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded bg-[#FACC15]" />
                  <span>Current Question</span>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setPaletteDrawerOpen(false);
                    setShowSubmitModal(true);
                  }}
                  className="h-11 w-full rounded-xl bg-[#FACC15] text-sm font-bold text-[#102544] transition-colors hover:bg-[#EAB308]"
                >
                  {t.tests.submitTest}
                </button>
                <button
                  type="button"
                  disabled={pdfBusyId === activeTest.id}
                  onClick={() => void handleDownloadTestPdf(activeTest, examQuestions, false)}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-3 text-xs font-bold text-[#102544] hover:bg-[#E2E8F0] disabled:opacity-50 dark:border-[#24385C] dark:bg-[#16294B] dark:text-white dark:hover:bg-[#1E355E]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {pdfBusyId === activeTest.id
                      ? 'Generating PDF…'
                      : 'Download Question Paper PDF'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Submit Confirmation Modal */}
        {showSubmitModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1730]/75 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xl sm:max-w-md sm:p-6 dark:border-[#24385C] dark:bg-[#122443]"
            >
              <h2 className="font-display text-lg font-bold text-[#102544] sm:text-xl dark:text-white">
                {t.tests.submitConfirmTitle}
              </h2>
              <p className="mt-2 text-sm text-[#64748B] dark:text-[#9FB0C8]">
                {t.tests.answered}: <strong className="font-mono-num text-[#16A36A]">{answeredCount}</strong> ·{' '}
                {t.tests.unanswered}: <strong className="font-mono-num text-[#E5484D]">{unansweredCount}</strong> ·{' '}
                {t.tests.marked}: <strong className="font-mono-num text-[#7C3AED]">{markedCount}</strong>
              </p>
              <p className="mt-2 text-sm text-[#64748B] dark:text-[#9FB0C8]">{t.tests.submitConfirmNote}</p>
              <div className="mt-5 flex flex-wrap justify-end gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setShowSubmitModal(false)}
                  className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#172033] hover:bg-[#F4F7FC] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#F1F5F9] dark:hover:bg-[#16294B]"
                >
                  {t.tests.keepWorking}
                </button>
                <button
                  type="button"
                  onClick={finalizeSubmit}
                  className="h-10 rounded-xl bg-[#FACC15] px-5 text-sm font-bold text-[#102544] transition-colors hover:bg-[#EAB308]"
                >
                  {t.tests.submitNow}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (view === 'result' && activeTest) {
    let correct = 0;
    let incorrect = 0;
    const bySection: Record<string, { total: number; correct: number; incorrect: number }> = {};

    examQuestions.forEach((q, idx) => {
      bySection[q.subjectKey] = bySection[q.subjectKey] || { total: 0, correct: 0, incorrect: 0 };
      bySection[q.subjectKey].total += 1;
      const ans = answers[idx];
      if (ans === undefined) return;
      if (ans === q.correctIndex) {
        correct += 1;
        bySection[q.subjectKey].correct += 1;
      } else {
        incorrect += 1;
        bySection[q.subjectKey].incorrect += 1;
      }
    });

    const unanswered = examQuestions.length - correct - incorrect;
    const score = Number((correct - incorrect * activeTest.negativeMarking).toFixed(2));
    const percentage =
      examQuestions.length > 0
        ? Math.max(0, Math.round((score / examQuestions.length) * 100))
        : 0;
    const accuracy = correct + incorrect > 0 ? Math.round((correct / (correct + incorrect)) * 100) : 0;

    const sectionChartData = Object.entries(bySection).map(([key, val]) => ({
      section: SUBJECT_NAMES[key as 'gk' | 'cs'] || key.toUpperCase(),
      accuracy: val.total > 0 ? Math.round((val.correct / val.total) * 100) : 0,
      correct: val.correct,
      total: val.total,
    }));

    return (
      <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-10">
        <div className="rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-white shadow-sm">
          <div className="text-xs font-bold text-[#FACC15]">
            {t.tests.resultTitle} · {activeTest.type}
          </div>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight break-words sm:text-3xl">
            {activeTest.name}
          </h1>
          <p className="mt-1 text-sm text-[#CBD5E1]">{t.tests.resultDemoNote}</p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: t.tests.score, value: `${score} / ${examQuestions.length}`, tone: 'text-[#102544] dark:text-[#FACC15]' },
            { label: 'Percentage', value: `${percentage}%`, tone: 'text-[#102544] dark:text-white' },
            { label: t.tests.correct, value: String(correct), tone: 'text-[#16A36A]' },
            { label: t.tests.incorrect, value: String(incorrect), tone: 'text-[#E5484D]' },
            { label: t.tests.unanswered, value: String(unanswered), tone: 'text-[#64748B] dark:text-[#9FB0C8]' },
            { label: `${t.tests.accuracy} · ${t.tests.timeTaken}`, value: `${accuracy}% · ${formatTime(timeUsed)}`, tone: 'text-[#102544] dark:text-white' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs dark:border-[#24385C] dark:bg-[#122443]"
            >
              <div className={`font-mono-num text-xl font-extrabold sm:text-2xl ${stat.tone}`}>
                {stat.value}
              </div>
              <div className="mt-1 text-xs font-medium text-[#64748B] dark:text-[#9FB0C8]">
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Section Breakdown Table */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs lg:col-span-7 sm:p-6 dark:border-[#24385C] dark:bg-[#122443]">
            <h2 className="font-display text-lg font-bold text-[#102544] dark:text-white">
              {t.tests.sectionAnalysis}
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-xs text-[#64748B] dark:border-[#24385C] dark:text-[#9FB0C8]">
                    <th className="py-2 pr-2 sm:pr-4">{t.tests.section}</th>
                    <th className="py-2 pr-2 sm:pr-4">{t.tests.correct}</th>
                    <th className="py-2 pr-2 sm:pr-4">{t.tests.incorrect}</th>
                    <th className="py-2">{t.tests.progress}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#24385C]">
                  {Object.entries(bySection).map(([key, val]) => (
                    <tr key={key}>
                      <td className="py-3 pr-2 font-semibold text-[#172033] sm:pr-4 dark:text-white">
                        {SUBJECT_NAMES[key as 'gk' | 'cs']}
                      </td>
                      <td className="py-3 pr-2 whitespace-nowrap font-mono-num text-[#16A36A] sm:pr-4">
                        {val.correct} / {val.total}
                      </td>
                      <td className="py-3 pr-2 font-mono-num text-[#E5484D] sm:pr-4">{val.incorrect}</td>
                      <td className="py-3">
                        <div className="h-2.5 w-16 overflow-hidden rounded-full bg-[#EDF2FA] sm:w-32 dark:bg-[#16294B]">
                          <div
                            className="h-full bg-[#16A36A]"
                            style={{ width: `${Math.round((val.correct / val.total) * 100)}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section Accuracy Chart */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs lg:col-span-5 sm:p-6 dark:border-[#24385C] dark:bg-[#122443]">
            <h2 className="font-display text-lg font-bold text-[#102544] dark:text-white">
              Section Accuracy (%)
            </h2>
            <div className="mt-4 h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sectionChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="section" tick={{ fontSize: 12 }} stroke="#64748B" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} stroke="#64748B" />
                  <Tooltip />
                  <Bar dataKey="accuracy" fill="#102544" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setReviewFilter('All');
              setView('review');
            }}
            className="h-10 rounded-xl bg-[#FACC15] px-5 text-sm font-bold text-[#102544] transition-colors hover:bg-[#EAB308]"
          >
            {t.tests.reviewAnswers}
          </button>
          <button
            type="button"
            onClick={() => beginExam(activeTest)}
            className="h-10 rounded-xl bg-[#102544] px-5 text-sm font-bold text-white transition-colors hover:bg-[#1B3A6B]"
          >
            {t.tests.retakeTest}
          </button>
          <button
            type="button"
            onClick={() => setView('list')}
            className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-5 text-sm font-semibold text-[#172033] hover:bg-[#EDF2FA] dark:border-[#24385C] dark:bg-[#122443] dark:text-white dark:hover:bg-[#16294B]"
          >
            {t.tests.allTests}
          </button>
          <Link
            to="/dashboard"
            className="inline-flex h-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-5 text-sm font-semibold text-[#102544] hover:bg-[#EDF2FA] dark:border-[#24385C] dark:bg-[#122443] dark:text-[#FACC15] dark:hover:bg-[#16294B]"
          >
            Back to Dashboard
          </Link>
        </div>

        {/* Dedicated Bottom Download PDF Card */}
        <div className="mt-8 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 dark:border-[#24385C] dark:bg-[#122443]">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="flex items-start gap-3">
              <img
                src={state.pdfBranding.logoDataUrl || state.pdfBranding.logoUrl || LOGO_URL}
                alt={state.pdfBranding.brandName}
                className="h-11 w-11 shrink-0 rounded-full border border-[#E2E8F0] bg-white object-cover dark:border-[#24385C]"
              />
              <div>
                <h2 className="font-display text-base font-extrabold text-[#102544] sm:text-lg dark:text-white">
                  Download This Quiz as PDF ({state.pdfBranding.brandName})
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B] sm:text-sm dark:text-[#9FB0C8]">
                  Save all {examQuestions.length} questions with answers &amp; explanations or download a clean practice paper for offline revision.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={pdfBusyId === activeTest.id}
                onClick={() => void handleDownloadTestPdf(activeTest, examQuestions, true)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#FACC15] px-4 text-xs font-bold text-[#102544] transition-colors hover:bg-[#EAB308] disabled:opacity-50 sm:text-sm"
              >
                <Download className="h-4 w-4" />
                <span>
                  {pdfBusyId === activeTest.id ? 'Generating PDF…' : 'Download Q&A PDF (With Answers)'}
                </span>
              </button>
              <button
                type="button"
                disabled={pdfBusyId === activeTest.id}
                onClick={() => void handleDownloadTestPdf(activeTest, examQuestions, false)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-4 text-xs font-bold text-[#102544] hover:bg-[#E2E8F0] disabled:opacity-50 sm:text-sm dark:border-[#24385C] dark:bg-[#16294B] dark:text-white dark:hover:bg-[#1E355E]"
              >
                <FileText className="h-4 w-4" />
                <span>Questions Only PDF</span>
              </button>
            </div>
          </div>
        </div>

        {/* Post-Submit Automatic PDF Download Popup */}
        {showPostSubmitModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="post-submit-pdf-title"
          >
            <div
              className="fixed inset-0 bg-[#0B1730]/75 backdrop-blur-xs"
              onClick={() => setShowPostSubmitModal(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#24385C] dark:bg-[#122443]">
              <div className="relative border-b border-[#1B3A6B] bg-[#102544] px-5 py-4 text-white">
                <button
                  type="button"
                  onClick={() => setShowPostSubmitModal(false)}
                  aria-label="Close"
                  className="absolute right-3.5 top-3.5 rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-2.5 pr-8">
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-[#FACC15]" />
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                      Test Submitted Successfully
                    </div>
                    <h2 id="post-submit-pdf-title" className="font-display text-lg font-extrabold">
                      {activeTest.name}
                    </h2>
                  </div>
                </div>
              </div>

              <div className="space-y-4 p-5">
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] p-3 text-center dark:border-[#24385C] dark:bg-[#0B1730]">
                  <div>
                    <div className="font-mono-num text-base font-extrabold text-[#102544] dark:text-white">
                      {score}/{examQuestions.length}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#9FB0C8]">{t.tests.score}</div>
                  </div>
                  <div>
                    <div className="font-mono-num text-base font-extrabold text-[#16A36A]">
                      {correct}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#9FB0C8]">{t.tests.correct}</div>
                  </div>
                  <div>
                    <div className="font-mono-num text-base font-extrabold text-[#102544] dark:text-[#FACC15]">
                      {accuracy}%
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#9FB0C8]">{t.tests.accuracy}</div>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] p-3.5 dark:border-[#24385C] dark:bg-[#0B1730]">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={state.pdfBranding.logoDataUrl || state.pdfBranding.logoUrl || LOGO_URL}
                      alt={state.pdfBranding.brandName}
                      className="h-9 w-9 shrink-0 rounded-full border border-[#E2E8F0] bg-white object-cover dark:border-[#24385C]"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#102544] dark:text-white">
                        Download Q&amp;A PDF ({state.pdfBranding.brandName})
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-[#9FB0C8]">
                        Get all questions, answers &amp; explanations in one PDF for revision.
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    <button
                      type="button"
                      disabled={pdfBusyId === activeTest.id}
                      onClick={() => void handleDownloadTestPdf(activeTest, examQuestions, true)}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 text-sm font-bold text-[#102544] transition-colors hover:bg-[#EAB308] disabled:opacity-50"
                    >
                      <Download className="h-4 w-4" />
                      <span>
                        {pdfBusyId === activeTest.id
                          ? 'Generating PDF…'
                          : 'Download Q&A PDF (With Answers)'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={pdfBusyId === activeTest.id}
                      onClick={() => void handleDownloadTestPdf(activeTest, examQuestions, false)}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#172033] hover:bg-[#EDF2FA] disabled:opacity-50 dark:border-[#24385C] dark:bg-[#122443] dark:text-white dark:hover:bg-[#16294B]"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>Download Questions Only PDF</span>
                    </button>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPostSubmitModal(false);
                      setReviewFilter('All');
                      setView('review');
                    }}
                    className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#172033] hover:bg-[#EDF2FA] dark:border-[#24385C] dark:bg-[#122443] dark:text-white dark:hover:bg-[#16294B]"
                  >
                    {t.tests.reviewAnswers}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPostSubmitModal(false)}
                    className="h-9 rounded-xl bg-[#102544] px-4 text-xs font-bold text-white transition-colors hover:bg-[#1B3A6B]"
                  >
                    View Score Card
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (view === 'review' && activeTest) {
    const revButtons: Array<{ key: 'All' | 'Correct' | 'Incorrect' | 'Unanswered'; label: string }> = [
      { key: 'All', label: t.tests.reviewFilters[0] },
      { key: 'Correct', label: t.tests.reviewFilters[1] },
      { key: 'Incorrect', label: t.tests.reviewFilters[2] },
      { key: 'Unanswered', label: t.tests.reviewFilters[3] },
    ];

    const items = examQuestions
      .map((q, idx) => ({ q, idx, userAns: answers[idx] }))
      .filter((item) => {
        if (reviewFilter === 'All') return true;
        if (reviewFilter === 'Correct') return item.userAns === item.q.correctIndex;
        if (reviewFilter === 'Incorrect')
          return item.userAns !== undefined && item.userAns !== item.q.correctIndex;
        return item.userAns === undefined;
      });

    return (
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-white">
          <div className="text-xs font-bold text-[#FACC15]">{activeTest.name}</div>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            {t.tests.answerReview}
          </h1>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {revButtons.map((b) => (
            <button
              key={b.key}
              type="button"
              onClick={() => setReviewFilter(b.key)}
              className={`rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                reviewFilter === b.key
                  ? 'bg-[#102544] text-white dark:bg-[#FACC15] dark:text-[#102544]'
                  : 'border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#EDF2FA] hover:text-[#102544] dark:border-[#24385C] dark:bg-[#122443] dark:text-[#CBD5E1] dark:hover:bg-[#16294B]'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>

        <div className="mt-6 space-y-4">
          {items.length === 0 ? (
            <EmptyState onReset={() => setReviewFilter('All')} />
          ) : (
            items.map(({ q, idx, userAns }) => (
              <div
                key={q.id}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]"
              >
                <div className="text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                  {t.tests.questionOf
                    .replace('{cur}', String(idx + 1))
                    .replace('{total}', String(examQuestions.length))}{' '}
                  · <span className="text-[#102544] dark:text-[#FACC15]">{q.subjectName}</span>
                </div>
                <h3 className="mt-2 text-base font-bold text-[#172033] dark:text-white">
                  {q.question}
                </h3>
                <div className="mt-3 space-y-2">
                  {q.options.map((opt, oIdx) => {
                    const isCorrect = oIdx === q.correctIndex;
                    const isUser = oIdx === userAns;
                    let cls =
                      'border-[#E2E8F0] bg-white text-[#172033] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#CBD5E1]';
                    if (isCorrect) {
                      cls = 'border-[#16A36A] bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200';
                    } else if (isUser) {
                      cls = 'border-[#E5484D] bg-red-50 text-red-950 dark:bg-red-950/40 dark:text-red-200';
                    }
                    return (
                      <div key={opt} className={`rounded-xl border px-3.5 py-2.5 text-sm ${cls}`}>
                        <span className="font-mono-num font-bold">{'ABCD'[oIdx]}.</span> {opt}{' '}
                        {isCorrect && <strong className="ml-1 text-[#16A36A]">{t.tests.correctLabel}</strong>}
                        {!isCorrect && isUser && <strong className="ml-1 text-[#E5484D]">{t.tests.yourAnswerLabel}</strong>}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] p-3.5 text-sm text-[#172033] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#CBD5E1]">
                  <strong className="text-[#102544] dark:text-[#FACC15]">{t.tests.explanation}:</strong>{' '}
                  {q.explanation}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setView('result')}
            className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-5 text-sm font-semibold text-[#172033] hover:bg-[#EDF2FA] dark:border-[#24385C] dark:bg-[#122443] dark:text-white dark:hover:bg-[#16294B]"
          >
            {t.tests.backToResult}
          </button>
          <button
            type="button"
            onClick={() => setView('list')}
            className="h-10 rounded-xl bg-[#FACC15] px-5 text-sm font-bold text-[#102544] transition-colors hover:bg-[#EAB308]"
          >
            {t.tests.allTests}
          </button>
        </div>

        {/* Dedicated Bottom Download PDF Card on Answer Review */}
        <div className="mt-8 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 dark:border-[#24385C] dark:bg-[#122443]">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="flex items-start gap-3">
              <img
                src={state.pdfBranding.logoDataUrl || state.pdfBranding.logoUrl || LOGO_URL}
                alt={state.pdfBranding.brandName}
                className="h-11 w-11 shrink-0 rounded-full border border-[#E2E8F0] bg-white object-cover dark:border-[#24385C]"
              />
              <div>
                <h2 className="font-display text-base font-extrabold text-[#102544] sm:text-lg dark:text-white">
                  Save Answers &amp; Explanations as PDF ({state.pdfBranding.brandName})
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B] sm:text-sm dark:text-[#9FB0C8]">
                  Download this complete quiz with correct answers &amp; explanations or questions-only format.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={pdfBusyId === activeTest.id}
                onClick={() => void handleDownloadTestPdf(activeTest, examQuestions, true)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#FACC15] px-4 text-xs font-bold text-[#102544] transition-colors hover:bg-[#EAB308] disabled:opacity-50 sm:text-sm"
              >
                <Download className="h-4 w-4" />
                <span>
                  {pdfBusyId === activeTest.id ? 'Generating PDF…' : 'Download Q&A PDF (With Answers)'}
                </span>
              </button>
              <button
                type="button"
                disabled={pdfBusyId === activeTest.id}
                onClick={() => void handleDownloadTestPdf(activeTest, examQuestions, false)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-4 text-xs font-bold text-[#102544] hover:bg-[#E2E8F0] disabled:opacity-50 sm:text-sm dark:border-[#24385C] dark:bg-[#16294B] dark:text-white dark:hover:bg-[#1E355E]"
              >
                <FileText className="h-4 w-4" />
                <span>Questions Only PDF</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Default List View + Custom Practice Builder
  const visibleTests = availableTests.filter((test) => {
    const matchesType = typeFilter === 'All' || test.type === typeFilter;
    const matchesExam =
      examFilter === 'All' || (test.examIds || []).includes(examFilter);
    const matchesSubject =
      subjectFilter === 'All' || test.subjectKeys.includes(subjectFilter);
    const matchesLang =
      langFilter === 'All' || getQuestionsForTest(test, langFilter).length > 0;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      test.name.toLowerCase().includes(q) ||
      test.type.toLowerCase().includes(q) ||
      (test.note || '').toLowerCase().includes(q);
    return matchesType && matchesExam && matchesSubject && matchesLang && matchesSearch;
  });

  const handleCreateCustom = () => {
    const secs: Array<'gk' | 'cs'> = [];
    if (customGk) secs.push('gk');
    if (customCs) secs.push('cs');
    if (!secs.length) {
      setCustomErr(t.tests.chooseOneSubject);
      return;
    }
    setCustomErr('');
    const avail = publishedQuestions.filter(
      (q) => secs.includes(q.subjectKey) && (langFilter === 'All' || (q.language || 'English') === langFilter)
    ).length;
    const count = Math.min(customCount, avail);
    const customTest: TestDefinition = {
      id: 'custom',
      type: 'Custom Practice',
      name: t.tests.customTitle,
      subjectKeys: secs,
      minutes: customMins,
      negativeMarking: 0,
      questionCount: count,
      questionLimit: count,
      shuffle: true,
    };
    setActiveTest(customTest);
    setView('instructions');
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Card */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-white shadow-sm sm:flex-row sm:items-center sm:p-8">
        <div>
          <div className="text-xs font-bold text-[#FACC15]">
            CBT Mock Tests &amp; Daily Quizzes
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            {t.tests.title}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#CBD5E1]">{t.tests.subtitle}</p>
        </div>
        <Link
          to="/battle"
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-5 text-sm font-extrabold text-[#102544] shadow-xs transition-colors hover:bg-[#EAB308]"
        >
          <Swords className="h-4 w-4" />
          <span>Live Quiz Battle (1v1)</span>
        </Link>
      </div>

      {/* Filters Bar */}
      <div className="mt-6 space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
        <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {filterTypes.map((ft) => (
            <button
              key={ft.key}
              type="button"
              onClick={() => setTypeFilter(ft.key)}
              className={`min-h-[42px] shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-colors sm:min-h-[38px] sm:text-sm ${
                typeFilter === ft.key
                  ? 'bg-[#102544] text-white dark:bg-[#FACC15] dark:text-[#102544]'
                  : 'border border-[#E2E8F0] bg-[#F4F7FC] text-[#64748B] hover:bg-[#EDF2FA] hover:text-[#102544] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#9FB0C8] dark:hover:bg-[#16294B] dark:hover:text-white'
              }`}
            >
              {ft.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#64748B] dark:text-[#9FB0C8]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search mock tests or quizzes..."
              aria-label="Search mock tests or quizzes"
              className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] pl-9 pr-3 text-sm text-[#172033] outline-hidden focus:border-[#102544] sm:h-10 dark:border-[#24385C] dark:bg-[#0B1730] dark:text-white dark:focus:border-[#FACC15]"
            />
          </div>

          <select
            aria-label="Filter by exam"
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
            className="h-10 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3 text-sm font-medium text-[#172033] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#F1F5F9]"
          >
            <option value="All">All Exam Categories</option>
            {EXAM_CATEGORIES.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as 'All' | 'gk' | 'cs')}
            className="h-10 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3 text-sm font-medium text-[#172033] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#F1F5F9]"
          >
            <option value="All">All Subjects</option>
            <option value="gk">General Knowledge</option>
            <option value="cs">Computer Knowledge</option>
          </select>

          <select
            aria-label="Filter by language"
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value as 'All' | QuestionLanguage)}
            className="h-10 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3 text-sm font-medium text-[#172033] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#F1F5F9]"
          >
            <option value="All">All Languages</option>
            <option value="English">English</option>
            <option value="Bengali">Bengali</option>
            <option value="Hindi">Hindi</option>
          </select>
        </div>
      </div>

      {visibleTests.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            onReset={() => {
              setTypeFilter('All');
              setExamFilter('All');
              setSubjectFilter('All');
              setLangFilter('All');
              setSearchQuery('');
            }}
          />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleTests.map((test) => {
            const availCount = getQuestionsForTest(test).length;
            const count = getStoredQuestionCount(test);
            const examNames = (test.examIds || [])
              .map((eid) => EXAM_CATEGORIES.find((e) => e.id === eid)?.name)
              .filter(Boolean) as string[];
            const targetMs = getScheduledTargetMs(test.scheduledAt);
            const isLocked = targetMs !== null && nowMs < targetMs;
            const countdownParts = targetMs !== null && isLocked ? formatCountdownParts(targetMs, nowMs) : null;
            return (
              <div
                key={test.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition-all hover:border-[#102544]/40 hover:shadow-md dark:border-[#24385C] dark:bg-[#122443] dark:hover:border-[#FACC15]/50"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <DemoLabel text={`${test.type}`} />
                    {test.isMegaMock && !isLocked && (
                      <span className="rounded-lg bg-[#16A36A] px-2.5 py-0.5 text-[11px] font-bold text-white">
                        MEGA MOCK · LIVE
                      </span>
                    )}
                    {isLocked && countdownParts && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#FEF9C3] px-2.5 py-0.5 font-mono-num text-[11px] font-bold text-[#102544]">
                        <Lock className="h-3 w-3" />
                        <span>
                          {countdownParts.days}d {String(countdownParts.hours).padStart(2, '0')}h{' '}
                          {String(countdownParts.minutes).padStart(2, '0')}m
                        </span>
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2 font-display text-xl font-bold text-[#102544] dark:text-white">
                    {test.name}
                  </h2>
                  {examNames.length > 0 && (
                    <p className="mt-1.5 text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                      {examNames.join(' · ')}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 font-mono-num text-xs text-[#64748B] dark:text-[#9FB0C8]">
                    <span><strong className="text-[#172033] dark:text-white">{count}</strong> {t.common.questionsCount}</span>
                    <span>·</span>
                    <span><strong className="text-[#172033] dark:text-white">{test.minutes}</strong> {t.common.minutes}</span>
                    <span>·</span>
                    <span>
                      {test.negativeMarking > 0
                        ? t.tests.negativeMark.replace('{neg}', String(test.negativeMarking))
                        : t.tests.noNegative}
                    </span>
                  </div>
                  {isLocked && (
                    <p className="mt-2 text-xs font-semibold text-[#102544] dark:text-[#FACC15]">
                      Unlocks: {formatScheduledDateLabel(test.scheduledAt)}
                    </p>
                  )}
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTest(test);
                      setView('instructions');
                    }}
                    className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-[#FACC15] px-4 text-sm font-bold text-[#102544] transition-colors hover:bg-[#EAB308]"
                  >
                    {isLocked ? 'View Countdown' : t.home.startTest}
                  </button>
                  <button
                    type="button"
                    disabled={pdfBusyId === test.id || availCount === 0 || isLocked}
                    onClick={() => void handleDownloadTestPdf(test)}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-3.5 text-xs font-bold text-[#102544] hover:bg-[#E2E8F0] disabled:opacity-50 dark:border-[#24385C] dark:bg-[#16294B] dark:text-white dark:hover:bg-[#1E355E]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{pdfBusyId === test.id ? 'PDF…' : 'Q&A PDF'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Custom Practice Test Builder */}
      <div className="mt-8 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
        <DemoLabel />
        <h2 className="mt-1 font-display text-2xl font-extrabold text-[#102544] dark:text-white">
          {t.tests.customTitle}
        </h2>
        <p className="mt-1 text-sm text-[#64748B] dark:text-[#9FB0C8]">{t.tests.customSub}</p>

        <div className="mt-5 flex flex-wrap items-center gap-5">
          <div className="flex flex-wrap items-center gap-4 text-sm font-semibold text-[#172033] dark:text-[#F1F5F9]">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={customGk}
                onChange={(e) => setCustomGk(e.target.checked)}
                className="h-4 w-4 accent-[#102544]"
              />
              <span>General Knowledge</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={customCs}
                onChange={(e) => setCustomCs(e.target.checked)}
                className="h-4 w-4 accent-[#102544]"
              />
              <span>Computer Knowledge</span>
            </label>
          </div>

          <label className="flex items-center gap-2 text-sm font-semibold text-[#172033] dark:text-[#F1F5F9]">
            <span>{t.tests.questionsLabel}</span>
            <select
              value={customCount}
              onChange={(e) => setCustomCount(Number(e.target.value))}
              className="h-10 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3 text-sm text-[#172033] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-white"
            >
              {[3, 5, 10].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-sm font-semibold text-[#172033] dark:text-[#F1F5F9]">
            <span>{t.tests.minutesLabel}</span>
            <select
              value={customMins}
              onChange={(e) => setCustomMins(Number(e.target.value))}
              className="h-10 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3 text-sm text-[#172033] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-white"
            >
              {[3, 5, 10].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={handleCreateCustom}
            className="h-10 rounded-xl bg-[#102544] px-5 text-sm font-bold text-white transition-colors hover:bg-[#1B3A6B] dark:bg-[#FACC15] dark:text-[#102544] dark:hover:bg-[#EAB308]"
          >
            {t.tests.createCustom}
          </button>
        </div>

        {customErr && <p className="mt-2 text-sm font-medium text-[#E5484D]">{customErr}</p>}
      </div>
    </div>
  );
};
