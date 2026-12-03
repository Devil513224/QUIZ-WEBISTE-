import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, CheckCircle2, PlayCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DemoLabel } from '../components/CommonUI';

export const CoursesPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const { state, t, toggleLesson } = useApp();
  const [selectedLessonIdx, setSelectedLessonIdx] = useState(0);

  const publishedCourses = state.courses.filter((c) => c.published);

  const getCourseProgress = (courseId: string, lessonCount: number) => {
    if (!lessonCount) return 0;
    const completed = Array.from({ length: lessonCount }).filter((_, idx) =>
      state.completedLessons.includes(`${courseId}-${idx}`)
    ).length;
    return Math.round((completed / lessonCount) * 100);
  };

  const selectedCourse = id ? publishedCourses.find((c) => c.id === id) : null;

  if (selectedCourse) {
    const pct = getCourseProgress(selectedCourse.id, selectedCourse.lessons.length);
    const activeLessonTitle = selectedCourse.lessons[selectedLessonIdx] || selectedCourse.lessons[0];

    return (
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/courses"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#102544] transition-colors hover:bg-[#EDF2FA] dark:border-[#24385C] dark:bg-[#122443] dark:text-white dark:hover:bg-[#16294B]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t.hub.allCourses}</span>
        </Link>

        <div className="mt-4 rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-white shadow-sm sm:p-8">
          <DemoLabel />
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            {selectedCourse.title}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#CBD5E1]">{selectedCourse.description}</p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Video Player Layout */}
          <div className="lg:col-span-7">
            <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-center text-white shadow-sm">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FACC15]/15 text-[#FACC15]">
                <PlayCircle className="h-10 w-10" />
              </div>
              <div className="mt-4 text-xs font-bold uppercase tracking-wider text-[#FACC15]">
                {t.hub.videoDemoTitle}
              </div>
              <div className="mt-1 font-display text-xl font-bold">{activeLessonTitle}</div>
              <p className="mt-2 max-w-md text-xs text-[#CBD5E1]">{t.hub.videoDemoSub}</p>
            </div>
          </div>

          {/* Lesson Checklist */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs lg:col-span-5 dark:border-[#24385C] dark:bg-[#122443]">
            <div className="flex items-center justify-between text-sm font-bold text-[#102544] dark:text-white">
              <span>{t.hub.lessonsTitle}</span>
              <span className="font-mono-num text-[#102544] dark:text-[#FACC15]">
                {t.hub.completePct.replace('{pct}', String(pct))}
              </span>
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#EDF2FA] dark:bg-[#0B1730]">
              <div
                className="h-full bg-[#FACC15] transition-[width] duration-200"
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="mt-4 divide-y divide-[#E2E8F0] dark:divide-[#24385C]">
              {selectedCourse.lessons.map((lesson, idx) => {
                const key = `${selectedCourse.id}-${idx}`;
                const done = state.completedLessons.includes(key);
                const isActive = selectedLessonIdx === idx;
                return (
                  <div key={key} className="flex items-center justify-between gap-3 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedLessonIdx(idx)}
                      className={`flex flex-1 items-center gap-2 text-left text-sm transition-colors ${
                        isActive
                          ? 'font-bold text-[#102544] dark:text-[#FACC15]'
                          : 'font-medium text-[#172033] hover:text-[#102544] dark:text-[#F1F5F9] dark:hover:text-white'
                      }`}
                    >
                      {done && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A36A]" />}
                      <span>{lesson}</span>
                    </button>
                    <input
                      type="checkbox"
                      aria-label={`Mark ${lesson} complete`}
                      checked={done}
                      onChange={() => toggleLesson(key)}
                      className="h-4 w-4 shrink-0 cursor-pointer rounded accent-[#102544]"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-white shadow-sm sm:p-8">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FACC15]">
          <BookOpen className="h-4 w-4" />
          <span>Structured Learning</span>
        </div>
        <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight">
          {t.hub.coursesTitle}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#CBD5E1]">{t.hub.coursesSub}</p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
        {publishedCourses.map((course) => {
          const pct = getCourseProgress(course.id, course.lessons.length);
          return (
            <div
              key={course.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition-colors hover:border-[#102544]/40 dark:border-[#24385C] dark:bg-[#122443] dark:hover:border-[#FACC15]/40"
            >
              <div>
                <DemoLabel />
                <h2 className="mt-2 font-display text-xl font-bold text-[#102544] dark:text-white">
                  {course.title}
                </h2>
                <p className="mt-2 text-sm text-[#64748B] dark:text-[#9FB0C8]">
                  {course.description}
                </p>
              </div>

              <div className="mt-5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#EDF2FA] dark:bg-[#0B1730]">
                  <div className="h-full bg-[#FACC15]" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-2 font-mono-num text-xs text-[#64748B] dark:text-[#9FB0C8]">
                  {t.hub.completePct.replace('{pct}', String(pct))} · {course.lessons.length}{' '}
                  {t.common.lessons}
                </p>
                <Link
                  to={`/courses/${course.id}`}
                  className="mt-3 inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#FACC15] px-4 text-xs font-bold text-[#102544] transition-colors hover:bg-[#EAB308]"
                >
                  {pct > 0 ? t.hub.continueCourse : t.hub.startCourse}
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
