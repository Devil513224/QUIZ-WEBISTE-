import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Bookmark,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Flame,
  Gauge,
  HelpCircle,
  User,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { ACHIEVEMENT_BADGES } from '../data/demoData';

export const DashboardPage: React.FC = () => {
  const { state, t } = useApp();

  const bestWpm = useMemo(() => {
    if (state.typingHistory.length === 0) return 0;
    return Math.max(...state.typingHistory.map((item) => item.wpm));
  }, [state.typingHistory]);

  const studyStreak = useMemo(() => {
    return 3 + (state.testHistory.length > 0 ? 1 : 0) + (state.typingHistory.length > 0 ? 1 : 0);
  }, [state.testHistory.length, state.typingHistory.length]);

  const savedMaterialObjects = state.materials.filter((m) => state.savedMaterials.includes(m.id));
  const totalSavedItems =
    savedMaterialObjects.length +
    (state.bookmarkedQuestionIds || []).length +
    (state.favoriteVideos || []).length +
    (state.savedAffairIds || []).length +
    (state.savedJobIds || []).length;

  const performanceData = useMemo(() => {
    const baseline = [
      { label: 'Mon (Demo)', scorePct: 62 },
      { label: 'Tue (Demo)', scorePct: 70 },
      { label: 'Wed (Demo)', scorePct: 68 },
      { label: 'Thu (Demo)', scorePct: 78 },
    ];
    const localPoints = state.testHistory
      .slice(0, 4)
      .reverse()
      .map((item, idx) => ({
        label: item.testName.length > 12 ? `Test ${idx + 1}` : item.testName,
        scorePct: item.total > 0 ? Math.max(0, Math.round((item.score / item.total) * 100)) : 0,
      }));
    return [...baseline, ...localPoints];
  }, [state.testHistory]);

  const subjectChartData = useMemo(
    () =>
      Object.entries(state.planner.subjectProgress).map(([subject, pct]) => ({
        subject: subject.length > 14 ? `${subject.slice(0, 12)}…` : subject,
        progress: pct,
      })),
    [state.planner.subjectProgress]
  );

  const isDark = state.theme === 'dark';
  const gridColor = isDark ? '#24385C' : '#E2E8F0';
  const tickColor = isDark ? '#9FB0C8' : '#64748B';

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Navy Welcome Banner + Quick Links */}
      <div className="mb-8 rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="text-xs font-bold text-[#FACC15]">
              {t.common.demoOnly} · {state.profile.exam || 'Competitive Exams'}
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              Welcome back, {state.profile.name}
            </h1>
            <p className="mt-1 text-sm text-[#CBD5E1]">{t.dashboard.subtitle}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/tests?type=Mock+Test"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FACC15] px-4 text-xs font-bold text-[#102544] transition-colors hover:bg-[#EAB308] sm:text-sm"
            >
              <ClipboardCheck className="h-4 w-4" />
              <span>Mock Tests</span>
            </Link>
            <Link
              to="/tests?type=Daily+Quiz"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#24385C] bg-[#16294B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1B3A6B] sm:text-sm"
            >
              <HelpCircle className="h-4 w-4 text-[#FACC15]" />
              <span>Daily Quiz</span>
            </Link>
            <Link
              to="/materials"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#24385C] bg-[#16294B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1B3A6B] sm:text-sm"
            >
              <FileText className="h-4 w-4 text-[#FACC15]" />
              <span>Materials</span>
            </Link>
            <Link
              to="/saved"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#24385C] bg-[#16294B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1B3A6B] sm:text-sm"
            >
              <Bookmark className="h-4 w-4 text-[#FACC15]" />
              <span>Saved ({totalSavedItems})</span>
            </Link>
            <Link
              to="/account"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#24385C] bg-[#16294B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1B3A6B] sm:text-sm"
            >
              <User className="h-4 w-4 text-[#FACC15]" />
              <span>Account</span>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <Link
          to="/saved"
          className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs transition-colors hover:border-[#102544]/40 dark:border-[#24385C] dark:bg-[#122443] dark:hover:border-[#FACC15]/50"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
            <span>Saved Items</span>
            <Bookmark className="h-4 w-4 text-[#102544] dark:text-[#FACC15]" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-[#102544] dark:text-white">
            {totalSavedItems}
          </div>
        </Link>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
            <span>{t.dashboard.lessonsCompleted}</span>
            <CheckCircle2 className="h-4 w-4 text-[#16A36A]" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-[#102544] dark:text-white">
            {state.completedLessons.length}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
            <span>{t.dashboard.testsTaken}</span>
            <ClipboardCheck className="h-4 w-4 text-[#102544] dark:text-[#FACC15]" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-[#102544] dark:text-white">
            {state.testHistory.length}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
            <span>{t.dashboard.bestWpm}</span>
            <Gauge className="h-4 w-4 text-[#102544] dark:text-[#FACC15]" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-[#102544] dark:text-white">
            {bestWpm}
          </div>
        </div>

        <div className="col-span-2 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:col-span-1 dark:border-[#24385C] dark:bg-[#122443]">
          <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
            <span>{t.dashboard.studyStreak}</span>
            <Flame className="h-4 w-4 text-[#EAB308]" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-extrabold text-[#102544] dark:text-[#FACC15]">
            {t.dashboard.streakDays.replace('{days}', String(studyStreak))}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
          <h2 className="mb-4 font-display text-base font-bold text-[#102544] dark:text-white">
            {t.dashboard.perfChartTitle}
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={performanceData}>
                <defs>
                  <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={isDark ? '#FACC15' : '#102544'} stopOpacity={0.32} />
                    <stop offset="95%" stopColor={isDark ? '#FACC15' : '#102544'} stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fill: tickColor, fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#122443' : '#ffffff',
                    borderColor: gridColor,
                    color: isDark ? '#F1F5F9' : '#172033',
                    borderRadius: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="scorePct"
                  stroke={isDark ? '#FACC15' : '#102544'}
                  strokeWidth={2.5}
                  fill="url(#scoreFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
          <h2 className="mb-4 font-display text-base font-bold text-[#102544] dark:text-white">
            {t.dashboard.subjectChartTitle}
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="subject" tick={{ fill: tickColor, fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fill: tickColor, fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#122443' : '#ffffff',
                    borderColor: gridColor,
                    color: isDark ? '#F1F5F9' : '#172033',
                    borderRadius: 12,
                  }}
                />
                <Bar
                  dataKey="progress"
                  fill={isDark ? '#FACC15' : '#102544'}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Course Progress & Saved Materials */}
      <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#102544] dark:text-white">
              {t.dashboard.courseProgress}
            </h2>
            <Link to="/courses" className="text-xs font-bold text-[#102544] hover:underline dark:text-[#FACC15]">
              {t.common.viewAll}
            </Link>
          </div>
          <div className="space-y-4">
            {state.courses
              .filter((c) => c.published)
              .map((course) => {
                const done = course.lessons.filter((_, idx) =>
                  state.completedLessons.includes(`${course.id}-${idx}`)
                ).length;
                const pct = course.lessons.length
                  ? Math.round((done / course.lessons.length) * 100)
                  : 0;
              return (
                <div key={course.id}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <Link
                      to={`/courses/${course.id}`}
                      className="font-semibold text-[#172033] hover:underline dark:text-white"
                    >
                      {course.title}
                    </Link>
                    <span className="font-mono-num text-xs font-bold text-[#64748B] dark:text-[#9FB0C8]">
                      {done}/{course.lessons.length} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#EDF2FA] dark:bg-[#16294B]">
                    <div
                      className="h-full bg-[#102544] transition-all dark:bg-[#FACC15]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#102544] dark:text-white">
              {t.dashboard.savedMaterials}
            </h2>
            <Link to="/saved" className="text-xs font-bold text-[#102544] hover:underline dark:text-[#FACC15]">
              Open All Saved ({totalSavedItems})
            </Link>
          </div>
          {savedMaterialObjects.length === 0 ? (
            <div className="space-y-2">
              <p className="text-sm text-[#64748B] dark:text-[#9FB0C8]">{t.dashboard.noSaved}</p>
              <Link
                to="/saved"
                className="inline-block text-xs font-bold text-[#102544] hover:underline dark:text-[#FACC15]"
              >
                View saved questions, videos &amp; alerts →
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[#E2E8F0] dark:divide-[#24385C]">
              {savedMaterialObjects.map((mat) => (
                <li key={mat.id} className="flex items-center justify-between py-2.5 text-sm">
                  <Link
                    to="/saved"
                    className="font-medium text-[#172033] hover:text-[#102544] hover:underline dark:text-white dark:hover:text-[#FACC15]"
                  >
                    {mat.title}
                  </Link>
                  <span className="font-mono-num text-xs text-[#64748B] dark:text-[#9FB0C8]">
                    {mat.pages} {t.common.pages}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recent Test Attempts & Typing History */}
      <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
          <h2 className="mb-4 font-display text-lg font-bold text-[#102544] dark:text-white">
            {t.dashboard.recentTests}
          </h2>
          {state.testHistory.length === 0 ? (
            <p className="text-sm text-[#64748B] dark:text-[#9FB0C8]">{t.dashboard.noTestsYet}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] text-xs text-[#64748B] dark:border-[#24385C] dark:text-[#9FB0C8]">
                  <tr>
                    <th className="py-2 pr-3">{t.nav.quizzes}</th>
                    <th className="py-2 pr-3 text-right">{t.tests.score}</th>
                    <th className="py-2 text-right">{t.tests.accuracy}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#24385C]">
                  {state.testHistory.slice(0, 5).map((attempt) => (
                    <tr key={attempt.id}>
                      <td className="py-2.5 pr-3 font-medium text-[#172033] dark:text-white">
                        {attempt.testName}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-[#102544] dark:text-[#FACC15]">
                        {attempt.score}/{attempt.total}
                      </td>
                      <td className="py-2.5 text-right font-mono-num text-[#64748B] dark:text-[#9FB0C8]">
                        {attempt.accuracy}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
          <h2 className="mb-4 font-display text-lg font-bold text-[#102544] dark:text-white">
            {t.dashboard.recentTyping}
          </h2>
          {state.typingHistory.length === 0 ? (
            <p className="text-sm text-[#64748B] dark:text-[#9FB0C8]">{t.hub.noAttempts}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] text-xs text-[#64748B] dark:border-[#24385C] dark:text-[#9FB0C8]">
                  <tr>
                    <th className="py-2 pr-3">{t.hub.language}</th>
                    <th className="py-2 pr-3 text-right">{t.hub.wpm}</th>
                    <th className="py-2 text-right">{t.tests.accuracy}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#24385C]">
                  {state.typingHistory.slice(-5).reverse().map((attempt) => (
                    <tr key={attempt.id}>
                      <td className="py-2.5 pr-3 font-medium text-[#172033] dark:text-white">
                        {attempt.language}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-[#102544] dark:text-[#FACC15]">
                        {attempt.wpm}
                      </td>
                      <td className="py-2.5 text-right font-mono-num text-[#64748B] dark:text-[#9FB0C8]">
                        {attempt.accuracy}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Achievements */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
        <div className="mb-3 flex items-center gap-2">
          <Award className="h-5 w-5 text-[#EAB308]" />
          <h2 className="font-display text-lg font-bold text-[#102544] dark:text-white">
            {t.dashboard.achievementsTitle}
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {ACHIEVEMENT_BADGES.map((badge) => (
            <div
              key={badge}
              className="rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] p-3 text-sm font-bold text-[#102544] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#FACC15]"
            >
              {badge}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
