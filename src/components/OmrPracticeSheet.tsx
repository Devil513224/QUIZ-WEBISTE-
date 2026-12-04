import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Eraser,
  FileText,
  Lock,
  LockOpen,
  RotateCcw,
  Star,
} from 'lucide-react';
import { type QuestionItem } from '../data/demoData';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

export interface OmrQuestionExamProps {
  mode: 'exam';
  title: string;
  subtitle: string;
  candidateName: string;
  questions: QuestionItem[];
  answers: Record<number, number>;
  onSelectAnswer: (qIdx: number, optIdx: number) => void;
  onClearAnswer: (qIdx: number) => void;
  secondsLeft: number;
  negativeMarking: number;
  pdfBusy?: boolean;
  bookmarkedIds?: string[];
  onToggleBookmark?: (questionId: string) => void;
  onDownloadPdf?: () => void;
  onRequestSubmit: () => void;
}

export interface OmrBlankSheetProps {
  mode: 'blank';
  title: string;
  candidateName: string;
  totalQuestions: number;
  optionCount: 4 | 5;
  minutes: number;
  negativeMarking: number;
  onSaveResult: (summary: {
    score: number;
    total: number;
    correct: number;
    incorrect: number;
    unanswered: number;
    accuracy: number;
    timeUsedSec: number;
  }) => void;
  onExit: () => void;
}

type OmrPracticeSheetProps = OmrQuestionExamProps | OmrBlankSheetProps;

