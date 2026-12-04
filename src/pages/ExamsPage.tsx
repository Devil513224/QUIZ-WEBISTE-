import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Download, Play } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DemoLabel, EmptyState } from '../components/CommonUI';
import {
  EXAM_CATEGORIES,
  EXAM_ROADMAP,
  SUBJECT_SYLLABI,
  type TestDefinition,
} from '../data/demoData';
import { exportQuizToPdf } from '../utils/quizPdfExport';

export const ExamsPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialQuery = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const [groupFilter, setGroupFilter] = useState<'All' | 'All India' | 'State & WB' | 'Computer'>('All');
  const [pdfBusyId, setPdfBusyId] = useState<string | null>(null);
  const { state, t, showToast, toggleSyllabusKey } = useApp();

  const handleBack = (fallbackPath: string) => {
    const historyIdx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof historyIdx === 'number' && historyIdx > 0) {
      navigate(-1);
      return;
    }
    navigate(fallbackPath);
  };

  const publishedTests = useMemo(
    () => state.tests.filter((tst) => tst.published !== false),
    [state.tests]
  );

  const publishedQuestions = useMemo(
    () => state.questions.filter((q) => q.published),
    [state.questions]
  );

  const getQuestionsForTest = (test: TestDefinition) => {
    let list =
      test.questionIds && test.questionIds.length > 0
        ? publishedQuestions.filter((q) => test.questionIds?.includes(q.id))
        : publishedQuestions.filter((q) => test.subjectKeys.includes(q.subjectKey));
    if (test.shuffle || test.type === 'Daily Quiz') {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      list = copy;
    }
    const limit = test.questionLimit ?? test.questionCount;
    if (limit && limit > 0) list = list.slice(0, limit);
    return list;
  };

  const handleDownloadPdf = async (test: TestDefinition) => {
    const qs = getQuestionsForTest(test);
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
        includeAnswers: true,
      });
      showToast('Quiz Q&A PDF downloaded!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'PDF download failed.');
    } finally {
      setPdfBusyId(null);
    }
  };

  const getExamKeys = (examId: string) => {
    const exam = EXAM_CATEGORIES.find((e) => e.id === examId);
    if (!exam) return [];
    const topicKeys = exam.subjectKeys.flatMap((sk) =>
      (SUBJECT_SYLLABI[sk]?.topics || []).map((topic) => `${examId}|${sk}|${topic}`)
    );
    const roadKeys = EXAM_ROADMAP.map((step) => `${examId}|road|${step}`);
    return [...topicKeys, ...roadKeys];
  };

  const getProgressPct = (examId: string) => {
    const keys = getExamKeys(examId);
    if (!keys.length) return 0;
    const done = keys.filter((k) => state.syllabusChecked.includes(k)).length;
    return Math.round((done / keys.length) * 100);
  };

  const selectedExam = id ? EXAM_CATEGORIES.find((e) => e.id === id) : null;

  if (selectedExam) {
    const pct = getProgressPct(selectedExam.id);
    const examTests = publishedTests.filter((tst) =>
      (tst.examIds || []).includes(selectedExam.id)
    );
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleBack('/exams')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#102544] transition-colors hover:bg-[#EDF2FA] dark:border-[#24385C] dark:bg-[#122443] dark:text-white dark:hover:bg-[#16294B]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <Link
            to="/exams"
            className="inline-flex min-h-[40px] items-center rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-3.5 py-2 text-xs font-bold text-[#102544] transition-colors hover:bg-[#E2E8F0] dark:border-[#24385C] dark:bg-[#16294B] dark:text-[#FACC15] dark:hover:bg-[#1E355E]"
          >
            {t.exams.allExams}
          </Link>
        </div>

        <div className="mt-4 rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-white shadow-sm sm:p-8">
          <span className="text-xs font-bold uppercase tracking-wider text-[#FACC15]">
            {t.exams.sampleOutline}
          </span>
          <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight">
            {selectedExam.name}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#CBD5E1]">{selectedExam.description}</p>
          <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-[#16294B]">
            <div
              className="h-full bg-[#FACC15] transition-[width] duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-2 font-mono-num text-xs font-semibold text-[#FACC15]">
            {t.exams.prepProgress}: {pct}%
          </p>
        </div>

        {/* Linked Quizzes & Mock Tests for this Exam */}
        <div className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 dark:border-[#24385C] dark:bg-[#122443]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[#102544] dark:text-white">
                {selectedExam.name} — Quizzes &amp; Mock Tests
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#9FB0C8]">
                Practice live tests assigned to this exam or download Q&amp;A PDF sheets.
              </p>
            </div>
            <Link
              to={`/tests?exam=${selectedExam.id}`}
              className="text-xs font-bold text-[#102544] hover:underline dark:text-[#FACC15]"
            >
              View in Test Center →
            </Link>
          </div>

          {examTests.length === 0 ? (
            <p className="mt-4 text-sm text-[#64748B] dark:text-[#9FB0C8]">
              No tests assigned specifically to {selectedExam.name} yet. Browse all{' '}
              <Link to="/tests" className="font-bold text-[#102544] underline dark:text-[#FACC15]">
                Quizzes &amp; Mock Tests
              </Link>
              .
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {examTests.map((tst) => {
                const availCount = getQuestionsForTest(tst).length;
                const qCount =
                  tst.questionCount ??
                  tst.questionLimit ??
                  (tst.type === 'Daily Quiz' ? 10 : tst.type === 'Mock Test' ? 50 : availCount);
                return (
                  <div
                    key={tst.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-[#F4F7FC] p-4 dark:border-[#24385C] dark:bg-[#0B1730]"
                  >
                    <div>
                      <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#102544] dark:text-[#FACC15]">
                        {tst.type}
                      </span>
                      <h3 className="mt-1 font-display text-base font-bold text-[#172033] dark:text-white">
                        {tst.name}
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-2 font-mono-num text-xs text-[#64748B] dark:text-[#9FB0C8]">
                        <span>{qCount} Qs</span>
                        <span>·</span>
                        <span>{tst.minutes} min</span>
                        <span>·</span>
                        <span>{tst.negativeMarking > 0 ? `-${tst.negativeMarking}` : 'No neg.'}</span>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Link
                        to={`/tests?start=${tst.id}`}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FACC15] px-3 text-xs font-bold text-[#102544] transition-colors hover:bg-[#EAB308]"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Start</span>
                      </Link>
                      <button
                        type="button"
                        disabled={pdfBusyId === tst.id || availCount === 0}
                        onClick={() => void handleDownloadPdf(tst)}
                        className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#102544] hover:bg-[#EDF2FA] disabled:opacity-50 dark:border-[#24385C] dark:bg-[#122443] dark:text-white dark:hover:bg-[#16294B]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{pdfBusyId === tst.id ? 'PDF…' : 'Q&A PDF'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs lg:col-span-7 dark:border-[#24385C] dark:bg-[#122443]">
            <h2 className="font-display text-xl font-bold text-[#102544] dark:text-white">
              {t.exams.syllabusChecklist}
            </h2>
            <p className="mt-1 text-sm text-[#64748B] dark:text-[#9FB0C8]">{t.exams.syllabusNote}</p>

            <div className="mt-5 space-y-5">
              {selectedExam.subjectKeys.map((sk) => {
                const sub = SUBJECT_SYLLABI[sk];
                if (!sub) return null;
                return (
                  <div key={sk}>
                    <h3 className="font-semibold text-[#102544] dark:text-[#FACC15]">{sub.name}</h3>
                    <div className="mt-2 space-y-2">
                      {sub.topics.map((topic) => {
                        const key = `${selectedExam.id}|${sk}|${topic}`;
                        const checked = state.syllabusChecked.includes(key);
                        return (
                          <label key={key} className="flex cursor-pointer items-center gap-3 text-sm">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSyllabusKey(key)}
                              className="h-4 w-4 rounded accent-[#102544]"
                            />
                            <span
                              className={
                                checked
                                  ? 'text-[#64748B] line-through dark:text-[#9FB0C8]/60'
                                  : 'text-[#172033] dark:text-[#F1F5F9]'
                              }
                            >
                              {topic}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
              <h2 className="font-display text-xl font-bold text-[#102544] dark:text-white">
                {t.exams.roadmapTitle}
              </h2>
              <div className="mt-3 space-y-2.5">
                {EXAM_ROADMAP.map((step) => {
                  const key = `${selectedExam.id}|road|${step}`;
                  const checked = state.syllabusChecked.includes(key);
                  return (
                    <label key={key} className="flex cursor-pointer items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSyllabusKey(key)}
                        className="h-4 w-4 rounded accent-[#102544]"
                      />
                      <span
                        className={
                          checked
                            ? 'text-[#64748B] line-through dark:text-[#9FB0C8]/60'
                            : 'text-[#172033] dark:text-[#F1F5F9]'
                        }
                      >
                        {step}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
              <h2 className="font-display text-xl font-bold text-[#102544] dark:text-white">
                {t.exams.stagesTitle}
              </h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[#172033] dark:text-[#CBD5E1]">
                {selectedExam.stages.map((stage) => (
                  <li key={stage}>{stage}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
              <h2 className="font-display text-xl font-bold text-[#102544] dark:text-white">
                {t.exams.freeResourcesTitle}
              </h2>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link
                  to="/tests"
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-[#FACC15] px-4 text-sm font-bold text-[#102544] transition-colors hover:bg-[#EAB308]"
                >
                  {t.exams.quizzesAndMocks}
                </Link>
                <Link
                  to="/materials"
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-4 text-sm font-bold text-[#102544] transition-colors hover:bg-[#E2E8F0] dark:border-[#24385C] dark:bg-[#16294B] dark:text-white dark:hover:bg-[#1E355E]"
                >
                  {t.exams.studyMaterials}
                </Link>
                <Link
                  to="/courses"
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-4 text-sm font-bold text-[#102544] transition-colors hover:bg-[#E2E8F0] dark:border-[#24385C] dark:bg-[#16294B] dark:text-white dark:hover:bg-[#1E355E]"
                >
                  {t.exams.courses}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const filtered = EXAM_CATEGORIES.filter((e) => {
    const matchesGroup = groupFilter === 'All' || e.group === groupFilter;
    const matchesQuery =
      !query.trim() ||
      e.name.toLowerCase().includes(query.toLowerCase()) ||
      e.description.toLowerCase().includes(query.toLowerCase());
    return matchesGroup && matchesQuery;
  });

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-4 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => handleBack('/')}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#102544] transition-colors hover:bg-[#EDF2FA] dark:border-[#24385C] dark:bg-[#122443] dark:text-white dark:hover:bg-[#16294B]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>
      </div>
      <div className="rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="text-xs font-bold text-[#FACC15]">
              All India · West Bengal · Computer Knowledge
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              {t.exams.title}
            </h1>
            <p className="mt-1.5 text-sm text-[#CBD5E1]">{t.exams.subtitle}</p>
          </div>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.home.searchExamPlaceholder}
            aria-label={t.home.searchExamPlaceholder}
            className="h-11 w-full rounded-xl border border-[#24385C] bg-white px-3.5 text-sm text-[#172033] placeholder:text-[#64748B] focus:border-[#FACC15] focus:outline-none sm:h-10 sm:w-72"
          />
        </div>
      </div>

      <div className="no-scrollbar mt-5 flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white p-1 sm:inline-flex sm:flex-wrap dark:border-[#24385C] dark:bg-[#122443]">
        {[
          { id: 'All' as const, label: 'All' },
          { id: 'All India' as const, label: 'All India' },
          { id: 'State & WB' as const, label: 'West Bengal & State' },
          { id: 'Computer' as const, label: 'Computer' },
        ].map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setGroupFilter(chip.id)}
            className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors sm:min-h-[36px] sm:text-sm ${
              groupFilter === chip.id
                ? 'bg-[#102544] text-white dark:bg-[#FACC15] dark:text-[#102544]'
                : 'text-[#64748B] hover:bg-[#EDF2FA] hover:text-[#102544] dark:text-[#9FB0C8] dark:hover:bg-[#16294B] dark:hover:text-white'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {filtered.length === 0 ? (
          <EmptyState
            onReset={() => {
              setQuery('');
              setGroupFilter('All');
            }}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((exam) => {
              const pct = getProgressPct(exam.id);
              const linkedCount = publishedTests.filter((tst) =>
                (tst.examIds || []).includes(exam.id)
              ).length;
              return (
                <div
                  key={exam.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition-all hover:border-[#102544]/40 hover:shadow-md dark:border-[#24385C] dark:bg-[#122443] dark:hover:border-[#FACC15]/50"
                >
                  <div>
                    <DemoLabel text={`${exam.group === 'State & WB' ? 'West Bengal & State' : exam.group} · ${linkedCount} Live Sets`} />
                    <h2 className="mt-1.5 font-display text-xl font-bold text-[#102544] dark:text-white">
                      {exam.name}
                    </h2>
                    <p className="mt-1.5 text-sm text-[#64748B] dark:text-[#9FB0C8]">{exam.description}</p>
                    <div className="mt-3 flex flex-wrap gap-3 font-mono-num text-xs text-[#64748B] dark:text-[#9FB0C8]">
                      <span><strong className="text-[#172033] dark:text-white">{linkedCount}</strong> Live Tests</span>
                      <span>·</span>
                      <span><strong className="text-[#172033] dark:text-white">{exam.quizzesCount}</strong> {t.common.questionsCount}</span>
                      <span>·</span>
                      <span><strong className="text-[#172033] dark:text-white">{exam.pdfsCount}</strong> PDFs</span>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EDF2FA] dark:bg-[#16294B]">
                      <div className="h-full bg-[#102544] transition-[width] duration-200 dark:bg-[#FACC15]" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1.5 font-mono-num text-xs text-[#64748B] dark:text-[#9FB0C8]">
                      {t.exams.yourProgress}: {pct}%
                    </p>
                    <Link
                      to={`/exams/${exam.id}`}
                      className="mt-3 inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#FACC15] px-4 text-xs font-bold text-[#102544] transition-colors hover:bg-[#EAB308]"
                    >
                      {t.exams.openExam}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