const formatClock = (sec: number) => {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

export const OmrPracticeSheet: React.FC<OmrPracticeSheetProps> = (props) => {
  const [penLocked, setPenLocked] = useState(false);
  const [mobileTab, setMobileTab] = useState<'paper' | 'omr'>('paper');

  // Blank OMR standalone state
  const [blankAnswers, setBlankAnswers] = useState<Record<number, number>>({});
  const [blankAnswerKey, setBlankAnswerKey] = useState<Record<number, number>>({});
  const [blankSecondsLeft, setBlankSecondsLeft] = useState<number>(
    props.mode === 'blank' ? props.minutes * 60 : 0
  );
  const [blankSubmitted, setBlankSubmitted] = useState(false);
  const [blankSaved, setBlankSaved] = useState(false);

  useEffect(() => {
    if (props.mode !== 'blank' || blankSubmitted) return;
    const timer = window.setInterval(() => {
      setBlankSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setBlankSubmitted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [props.mode, blankSubmitted]);

  const letters = useMemo(() => {
    const count = props.mode === 'blank' ? props.optionCount : 4;
    return OPTION_LETTERS.slice(0, count);
  }, [props.mode]);

  if (props.mode === 'blank') {
    const total = props.totalQuestions;
    const filledCount = Object.keys(blankAnswers).length;
    const blankTimeUsed = Math.max(1, props.minutes * 60 - Math.max(0, blankSecondsLeft));

    let evalCorrect = 0;
    let evalIncorrect = 0;
    let evalUnchecked = 0;
    for (let i = 0; i < total; i += 1) {
      const chosen = blankAnswers[i];
      const key = blankAnswerKey[i];
      if (chosen === undefined) continue;
      if (key === undefined) {
        evalUnchecked += 1;
      } else if (chosen === key) {
        evalCorrect += 1;
      } else {
        evalIncorrect += 1;
      }
    }
    const evalUnanswered = total - filledCount;
    const evalChecked = evalCorrect + evalIncorrect;
    const evalScore = Number((evalCorrect - evalIncorrect * props.negativeMarking).toFixed(2));
    const evalAccuracy = evalChecked > 0 ? Math.round((evalCorrect / evalChecked) * 100) : 0;

    const handleBlankBubble = (idx: number, oIdx: number) => {
      if (blankSubmitted) return;
      if (penLocked && blankAnswers[idx] !== undefined) return;
      setBlankAnswers((prev) => {
        if (prev[idx] === oIdx && !penLocked) {
          const copy = { ...prev };
          delete copy[idx];
          return copy;
        }
        return { ...prev, [idx]: oIdx };
      });
    };

    const chunkSize = 10;
    const groups: number[][] = [];
    for (let start = 0; start < total; start += chunkSize) {
      const block: number[] = [];
      for (let i = start; i < Math.min(total, start + chunkSize); i += 1) {
        block.push(i);
      }
      groups.push(block);
    }

    return (
      <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
        {/* Top Navy Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1B3A6B] bg-[#102544] px-4 py-3.5 text-white shadow-xs sm:px-6">
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#FACC15]">
              Offline OMR Sheet Practice · {total} Questions · {props.optionCount} Options (A–
              {letters[letters.length - 1]})
            </div>
            <h1 className="mt-0.5 truncate font-display text-lg font-extrabold sm:text-xl">
              {props.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-[#24385C] bg-[#0B1730] px-3 py-2 font-mono-num text-sm">
              <Clock className="h-4 w-4 text-[#FACC15]" />
              <strong className={blankSecondsLeft <= 60 ? 'text-[#E5484D]' : 'text-[#FACC15]'}>
                {formatClock(blankSecondsLeft)}
              </strong>
            </div>

            {!blankSubmitted && (
              <button
                type="button"
                onClick={() => setPenLocked((p) => !p)}
                aria-pressed={penLocked}
                className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                  penLocked
                    ? 'border-[#FACC15] bg-[#FACC15] text-[#102544]'
                    : 'border-[#24385C] bg-[#16294B] text-white hover:bg-[#1B3A6B]'
                }`}
              >
                {penLocked ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
                <span>{penLocked ? 'Pen Lock: ON' : 'Pen Lock: OFF'}</span>
              </button>
            )}

            {!blankSubmitted ? (
              <button
                type="button"
                onClick={() => setBlankSubmitted(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#16A36A] px-4 text-xs font-extrabold text-white hover:bg-emerald-700 sm:text-sm"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Submit OMR</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={props.onExit}
                className="inline-flex h-10 items-center rounded-xl border border-[#24385C] bg-[#16294B] px-4 text-xs font-bold text-white hover:bg-[#1B3A6B]"
              >
                Back to Tests
              </button>
            )}
          </div>
        </div>

        {/* Summary & Answer Key Checker when submitted */}
        {blankSubmitted && (
          <div className="mt-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
            <div className="flex flex-col justify-between gap-3 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center dark:border-[#24385C]">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#102544] dark:text-white">
                  OMR Answer Key Self-Check
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#9FB0C8]">
                  Tap the official answer key letter on any row below to score your OMR bubbles.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBlankSubmitted(false);
                    setBlankSaved(false);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-3 text-xs font-bold text-[#102544] hover:bg-[#E2E8F0] dark:border-[#24385C] dark:bg-[#16294B] dark:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Resume Filling</span>
                </button>
                <button
                  type="button"
                  disabled={blankSaved || evalChecked === 0}
                  onClick={() => {
                    props.onSaveResult({
                      score: evalScore,
                      total,
                      correct: evalCorrect,
                      incorrect: evalIncorrect,
                      unanswered: evalUnanswered,
                      accuracy: evalAccuracy,
                      timeUsedSec: blankTimeUsed,
                    });
                    setBlankSaved(true);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FACC15] px-4 text-xs font-extrabold text-[#102544] hover:bg-[#EAB308] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{blankSaved ? 'Saved to History' : 'Save Score to History'}</span>
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                { label: 'Checked Score', value: `${evalScore} / ${total}`, tone: 'text-[#102544] dark:text-[#FACC15]' },
                { label: 'Correct', value: String(evalCorrect), tone: 'text-[#16A36A]' },
                { label: 'Incorrect', value: String(evalIncorrect), tone: 'text-[#E5484D]' },
                { label: 'Unchecked / Left', value: `${evalUnchecked} / ${evalUnanswered}`, tone: 'text-[#64748B] dark:text-[#9FB0C8]' },
                { label: 'Accuracy', value: `${evalAccuracy}%`, tone: 'text-[#102544] dark:text-white' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#24385C] dark:bg-[#0B1730]"
                >
                  <div className={`font-mono-num text-lg font-extrabold ${stat.tone}`}>{stat.value}</div>
                  <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Authentic Multi-Column OMR Paper Grid */}
        <div className="mt-5 rounded-2xl border border-[#E2E8F0] bg-[#FFFDF7] p-4 shadow-xs sm:p-6 dark:border-[#24385C] dark:bg-[#0B1730]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#CBD5E1] pb-3 text-xs dark:border-[#24385C]">
            <div className="font-semibold text-[#102544] dark:text-white">
              Candidate: <span className="font-bold">{props.candidateName}</span> · Marking: +1 /{' '}
              <span className="font-mono-num">
                {props.negativeMarking > 0 ? `-${props.negativeMarking}` : '0'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 font-mono-num text-[#64748B] dark:text-[#9FB0C8]">
              <span>
                Filled: <strong className="text-[#102544] dark:text-[#FACC15]">{filledCount}</strong> / {total}
              </span>
              {!blankSubmitted && (
                <button
                  type="button"
                  onClick={() => setBlankAnswers({})}
                  className="inline-flex items-center gap-1 font-sans text-xs font-bold text-[#E5484D] hover:underline"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  <span>Reset Sheet</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {groups.map((indices) => {
              const firstNum = indices[0] + 1;
              const lastNum = indices[indices.length - 1] + 1;
              return (
                <div
                  key={firstNum}
                  className="rounded-xl border border-[#CBD5E1] bg-white p-3 dark:border-[#24385C] dark:bg-[#122443]"
                >
                  <div className="mb-2 flex items-center justify-between border-b border-[#E2E8F0] pb-1.5 text-[11px] font-bold text-[#64748B] dark:border-[#24385C] dark:text-[#9FB0C8]">
                    <span>
                      Q {String(firstNum).padStart(2, '0')} – {String(lastNum).padStart(2, '0')}
                    </span>
                    <span>{blankSubmitted ? 'Your Bubble · Key' : 'Darken One Bubble'}</span>
                  </div>
                  <div className="space-y-1.5">
                    {indices.map((qIdx) => {
                      const chosen = blankAnswers[qIdx];
                      const keyAns = blankAnswerKey[qIdx];
                      return (
                        <div
                          key={qIdx}
                          className="flex items-center justify-between gap-2 rounded-lg px-1.5 py-1 hover:bg-[#F8FAFC] dark:hover:bg-[#0B1730]"
                        >
                          <span className="w-7 font-mono-num text-xs font-bold text-[#102544] dark:text-[#CBD5E1]">
                            {String(qIdx + 1).padStart(2, '0')}
                          </span>
                          <div className="flex items-center gap-2">
                            {letters.map((ltr, oIdx) => {
                              const isChosen = chosen === oIdx;
                              const isKey = blankSubmitted && keyAns === oIdx;
                              let cls =
                                'border-[#94A3B8] bg-white text-[#475569] hover:border-[#102544] dark:border-[#334155] dark:bg-[#0B1730] dark:text-[#9FB0C8]';
                              if (blankSubmitted && keyAns !== undefined) {
                                if (isKey && isChosen) {
                                  cls = 'border-[#16A36A] bg-[#16A36A] text-white';
                                } else if (isChosen && !isKey) {
                                  cls = 'border-[#E5484D] bg-[#E5484D] text-white';
                                } else if (isKey) {
                                  cls = 'border-[#16A36A] bg-emerald-100 text-[#16A36A] dark:bg-emerald-950/60 dark:text-emerald-300';
                                }
                              } else if (isChosen) {
                                cls =
                                  'border-[#102544] bg-[#102544] text-[#FACC15] shadow-xs dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#102544]';
                              }
                              return (
                                <button
                                  key={ltr}
                                  type="button"
                                  disabled={blankSubmitted || (penLocked && chosen !== undefined)}
                                  onClick={() => handleBlankBubble(qIdx, oIdx)}
                                  aria-label={`Question ${qIdx + 1} option ${ltr}`}
                                  className={`grid h-8 w-8 place-items-center rounded-full border-2 font-mono-num text-xs font-extrabold transition-transform active:scale-95 ${cls}`}
                                >
                                  {ltr}
                                </button>
                              );
                            })}
                          </div>

                          {blankSubmitted ? (
                            <div className="flex items-center gap-1 border-l border-[#E2E8F0] pl-2 dark:border-[#24385C]">
                              {letters.map((ltr, oIdx) => {
                                const activeKey = keyAns === oIdx;
                                return (
                                  <button
                                    key={ltr}
                                    type="button"
                                    onClick={() =>
                                      setBlankAnswerKey((prev) => {
                                        if (prev[qIdx] === oIdx) {
                                          const copy = { ...prev };
                                          delete copy[qIdx];
                                          return copy;
                                        }
                                        return { ...prev, [qIdx]: oIdx };
                                      })
                                    }
                                    title={`Set Answer Key for Q${qIdx + 1} = ${ltr}`}
                                    className={`grid h-6 w-6 place-items-center rounded font-mono-num text-[10px] font-bold ${
                                      activeKey
                                        ? 'bg-[#16A36A] text-white'
                                        : 'bg-[#EDF2FA] text-[#64748B] hover:bg-[#E2E8F0] dark:bg-[#0B1730] dark:text-[#9FB0C8]'
                                    }`}
                                  >
                                    {ltr}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={chosen === undefined || penLocked}
                              onClick={() =>
                                setBlankAnswers((prev) => {
                                  const copy = { ...prev };
                                  delete copy[qIdx];
                                  return copy;
                                })
                              }
                              aria-label={`Clear row ${qIdx + 1}`}
                              className="text-xs font-bold text-[#94A3B8] hover:text-[#E5484D] disabled:opacity-25"
                            >
                              ×
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Test-Linked Digital OMR Mode
  const {
    title,
    subtitle,
    candidateName,
    questions,
    answers,
    onSelectAnswer,
    onClearAnswer,
    secondsLeft,
    negativeMarking,
    pdfBusy,
    bookmarkedIds,
    onToggleBookmark,
    onDownloadPdf,
    onRequestSubmit,
  } = props;

  const filledCount = Object.keys(answers).length;

  const handleInkBubble = (qIdx: number, oIdx: number) => {
    const existing = answers[qIdx];
    if (penLocked && existing !== undefined) return;
    if (existing === oIdx && !penLocked) {
      onClearAnswer(qIdx);
      return;
    }
    onSelectAnswer(qIdx, oIdx);
  };

  return (
    <div className="mx-auto max-w-[1280px] px-3 py-4 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-8">
      {/* Top OMR Exam Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#1B3A6B] bg-[#102544] px-4 py-3 text-white shadow-sm sm:px-5">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[11px] font-bold text-[#FACC15] sm:text-xs">
            OMR Sheet Mode · {subtitle} · Filled {filledCount} / {questions.length}
          </div>
          <div className="truncate font-display text-sm font-bold sm:text-lg">{title}</div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-[#24385C] bg-[#0B1730] px-3 py-2 font-mono-num text-xs sm:text-sm">
            <Clock className="h-4 w-4 text-[#FACC15]" />
            <strong className={secondsLeft <= 60 ? 'text-[#E5484D]' : 'text-[#FACC15]'}>
              {formatClock(secondsLeft)}
            </strong>
          </div>

          <button
            type="button"
            onClick={() => setPenLocked((p) => !p)}
            aria-pressed={penLocked}
            title="Lock filled bubbles like ballpoint pen OMR"
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
              penLocked
                ? 'border-[#FACC15] bg-[#FACC15] text-[#102544]'
                : 'border-[#24385C] bg-[#16294B] text-white hover:bg-[#1B3A6B]'
            }`}
          >
            {penLocked ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{penLocked ? 'Pen Lock: ON' : 'Pen Lock: OFF'}</span>
          </button>

          {onDownloadPdf && (
            <button
              type="button"
              disabled={pdfBusy}
              onClick={onDownloadPdf}
              className="hidden h-10 items-center gap-1.5 rounded-xl border border-[#24385C] bg-[#16294B] px-3 text-xs font-bold text-white hover:bg-[#1B3A6B] disabled:opacity-50 md:inline-flex"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{pdfBusy ? 'PDF…' : 'Question PDF'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRequestSubmit}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#16A36A] px-4 text-xs font-extrabold text-white hover:bg-emerald-700 sm:text-sm"
          >
            Submit OMR
          </button>
        </div>
      </div>

      {/* Mobile View Switcher (Paper vs OMR Sheet) */}
      <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-[#E2E8F0] bg-white p-1 lg:hidden dark:border-[#24385C] dark:bg-[#122443]">
        <button
          type="button"
          onClick={() => setMobileTab('paper')}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
            mobileTab === 'paper'
              ? 'bg-[#102544] text-white dark:bg-[#FACC15] dark:text-[#102544]'
              : 'text-[#64748B] dark:text-[#9FB0C8]'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Question Paper ({questions.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('omr')}
          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
            mobileTab === 'omr'
              ? 'bg-[#102544] text-white dark:bg-[#FACC15] dark:text-[#102544]'
              : 'text-[#64748B] dark:text-[#9FB0C8]'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>
            OMR Sheet ({filledCount}/{questions.length})
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Printable-style Numbered Question Paper */}
        <div
          className={`space-y-4 lg:col-span-7 ${
            mobileTab === 'paper' ? 'block' : 'hidden lg:block'
          }`}
        >
          {questions.map((q, qIdx) => {
            const chosen = answers[qIdx];
            return (
              <div
                key={`${q.id}-${qIdx}`}
                id={`omr-q-${qIdx}`}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5 dark:border-[#24385C] dark:bg-[#122443]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                  <span>
                    Question <strong className="font-mono-num text-[#102544] dark:text-[#FACC15]">{qIdx + 1}</strong> · {q.subjectName}
                  </span>
                  <div className="flex items-center gap-2.5">
                    {onToggleBookmark && (
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(q.id)}
                        aria-label={bookmarkedIds?.includes(q.id) ? 'Remove bookmark' : 'Bookmark question'}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold transition-colors ${
                          bookmarkedIds?.includes(q.id)
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-[#FACC15]'
                            : 'bg-[#F4F7FC] text-[#64748B] hover:text-[#102544] dark:bg-[#0B1730] dark:text-[#9FB0C8] dark:hover:text-white'
                        }`}
                      >
                        <Star
                          className={`h-3 w-3 ${bookmarkedIds?.includes(q.id) ? 'fill-current' : ''}`}
                        />
                        <span>{bookmarkedIds?.includes(q.id) ? 'Saved' : 'Save'}</span>
                      </button>
                    )}
                    <span className="font-mono-num">
                      {chosen !== undefined ? `Bubbled: ${OPTION_LETTERS[chosen]}` : 'Unattempted'}
                    </span>
                  </div>
                </div>
                <h2 className="mt-2 text-sm font-bold leading-relaxed text-[#172033] sm:text-base dark:text-white">
                  {q.question}
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {q.options.map((opt, oIdx) => {
                    const selected = chosen === oIdx;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={penLocked && chosen !== undefined}
                        onClick={() => handleInkBubble(qIdx, oIdx)}
                        className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition-colors sm:text-sm ${
                          selected
                            ? 'border-[#102544] bg-[#EDF2FA] font-semibold text-[#102544] dark:border-[#FACC15] dark:bg-[#16294B] dark:text-white'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#172033] hover:border-[#102544]/40 dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#CBD5E1]'
                        }`}
                      >
                        <span
                          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full font-mono-num text-[11px] font-bold ${
                            selected
                              ? 'bg-[#102544] text-[#FACC15] dark:bg-[#FACC15] dark:text-[#102544]'
                              : 'bg-white text-[#102544] dark:bg-[#122443] dark:text-[#CBD5E1]'
                          }`}
                        >
                          {OPTION_LETTERS[oIdx]}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Sticky Authentic OMR Bubble Sheet */}
        <aside
          className={`rounded-2xl border border-[#CBD5E1] bg-[#FFFDF7] p-4 shadow-sm lg:sticky lg:top-20 lg:col-span-5 sm:p-5 dark:border-[#24385C] dark:bg-[#0B1730] ${
            mobileTab === 'omr' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="border-b border-dashed border-[#CBD5E1] pb-3 dark:border-[#24385C]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-[#102544] dark:text-white">
                OMR Answer Sheet
              </h3>
              <span className="font-mono-num text-xs font-bold text-[#102544] dark:text-[#FACC15]">
                {filledCount} / {questions.length} filled
              </span>
            </div>
            <p className="mt-1 text-xs text-[#64748B] dark:text-[#9FB0C8]">
              Candidate: {candidateName} · Marking: +1 /{' '}
              <span className="font-mono-num">
                {negativeMarking > 0 ? `-${negativeMarking}` : '0'}
              </span>
            </p>
          </div>

          <div className="mt-3 max-h-[62vh] space-y-1.5 overflow-y-auto pr-1">
            {questions.map((q, qIdx) => {
              const chosen = answers[qIdx];
              const optLen = Math.min(4, q.options.length);
              return (
                <div
                  key={`${q.id}-omr-${qIdx}`}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 transition-colors ${
                    chosen !== undefined
                      ? 'border-[#102544]/20 bg-white dark:border-[#FACC15]/25 dark:bg-[#122443]'
                      : 'border-transparent bg-white/70 dark:bg-[#122443]/60'
                  }`}
                >
                  <a
                    href={`#omr-q-${qIdx}`}
                    onClick={() => setMobileTab('paper')}
                    className="w-9 font-mono-num text-xs font-extrabold text-[#102544] hover:underline dark:text-[#CBD5E1]"
                    title={`Jump to Question ${qIdx + 1}`}
                  >
                    Q{String(qIdx + 1).padStart(2, '0')}
                  </a>

                  <div className="flex items-center gap-2.5">
                    {OPTION_LETTERS.slice(0, optLen).map((ltr, oIdx) => {
                      const isChosen = chosen === oIdx;
                      return (
                        <button
                          key={ltr}
                          type="button"
                          disabled={penLocked && chosen !== undefined}
                          onClick={() => handleInkBubble(qIdx, oIdx)}
                          aria-label={`OMR Q${qIdx + 1} option ${ltr}`}
                          className={`grid h-9 w-9 place-items-center rounded-full border-2 font-mono-num text-xs font-extrabold transition-transform active:scale-95 sm:h-8 sm:w-8 ${
                            isChosen
                              ? 'border-[#102544] bg-[#102544] text-[#FACC15] shadow-xs dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#102544]'
                              : 'border-[#94A3B8] bg-white text-[#475569] hover:border-[#102544] dark:border-[#334155] dark:bg-[#0B1730] dark:text-[#9FB0C8]'
                          }`}
                        >
                          {ltr}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={chosen === undefined || penLocked}
                    onClick={() => onClearAnswer(qIdx)}
                    aria-label={`Clear Q${qIdx + 1}`}
                    className="grid h-7 w-7 place-items-center rounded-lg text-xs font-bold text-[#94A3B8] hover:bg-[#FEE2E2] hover:text-[#E5484D] disabled:opacity-20 dark:hover:bg-red-950/40"
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-4 border-t border-[#E2E8F0] pt-3 dark:border-[#24385C]">
            <button
              type="button"
              onClick={onRequestSubmit}
              className="h-11 w-full rounded-xl bg-[#102544] text-sm font-bold text-white transition-colors hover:bg-[#1B3A6B] dark:bg-[#FACC15] dark:text-[#102544] dark:hover:bg-[#EAB308]"
            >
              Submit OMR Answer Sheet
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
