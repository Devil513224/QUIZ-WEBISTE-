import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Flame,
  LogIn,
  Play,
  Plus,
  RefreshCw,
  Share2,
  Swords,
  Trophy,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, isFirebaseConfigured } from '../firebase';
import type { QuestionItem, QuestionLanguage } from '../data/demoData';

type BattleMode = '1v1' | 'group';
type BattleSubject = 'all' | 'gk' | 'cs';
type BattleLang = 'All' | QuestionLanguage;
type BattleStatus = 'waiting' | 'active' | 'finished';

interface BattleRoomDoc {
  id: string;
  code: string;
  title: string;
  mode: BattleMode;
  hostUid: string;
  hostName: string;
  subjectKey: BattleSubject;
  language: BattleLang;
  questionIds: string[];
  questionCount: number;
  secondsPerQuestion: number;
  maxPlayers: number;
  status: BattleStatus;
  startedAtMs: number;
}

interface PlayerAnswerRecord {
  selectedIndex: number;
  correct: boolean;
  points: number;
  timeUsedMs: number;
}

interface BattlePlayerDoc {
  uid: string;
  roomId: string;
  displayName: string;
  isHost: boolean;
  score: number;
  correctCount: number;
  answeredCount: number;
  answers: Record<string, PlayerAnswerRecord>;
  finished: boolean;
  joinedAtMs: number;
}

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += ROOM_CODE_CHARS.charAt(Math.floor(Math.random() * ROOM_CODE_CHARS.length));
  }
  return code;
}

function shuffleIds(items: QuestionItem[]): QuestionItem[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function extractTsMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'object' && value !== null && 'toMillis' in value) {
    const fn = (value as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  return 0;
}

function isPermissionError(err: unknown): boolean {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err);
  return (
    code === 'permission-denied' ||
    msg.includes('permission-denied') ||
    msg.includes('Missing or insufficient permissions')
  );
}

export const BattlePage: React.FC = () => {
  const { roomCode: rawRouteCode } = useParams<{ roomCode?: string }>();
  const navigate = useNavigate();
  const { state, authReady, firebaseUser, showToast, addTestAttempt } = useApp();

  const activeRoomCode = useMemo(() => {
    const cleaned = (rawRouteCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return cleaned.length === 6 ? cleaned : '';
  }, [rawRouteCode]);

  // Lobby creation state
  const [roomTitle, setRoomTitle] = useState('Live GK & CS Battle');
  const [mode, setMode] = useState<BattleMode>('1v1');
  const [subjectKey, setSubjectKey] = useState<BattleSubject>('all');
  const [langFilter, setLangFilter] = useState<BattleLang>('All');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [secondsPerQ, setSecondsPerQ] = useState<number>(20);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [joiningRoom, setJoiningRoom] = useState(false);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [recentHostedRooms, setRecentHostedRooms] = useState<BattleRoomDoc[]>([]);
  const [rulesPending, setRulesPending] = useState(false);
  const [rulesRetryTick, setRulesRetryTick] = useState(0);

  // Active room state
  const [room, setRoom] = useState<BattleRoomDoc | null>(null);
  const [roomLoading, setRoomLoading] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [players, setPlayers] = useState<BattlePlayerDoc[]>([]);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Live question state
  const [curIdx, setCurIdx] = useState(0);
  const [qSecondsLeft, setQSecondsLeft] = useState(20);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [lockedForQuestion, setLockedForQuestion] = useState(false);
  const [showReview, setShowReview] = useState(false);

  const submittingRef = useRef(false);
  const questionStartMsRef = useRef<number>(Date.now());
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const autoJoinedRoomRef = useRef<string | null>(null);
  const recordedAttemptRef = useRef<string | null>(null);

  const publishedQuestions = useMemo(
    () => state.questions.filter((q) => q.published),
    [state.questions]
  );

  const matchingPool = useMemo(
    () =>
      publishedQuestions.filter((q) => {
        const matchSub = subjectKey === 'all' || q.subjectKey === subjectKey;
        const matchLang = langFilter === 'All' || (q.language || 'English') === langFilter;
        return matchSub && matchLang;
      }),
    [publishedQuestions, subjectKey, langFilter]
  );

  const questionMap = useMemo(() => {
    const map = new Map<string, QuestionItem>();
    state.questions.forEach((q) => map.set(q.id, q));
    return map;
  }, [state.questions]);

  const playerDisplayName = useMemo(() => {
    const name = (state.profile.name || firebaseUser?.displayName || '').trim();
    if (name && !name.includes('@')) return name.slice(0, 80);
    return firebaseUser ? `Learner_${firebaseUser.uid.slice(0, 5)}` : 'Student';
  }, [state.profile.name, firebaseUser]);

  // Subscribe to host's recent rooms when in Lobby
  useEffect(() => {
    if (activeRoomCode || !authReady || !firebaseUser || !isFirebaseConfigured || !db) {
      setRecentHostedRooms([]);
      return;
    }
    const q = query(collection(db, 'quizBattles'), where('hostUid', '==', firebaseUser.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setRulesPending(false);
        const list = snap.docs
          .map((d) => d.data() as BattleRoomDoc)
          .filter((r) => r.status !== 'finished')
          .slice(0, 5);
        setRecentHostedRooms(list);
      },
      (err) => {
        if (isPermissionError(err)) {
          setRulesPending(true);
        }
      }
    );
    return () => unsub();
  }, [activeRoomCode, authReady, firebaseUser, rulesRetryTick]);

  // Automatically re-check Firestore rules when returning to this tab
  useEffect(() => {
    if (!rulesPending) return;
    const handleFocus = () => setRulesRetryTick((n) => n + 1);
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [rulesPending]);

  // Subscribe to Active Battle Room & Players subcollection
  useEffect(() => {
    if (!activeRoomCode || !authReady || !firebaseUser || !isFirebaseConfigured || !db) {
      setRoom(null);
      setPlayers([]);
      return;
    }

    setRoomLoading(true);
    setRoomError(null);
    autoJoinedRoomRef.current = null;
    setShowReview(false);

    const roomRef = doc(db, 'quizBattles', activeRoomCode);
    const playersCol = query(
      collection(db, 'quizBattles', activeRoomCode, 'players'),
      where('roomId', '==', activeRoomCode)
    );

    const unsubRoom = onSnapshot(
      roomRef,
      (snap) => {
        setRoomLoading(false);
        setRulesPending(false);
        if (!snap.exists()) {
          setRoom(null);
          setRoomError(`Room "${activeRoomCode}" was not found or has been closed by the host.`);
          return;
        }
        const data = snap.data() as BattleRoomDoc;
        setRoom(data);
        setRoomError(null);
      },
      (err) => {
        setRoomLoading(false);
        if (isPermissionError(err)) {
          setRulesPending(true);
          setRoomError('Firestore security rules update is pending publish in Firebase Console.');
        } else {
          setRoomError('Unable to sync battle room. Please refresh and try again.');
        }
      }
    );

    const unsubPlayers = onSnapshot(
      playersCol,
      (snap) => {
        const list: BattlePlayerDoc[] = snap.docs
          .map((d) => {
            const raw = d.data() as BattlePlayerDoc & { joinedAt?: unknown };
            return {
              ...raw,
              answers: raw.answers || {},
              joinedAtMs: extractTsMs(raw.joinedAt),
            };
          })
          .sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
            return a.joinedAtMs - b.joinedAtMs;
          });
        setPlayers(list);
      },
      (err) => {
        if (isPermissionError(err)) {
          setRulesPending(true);
        }
      }
    );

    return () => {
      unsubRoom();
      unsubPlayers();
    };
  }, [activeRoomCode, authReady, firebaseUser]);

  const myPlayer = useMemo(
    () => (firebaseUser ? players.find((p) => p.uid === firebaseUser.uid) || null : null),
    [players, firebaseUser]
  );

  // Auto-join waiting room when visiting a valid invite link
  useEffect(() => {
    if (!room || !firebaseUser || !db || !isFirebaseConfigured) return;
    if (myPlayer) return;
    if (room.status !== 'waiting') return;
    if (players.length >= room.maxPlayers) return;
    if (autoJoinedRoomRef.current === room.code) return;

    autoJoinedRoomRef.current = room.code;
    const playerRef = doc(db, 'quizBattles', room.code, 'players', firebaseUser.uid);
    void setDoc(playerRef, {
      uid: firebaseUser.uid,
      roomId: room.code,
      displayName: playerDisplayName,
      isHost: room.hostUid === firebaseUser.uid,
      score: 0,
      correctCount: 0,
      answeredCount: 0,
      answers: {},
      finished: false,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch((err) => {
      autoJoinedRoomRef.current = null;
      if (isPermissionError(err)) {
        setRulesPending(true);
      }
    });
  }, [room, myPlayer, players.length, firebaseUser, playerDisplayName]);

  const battleQuestions = useMemo(() => {
    if (!room) return [];
    return room.questionIds
      .map((id) => questionMap.get(id))
      .filter((item): item is QuestionItem => Boolean(item));
  }, [room, questionMap]);

  const allPlayersFinished = useMemo(
    () => players.length > 0 && players.every((p) => p.finished),
    [players]
  );

  const effectiveFinished = Boolean(
    room && (room.status === 'finished' || (room.status === 'active' && allPlayersFinished))
  );

  // Host automatically closes room when all players finish
  useEffect(() => {
    if (!room || !firebaseUser || !db) return;
    if (room.status === 'active' && allPlayersFinished && room.hostUid === firebaseUser.uid) {
      void updateDoc(doc(db, 'quizBattles', room.code), {
        status: 'finished',
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  }, [room, allPlayersFinished, firebaseUser]);

  // Initialize question index on battle start or reconnect
  useEffect(() => {
    if (!room || room.status !== 'active' || !myPlayer) return;
    if (myPlayer.finished) return;
    if (lockedForQuestion) return;

    const nextIdx = Math.min(
      myPlayer.answeredCount,
      Math.max(0, room.questionCount - 1)
    );
    setCurIdx(nextIdx);
    setQSecondsLeft(room.secondsPerQuestion);
    setSelectedOpt(null);
    questionStartMsRef.current = Date.now();
  }, [room?.code, room?.status, myPlayer?.answeredCount, myPlayer?.finished, room?.questionCount, room?.secondsPerQuestion, lockedForQuestion]);

  // Record finished battle once into student's test history
  useEffect(() => {
    if (!room || !myPlayer || !myPlayer.finished) return;
    if (recordedAttemptRef.current === room.code) return;
    recordedAttemptRef.current = room.code;

    const total = battleQuestions.length || room.questionCount;
    const correct = myPlayer.correctCount;
    const answered = myPlayer.answeredCount;
    const incorrect = Math.max(0, answered - correct);
    const unanswered = Math.max(0, total - answered);
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    const totalTimeSec = Math.max(
      1,
      Math.round(
        Object.values(myPlayer.answers || {}).reduce((acc, item) => acc + (item.timeUsedMs || 0), 0) /
          1000
      )
    );

    addTestAttempt({
      id: `battle-${room.code}-${Date.now()}`,
      testId: `battle-${room.code}`,
      testName: `Quiz Battle: ${room.title}`,
      score: myPlayer.score,
      total,
      correct,
      incorrect,
      unanswered,
      accuracy,
      timeUsedSec: totalTimeSec,
      date: new Date().toISOString(),
    });
  }, [room, myPlayer, battleQuestions.length, addTestAttempt]);

  const submitQuestionAnswer = useCallback(
    async (qIndex: number, chosenIndex: number) => {
      if (!room || !firebaseUser || !db || submittingRef.current) return;
      const question = battleQuestions[qIndex];
      if (!question) return;

      const key = String(qIndex);
      if (myPlayer?.answers && key in myPlayer.answers) return;

      submittingRef.current = true;
      setLockedForQuestion(true);
      if (chosenIndex >= 0) {
        setSelectedOpt(chosenIndex);
      }

      const elapsedMs = Math.max(200, Date.now() - questionStartMsRef.current);
      const isCorrect = chosenIndex >= 0 && chosenIndex === question.correctIndex;
      const speedBonus = isCorrect
        ? Math.max(0, Math.round((qSecondsLeft / Math.max(1, room.secondsPerQuestion)) * 5))
        : 0;
      const earnedPoints = isCorrect ? 10 + speedBonus : 0;
      const totalQuestions = battleQuestions.length;

      const playerRef = doc(db, 'quizBattles', room.code, 'players', firebaseUser.uid);

      try {
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(playerRef);
          if (!snap.exists()) return;
          const current = snap.data() as BattlePlayerDoc;
          if (current.finished) return;
          const prevAnswers = { ...(current.answers || {}) };
          if (key in prevAnswers) return;

          prevAnswers[key] = {
            selectedIndex: chosenIndex,
            correct: isCorrect,
            points: earnedPoints,
            timeUsedMs: elapsedMs,
          };

          const answeredCount = Object.keys(prevAnswers).length;
          const correctCount = Object.values(prevAnswers).filter((a) => a.correct).length;
          const score = Object.values(prevAnswers).reduce((sum, a) => sum + (a.points || 0), 0);
          const finished = answeredCount >= totalQuestions;

          tx.update(playerRef, {
            answers: prevAnswers,
            answeredCount,
            correctCount,
            score,
            finished,
            updatedAt: serverTimestamp(),
          });
        });
      } catch (err) {
        if (isPermissionError(err)) {
          setRulesPending(true);
        }
        showToast('Could not sync answer. Please check your connection.');
      } finally {
        if (autoAdvanceTimerRef.current) {
          window.clearTimeout(autoAdvanceTimerRef.current);
        }
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          submittingRef.current = false;
          setLockedForQuestion(false);
          setSelectedOpt(null);
          if (qIndex + 1 < totalQuestions) {
            setCurIdx(qIndex + 1);
            setQSecondsLeft(room.secondsPerQuestion);
            questionStartMsRef.current = Date.now();
          }
        }, 950);
      }
    },
    [room, firebaseUser, battleQuestions, myPlayer?.answers, qSecondsLeft, showToast]
  );

  // Per-question countdown timer during active play
  useEffect(() => {
    if (!room || room.status !== 'active') return;
    if (!myPlayer || myPlayer.finished) return;
    if (lockedForQuestion) return;

    const timer = window.setInterval(() => {
      setQSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [room?.status, myPlayer?.finished, curIdx, lockedForQuestion]);

  // Auto-submit timeout when question timer hits 0
  useEffect(() => {
    if (!room || room.status !== 'active') return;
    if (!myPlayer || myPlayer.finished || lockedForQuestion) return;
    if (qSecondsLeft === 0) {
      void submitQuestionAnswer(curIdx, -1);
    }
  }, [qSecondsLeft, room, myPlayer, lockedForQuestion, curIdx, submitQuestionAnswer]);

  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current) {
        window.clearTimeout(autoAdvanceTimerRef.current);
      }
    };
  }, []);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setLobbyError(null);
    if (!firebaseUser || !isFirebaseConfigured || !db) {
      setLobbyError('Please sign in first to host a Live Quiz Battle room.');
      return;
    }
    if (matchingPool.length === 0) {
      setLobbyError('No published questions match the chosen subject/language filter.');
      return;
    }

    const actualCount = Math.min(questionCount, matchingPool.length, 20);
    const chosenQuestions = shuffleIds(matchingPool).slice(0, actualCount);
    const safeTitle = roomTitle.trim().slice(0, 120) || 'Live Quiz Battle';
    const maxPlayers = mode === '1v1' ? 2 : 10;

    setCreatingRoom(true);
    try {
      let roomCode = '';
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const candidate = generateRoomCode();
        const existingSnap = await getDoc(doc(db, 'quizBattles', candidate));
        if (!existingSnap.exists()) {
          roomCode = candidate;
          break;
        }
      }
      if (!roomCode) {
        throw new Error('Could not generate a unique room code. Please try again.');
      }

      const roomRef = doc(db, 'quizBattles', roomCode);
      await setDoc(roomRef, {
        id: roomCode,
        code: roomCode,
        title: safeTitle.length >= 2 ? safeTitle : 'Live Battle',
        mode,
        hostUid: firebaseUser.uid,
        hostName: playerDisplayName,
        subjectKey,
        language: langFilter,
        questionIds: chosenQuestions.map((q) => q.id),
        questionCount: actualCount,
        secondsPerQuestion: secondsPerQ,
        maxPlayers,
        status: 'waiting',
        startedAtMs: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const playerRef = doc(db, 'quizBattles', roomCode, 'players', firebaseUser.uid);
      await setDoc(playerRef, {
        uid: firebaseUser.uid,
        roomId: roomCode,
        displayName: playerDisplayName,
        isHost: true,
        score: 0,
        correctCount: 0,
        answeredCount: 0,
        answers: {},
        finished: false,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      showToast(`Battle room ${roomCode} created!`);
      navigate(`/battle/${roomCode}`);
    } catch (err) {
      if (isPermissionError(err)) {
        setRulesPending(true);
        setLobbyError(
          'Firestore security rules need to be published in Firebase Console before creating battle rooms.'
        );
      } else {
        setLobbyError(err instanceof Error ? err.message : 'Failed to create battle room.');
      }
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLobbyError(null);
    const cleaned = joinCodeInput.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length !== 6) {
      setLobbyError('Please enter a valid 6-character Room Code (e.g. TG7K2M).');
      return;
    }
    if (!firebaseUser || !isFirebaseConfigured || !db) {
      setLobbyError('Please sign in first to join a battle room.');
      return;
    }
    setJoiningRoom(true);
    try {
      const snap = await getDoc(doc(db, 'quizBattles', cleaned));
      if (!snap.exists()) {
        setLobbyError(`No battle room found for code "${cleaned}". Check the code and try again.`);
        return;
      }
      navigate(`/battle/${cleaned}`);
    } catch (err) {
      if (isPermissionError(err)) {
        setRulesPending(true);
        setLobbyError(
          'Firestore security rules need to be published in Firebase Console before joining battle rooms.'
        );
      } else {
        setLobbyError('Unable to check that room code. Please try again.');
      }
    } finally {
      setJoiningRoom(false);
    }
  };

  const handleStartBattle = async () => {
    if (!room || !firebaseUser || !db) return;
    if (players.length < 2) {
      showToast('Share the room code with at least 1 friend to start!');
      return;
    }
    setBusyAction(true);
    try {
      await updateDoc(doc(db, 'quizBattles', room.code), {
        status: 'active',
        startedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
      showToast('Battle started! Good luck!');
    } catch (err) {
      if (isPermissionError(err)) setRulesPending(true);
      showToast('Could not start battle. Please retry.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleFinishRoomNow = async () => {
    if (!room || !firebaseUser || !db) return;
    setBusyAction(true);
    try {
      await updateDoc(doc(db, 'quizBattles', room.code), {
        status: 'finished',
        updatedAt: serverTimestamp(),
      });
    } catch {
      showToast('Could not finalize room.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleLeaveOrCancelRoom = async () => {
    if (!room || !firebaseUser || !db) {
      navigate('/battle');
      return;
    }
    setBusyAction(true);
    try {
      if (room.hostUid === firebaseUser.uid && room.status === 'waiting') {
        await deleteDoc(doc(db, 'quizBattles', room.code));
        showToast('Room closed.');
      } else if (myPlayer && room.status === 'waiting') {
        await deleteDoc(doc(db, 'quizBattles', room.code, 'players', firebaseUser.uid));
        showToast('Left battle room.');
      }
    } catch {
      // Non-blocking cleanup
    } finally {
      setBusyAction(false);
      navigate('/battle');
    }
  };

  const handleCopy = async (kind: 'code' | 'link') => {
    if (!room) return;
    const text =
      kind === 'code' ? room.code : `${window.location.origin}/battle/${room.code}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      showToast(kind === 'code' ? `Room code ${room.code} copied!` : 'Invite link copied!');
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      showToast('Copy failed. Please copy the code manually.');
    }
  };

  // Loading auth state
  if (!authReady) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white p-10 text-sm font-semibold text-[#102544] dark:border-[#24385C] dark:bg-[#122443] dark:text-[#FACC15]">
          Loading Live Quiz Battle arena…
        </div>
      </div>
    );
  }

  // Firebase not configured notice
  if (!isFirebaseConfigured || !db) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center dark:border-[#24385C] dark:bg-[#122443]">
          <Swords className="mx-auto h-10 w-10 text-[#102544] dark:text-[#FACC15]" />
          <h1 className="mt-3 font-display text-2xl font-extrabold text-[#102544] dark:text-white">
            Live Quiz Battle Room
          </h1>
          <p className="mt-2 text-sm text-[#64748B] dark:text-[#9FB0C8]">
            Real-time multiplayer sync requires Firebase configuration.
          </p>
        </div>
      </div>
    );
  }

  // Require signed-in account for real-time multiplayer rooms
  if (!firebaseUser) {
    const redirectTarget = activeRoomCode ? `/battle/${activeRoomCode}` : '/battle';
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <div className="overflow-hidden rounded-2xl border border-[#1B3A6B] bg-white shadow-sm dark:border-[#24385C] dark:bg-[#122443]">
          <div className="bg-[#102544] p-6 text-white sm:p-8">
            <div className="inline-flex items-center gap-2 rounded-xl bg-[#16294B] px-3 py-1.5 text-xs font-bold text-[#FACC15]">
              <Swords className="h-4 w-4" />
              <span>1v1 &amp; Group Live Quiz Battle</span>
            </div>
            <h1 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">
              {activeRoomCode
                ? `Sign in to Join Battle Room ${activeRoomCode}`
                : 'Sign in to Host or Join Live Quiz Battles'}
            </h1>
            <p className="mt-2 text-sm text-[#CBD5E1]">
              Compete head-to-head with friends on a synchronized 10-question quiz with live score updates.
            </p>
          </div>
          <div className="space-y-4 p-6 sm:p-8">
            {activeRoomCode && (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] p-4 dark:border-[#24385C] dark:bg-[#0B1730]">
                <div className="text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                  Invited Room Code
                </div>
                <div className="mt-1 font-mono-num text-2xl font-extrabold tracking-widest text-[#102544] dark:text-[#FACC15]">
                  {activeRoomCode}
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              <Link
                to={`/account?redirect=${encodeURIComponent(redirectTarget)}`}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-6 text-sm font-bold text-[#102544] transition-colors hover:bg-[#EAB308]"
              >
                <LogIn className="h-4 w-4" />
                <span>Sign In / Create Free Account</span>
              </Link>
              <Link
                to="/tests"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-5 text-sm font-semibold text-[#102544] hover:bg-[#EDF2FA] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-white"
              >
                Solo Mock Tests
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ===================== LOBBY VIEW (/battle) =====================
  if (!activeRoomCode) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Hero Header */}
        <div className="rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#24385C] bg-[#16294B] px-3 py-1 text-xs font-bold text-[#FACC15]">
                <Swords className="h-3.5 w-3.5" />
                <span>Real-Time Multiplayer Arena</span>
              </div>
              <h1 className="mt-2.5 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                1v1 &amp; Group Live Quiz Battle Room
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-[#CBD5E1]">
                Create a private battle room, share the 6-character Room Code with friends, and race through live MCQs with instant scoreboard updates.
              </p>
            </div>
            <Link
              to="/tests"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-bold text-white transition-colors hover:bg-white/20 sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Test Center</span>
            </Link>
          </div>
        </div>

        {rulesPending && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FACC15]/60 bg-[#FEF9C3]/80 p-4 text-sm text-[#102544] dark:border-[#FACC15]/40 dark:bg-[#16294B] dark:text-[#FACC15]">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <div className="font-bold">Firestore Rules Publish Pending</div>
                <p className="mt-0.5 text-xs leading-relaxed opacity-90">
                  Publish the updated <code>firestore.rules</code> in Firebase Console to enable live multiplayer <code>quizBattles</code> room creation and joining.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRulesRetryTick((n) => n + 1)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#102544] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#1B3A6B] dark:bg-[#FACC15] dark:text-[#102544]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {lobbyError && (
          <div className="mt-5 rounded-2xl border border-[#E5484D]/40 bg-red-50 p-4 text-sm font-semibold text-[#E5484D] dark:bg-red-950/30">
            {lobbyError}
          </div>
        )}

        {/* Create vs Join Two-Column Grid */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Host / Create Battle Room */}
          <form
            onSubmit={handleCreateRoom}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 lg:col-span-7 dark:border-[#24385C] dark:bg-[#122443]"
          >
            <div className="flex items-center gap-2.5">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#102544] text-[#FACC15]">
                <Plus className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#102544] dark:text-white">
                  Host a Live Battle Room
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#9FB0C8]">
                  Generate a shareable room code for 1v1 or group competition
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#102544] dark:text-[#CBD5E1]">
                  Battle Title
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={roomTitle}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  placeholder="e.g. SSC CGL Evening Duel"
                  className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3.5 text-sm font-medium text-[#172033] outline-hidden focus:border-[#102544] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-white dark:focus:border-[#FACC15]"
                />
              </div>

              {/* Mode Selector */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#102544] dark:text-[#CBD5E1]">
                  Battle Format
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMode('1v1')}
                    className={`flex min-h-[56px] items-center gap-3 rounded-xl border-2 px-3.5 py-2.5 text-left transition-colors ${
                      mode === '1v1'
                        ? 'border-[#102544] bg-[#EDF2FA] dark:border-[#FACC15] dark:bg-[#16294B]'
                        : 'border-[#E2E8F0] bg-white hover:bg-[#F4F7FC] dark:border-[#24385C] dark:bg-[#0B1730]'
                    }`}
                  >
                    <Swords className="h-5 w-5 shrink-0 text-[#102544] dark:text-[#FACC15]" />
                    <div>
                      <div className="text-sm font-bold text-[#102544] dark:text-white">1v1 Duel</div>
                      <div className="text-[11px] text-[#64748B] dark:text-[#9FB0C8]">2 Players</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('group')}
                    className={`flex min-h-[56px] items-center gap-3 rounded-xl border-2 px-3.5 py-2.5 text-left transition-colors ${
                      mode === 'group'
                        ? 'border-[#102544] bg-[#EDF2FA] dark:border-[#FACC15] dark:bg-[#16294B]'
                        : 'border-[#E2E8F0] bg-white hover:bg-[#F4F7FC] dark:border-[#24385C] dark:bg-[#0B1730]'
                    }`}
                  >
                    <Users className="h-5 w-5 shrink-0 text-[#102544] dark:text-[#FACC15]" />
                    <div>
                      <div className="text-sm font-bold text-[#102544] dark:text-white">Group Room</div>
                      <div className="text-[11px] text-[#64748B] dark:text-[#9FB0C8]">Up to 10 Players</div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#102544] dark:text-[#CBD5E1]">
                    Subject Focus
                  </label>
                  <select
                    value={subjectKey}
                    onChange={(e) => setSubjectKey(e.target.value as BattleSubject)}
                    className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3 text-sm font-medium text-[#172033] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-white"
                  >
                    <option value="all">All Subjects (GK + Computer)</option>
                    <option value="gk">General Knowledge</option>
                    <option value="cs">Computer Knowledge</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#102544] dark:text-[#CBD5E1]">
                    Question Language
                  </label>
                  <select
                    value={langFilter}
                    onChange={(e) => setLangFilter(e.target.value as BattleLang)}
                    className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3 text-sm font-medium text-[#172033] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-white"
                  >
                    <option value="All">All Languages</option>
                    <option value="English">English</option>
                    <option value="Bengali">Bengali</option>
                    <option value="Hindi">Hindi</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#102544] dark:text-[#CBD5E1]">
                    Questions ({matchingPool.length} available)
                  </label>
                  <select
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3 text-sm font-medium text-[#172033] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-white"
                  >
                    <option value={5}>5 Questions (Quick)</option>
                    <option value={10}>10 Questions (Standard Battle)</option>
                    <option value={15}>15 Questions (Marathon)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#102544] dark:text-[#CBD5E1]">
                    Timer per Question
                  </label>
                  <select
                    value={secondsPerQ}
                    onChange={(e) => setSecondsPerQ(Number(e.target.value))}
                    className="h-11 w-full rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3 text-sm font-medium text-[#172033] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-white"
                  >
                    <option value={15}>15 seconds (Blitz)</option>
                    <option value={20}>20 seconds (Standard)</option>
                    <option value={30}>30 seconds (Relaxed)</option>
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3.5 py-2.5 text-xs text-[#64748B] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#9FB0C8]">
                Scoring: <strong className="text-[#102544] dark:text-[#FACC15]">+10 pts</strong> per correct answer + up to{' '}
                <strong className="text-[#102544] dark:text-[#FACC15]">+5 speed bonus pts</strong> for fast replies.
              </div>

              <button
                type="submit"
                disabled={creatingRoom || matchingPool.length === 0}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-6 text-sm font-extrabold text-[#102544] shadow-xs transition-colors hover:bg-[#EAB308] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Swords className="h-4 w-4" />
                <span>{creatingRoom ? 'Creating Battle Room…' : 'Create Room & Get Room Code'}</span>
              </button>
            </div>
          </form>

          {/* Join With Room Code + Active Rooms */}
          <div className="space-y-6 lg:col-span-5">
            <form
              onSubmit={handleJoinByCode}
              className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 dark:border-[#24385C] dark:bg-[#122443]"
            >
              <div className="flex items-center gap-2.5">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#FACC15] text-[#102544]">
                  <Flame className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#102544] dark:text-white">
                    Join With Room Code
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#9FB0C8]">
                    Enter the 6-character code shared by your friend
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <input
                  type="text"
                  maxLength={6}
                  value={joinCodeInput}
                  onChange={(e) =>
                    setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                  }
                  placeholder="ENTER CODE (E.G. TG7K2M)"
                  aria-label="6-character Room Code"
                  className="h-13 w-full rounded-xl border-2 border-[#E2E8F0] bg-[#F4F7FC] px-4 text-center font-mono-num text-xl font-extrabold tracking-[0.25em] text-[#102544] uppercase outline-hidden focus:border-[#102544] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#FACC15] dark:focus:border-[#FACC15]"
                />
                <button
                  type="submit"
                  disabled={joiningRoom || joinCodeInput.trim().length !== 6}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#102544] px-5 text-sm font-bold text-white transition-colors hover:bg-[#1B3A6B] disabled:opacity-50 dark:bg-[#FACC15] dark:text-[#102544] dark:hover:bg-[#EAB308]"
                >
                  <Play className="h-4 w-4" />
                  <span>{joiningRoom ? 'Checking Room…' : 'Join Battle Room'}</span>
                </button>
              </div>
            </form>

            {/* Recent Active / Waiting Rooms Hosted by Current User */}
            {recentHostedRooms.length > 0 && (
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
                <h3 className="font-display text-base font-extrabold text-[#102544] dark:text-white">
                  Your Active Rooms
                </h3>
                <div className="mt-3 space-y-2.5">
                  {recentHostedRooms.map((r) => (
                    <Link
                      key={r.code}
                      to={`/battle/${r.code}`}
                      className="flex min-h-[52px] items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-3.5 py-2.5 transition-colors hover:border-[#102544] dark:border-[#24385C] dark:bg-[#0B1730] dark:hover:border-[#FACC15]"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-[#102544] dark:text-white">
                          {r.title}
                        </div>
                        <div className="text-xs text-[#64748B] dark:text-[#9FB0C8]">
                          Code: <strong className="font-mono-num">{r.code}</strong> · {r.questionCount} Qs ·{' '}
                          {r.status === 'waiting' ? 'Waiting Lobby' : 'Live Now'}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg bg-[#FACC15] px-3 py-1 text-xs font-bold text-[#102544]">
                        Open
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* How It Works Guide */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
              <h3 className="font-display text-base font-extrabold text-[#102544] dark:text-white">
                How Live Battle Works
              </h3>
              <ol className="mt-3 space-y-2 text-xs text-[#64748B] sm:text-sm dark:text-[#9FB0C8]">
                <li>1. Host creates a 1v1 or Group room and shares the 6-character code or link.</li>
                <li>2. Friends join the waiting room from any phone or computer.</li>
                <li>3. Host starts the live quiz — everyone answers the same questions simultaneously.</li>
                <li>4. Watch opponent scores update live on the scoreboard bar and review explanations at the end.</li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ===================== ROOM LOADING / ERROR STATE =====================
  if (roomLoading && !room) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="flex items-center justify-center gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-8 text-sm font-bold text-[#102544] dark:border-[#24385C] dark:bg-[#122443] dark:text-[#FACC15]">
          <RefreshCw className="h-4 w-4 animate-spin" />
          <span>Connecting to Battle Room {activeRoomCode}…</span>
        </div>
      </div>
    );
  }

  if (roomError || !room) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center shadow-xs sm:p-8 dark:border-[#24385C] dark:bg-[#122443]">
          <AlertTriangle className="mx-auto h-10 w-10 text-[#E5484D]" />
          <h1 className="mt-3 font-display text-xl font-extrabold text-[#102544] dark:text-white">
            Cannot Open Battle Room
          </h1>
          <p className="mt-2 text-sm text-[#64748B] dark:text-[#9FB0C8]">
            {roomError || 'This room no longer exists.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/battle')}
            className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-5 text-sm font-bold text-[#102544] hover:bg-[#EAB308]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Battle Lobby</span>
          </button>
        </div>
      </div>
    );
  }

  // Prevent spectators from entering an active/full/finished room they weren't part of
  if (!myPlayer && (room.status !== 'waiting' || players.length >= room.maxPlayers)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center shadow-xs sm:p-8 dark:border-[#24385C] dark:bg-[#122443]">
          <Swords className="mx-auto h-10 w-10 text-[#102544] dark:text-[#FACC15]" />
          <h1 className="mt-3 font-display text-xl font-extrabold text-[#102544] dark:text-white">
            {room.status !== 'waiting'
              ? 'This Battle Has Already Started'
              : 'This Battle Room Is Full'}
          </h1>
          <p className="mt-2 text-sm text-[#64748B] dark:text-[#9FB0C8]">
            Room <strong>{room.code}</strong> ({room.title}) is{' '}
            {room.status === 'waiting'
              ? `already at ${room.maxPlayers}/${room.maxPlayers} players.`
              : `currently ${room.status}.`}
          </p>
          <button
            type="button"
            onClick={() => navigate('/battle')}
            className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-5 text-sm font-bold text-[#102544] hover:bg-[#EAB308]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Create or Join Another Room</span>
          </button>
        </div>
      </div>
    );
  }

  const isHost = room.hostUid === firebaseUser.uid;

  // ===================== WAITING ROOM VIEW =====================
  if (room.status === 'waiting') {
    const canStart = players.length >= 2;
    return (
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="overflow-hidden rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-[#FACC15]">
                {room.mode === '1v1' ? '1v1 Duel Room' : 'Group Battle Room'} · Waiting Lobby
              </div>
              <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
                {room.title}
              </h1>
              <p className="mt-1 text-xs text-[#CBD5E1] sm:text-sm">
                Host: <strong>{room.hostName}</strong> · {room.questionCount} Questions ·{' '}
                {room.secondsPerQuestion}s per question
              </p>
            </div>
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void handleLeaveOrCancelRoom()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 text-xs font-bold text-white hover:bg-white/20"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{isHost ? 'Cancel Room' : 'Leave Room'}</span>
            </button>
          </div>

          {/* Shareable Room Code Card */}
          <div className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-[#24385C] bg-[#0B1730] p-4 sm:flex-row sm:items-center sm:p-5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#9FB0C8]">
                Share Room Code With Friends
              </div>
              <div className="mt-1 font-mono-num text-3xl font-extrabold tracking-[0.28em] text-[#FACC15] sm:text-4xl">
                {room.code}
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopy('code')}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#24385C] bg-[#16294B] px-4 text-xs font-bold text-white hover:bg-[#1B3A6B] sm:text-sm"
              >
                {copiedType === 'code' ? <Check className="h-4 w-4 text-[#16A36A]" /> : <Copy className="h-4 w-4" />}
                <span>{copiedType === 'code' ? 'Code Copied' : 'Copy Code'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy('link')}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#FACC15] px-4 text-xs font-bold text-[#102544] hover:bg-[#EAB308] sm:text-sm"
              >
                {copiedType === 'link' ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                <span>{copiedType === 'link' ? 'Link Copied' : 'Copy Invite Link'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Joined Players List */}
        <div className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 dark:border-[#24385C] dark:bg-[#122443]">
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3.5 dark:border-[#24385C]">
            <h2 className="font-display text-lg font-extrabold text-[#102544] dark:text-white">
              Players Joined ({players.length} / {room.maxPlayers})
            </h2>
            <span className="font-mono-num text-xs font-semibold text-[#16A36A]">
              Live Sync Active
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {players.map((p) => (
              <div
                key={p.uid}
                className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F4F7FC] px-4 py-3 dark:border-[#24385C] dark:bg-[#0B1730]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#102544] font-display text-sm font-extrabold text-[#FACC15]">
                    {p.displayName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 truncate text-sm font-bold text-[#102544] dark:text-white">
                      <span className="truncate">{p.displayName}</span>
                      {p.uid === firebaseUser.uid && (
                        <span className="text-[11px] font-semibold text-[#16A36A]">(You)</span>
                      )}
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-[#9FB0C8]">
                      {p.isHost ? 'Room Host' : 'Challenger'}
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#16A36A]">
                  <UserCheck className="h-4 w-4" />
                  <span>Ready</span>
                </span>
              </div>
            ))}

            {players.length < room.maxPlayers && (
              <div className="flex min-h-[66px] items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#CBD5E1] px-4 py-3 text-xs font-semibold text-[#64748B] dark:border-[#24385C] dark:text-[#9FB0C8]">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                <span>
                  {players.length < 2
                    ? 'Waiting for opponent to join via Room Code…'
                    : 'Open slot — more friends can join before start'}
                </span>
              </div>
            )}
          </div>

          <div className="mt-6 border-t border-[#E2E8F0] pt-5 dark:border-[#24385C]">
            {isHost ? (
              <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                <p className="text-xs text-[#64748B] sm:text-sm dark:text-[#9FB0C8]">
                  {canStart
                    ? `${players.length} players ready! Click Start Live Battle when everyone is in.`
                    : 'Share the Room Code or Invite Link so at least 1 friend joins before starting.'}
                </p>
                <button
                  type="button"
                  disabled={!canStart || busyAction}
                  onClick={() => void handleStartBattle()}
                  className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-6 text-sm font-extrabold text-[#102544] shadow-xs transition-colors hover:bg-[#EAB308] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  <Play className="h-4 w-4" />
                  <span>{busyAction ? 'Starting…' : 'Start Live Battle'}</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2 rounded-xl bg-[#F4F7FC] p-3.5 text-sm font-semibold text-[#102544] dark:bg-[#0B1730] dark:text-[#FACC15]">
                <Clock className="h-4 w-4 shrink-0" />
                <span>Waiting for host ({room.hostName}) to start the live quiz…</span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ===================== FINISHED / PODIUM VIEW =====================
  if (effectiveFinished || myPlayer?.finished) {
    const winner = players[0];
    const totalQ = battleQuestions.length || room.questionCount;
    const stillPlayingCount = players.filter((p) => !p.finished).length;

    return (
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FACC15]">
                <Trophy className="h-4 w-4" />
                <span>
                  {stillPlayingCount > 0 && room.status !== 'finished'
                    ? 'You Finished — Live Standings Updating'
                    : 'Quiz Battle Complete — Final Podium'}
                </span>
              </div>
              <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
                {room.title}
              </h1>
              <p className="mt-1 text-xs text-[#CBD5E1] sm:text-sm">
                Room <strong className="font-mono-num">{room.code}</strong> · {totalQ} Questions
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isHost && room.status !== 'finished' && stillPlayingCount > 0 && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleFinishRoomNow()}
                  className="h-10 rounded-xl border border-[#FACC15]/50 bg-[#16294B] px-4 text-xs font-bold text-[#FACC15] hover:bg-[#1B3A6B]"
                >
                  Finalize Standings
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/battle')}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FACC15] px-4 text-xs font-extrabold text-[#102544] hover:bg-[#EAB308] sm:text-sm"
              >
                <Swords className="h-4 w-4" />
                <span>New Battle</span>
              </button>
            </div>
          </div>

          {winner && (
            <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-[#FACC15]/40 bg-[#16294B] px-4 py-3.5">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#FACC15] text-[#102544]">
                  <Crown className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                    {stillPlayingCount > 0 && room.status !== 'finished' ? 'Current Leader' : 'Battle Winner'}
                  </div>
                  <div className="font-display text-lg font-extrabold text-white">
                    {winner.displayName}
                    {winner.uid === firebaseUser.uid ? ' (You!)' : ''}
                  </div>
                </div>
              </div>
              <div className="text-right font-mono-num">
                <div className="text-xl font-extrabold text-[#FACC15]">{winner.score} pts</div>
                <div className="text-xs text-[#CBD5E1]">
                  {winner.correctCount}/{totalQ} correct
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Live Standings Table */}
        <div className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-6 dark:border-[#24385C] dark:bg-[#122443]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-extrabold text-[#102544] dark:text-white">
              Live Standings
            </h2>
            {stillPlayingCount > 0 && room.status !== 'finished' && (
              <span className="text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                {stillPlayingCount} opponent still answering…
              </span>
            )}
          </div>

          <div className="mt-4 divide-y divide-[#E2E8F0] dark:divide-[#24385C]">
            {players.map((p, idx) => {
              const acc = totalQ > 0 ? Math.round((p.correctCount / totalQ) * 100) : 0;
              return (
                <div
                  key={p.uid}
                  className={`flex items-center justify-between gap-3 py-3.5 ${
                    p.uid === firebaseUser.uid ? 'rounded-xl bg-[#F4F7FC] px-3 dark:bg-[#0B1730]' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl font-mono-num text-sm font-extrabold ${
                        idx === 0
                          ? 'bg-[#FACC15] text-[#102544]'
                          : idx === 1
                            ? 'bg-[#102544] text-white'
                            : 'bg-[#EDF2FA] text-[#102544] dark:bg-[#16294B] dark:text-white'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[#102544] dark:text-white">
                        {p.displayName}
                        {p.uid === firebaseUser.uid ? ' (You)' : ''}
                      </div>
                      <div className="font-mono-num text-xs text-[#64748B] dark:text-[#9FB0C8]">
                        {p.correctCount}/{totalQ} correct · {acc}% accuracy ·{' '}
                        {p.finished ? 'Finished' : `Q ${p.answeredCount}/${totalQ}`}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono-num">
                    <div className="text-base font-extrabold text-[#102544] dark:text-[#FACC15]">
                      {p.score} pts
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap gap-3 border-t border-[#E2E8F0] pt-4 dark:border-[#24385C]">
            <button
              type="button"
              onClick={() => setShowReview((v) => !v)}
              className="h-10 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-4 text-xs font-bold text-[#102544] hover:bg-[#E2E8F0] sm:text-sm dark:border-[#24385C] dark:bg-[#16294B] dark:text-white"
            >
              {showReview ? 'Hide Answer Explanations' : 'Review Answers & Explanations'}
            </button>
            <Link
              to="/dashboard"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-bold text-[#102544] hover:bg-[#F4F7FC] sm:text-sm dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#FACC15]"
            >
              View Progress Dashboard
            </Link>
          </div>
        </div>

        {/* Question-by-Question Review */}
        {showReview && (
          <div className="mt-6 space-y-4">
            {battleQuestions.map((q, idx) => {
              const myAns = myPlayer?.answers?.[String(idx)];
              const chosen = myAns?.selectedIndex;
              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                    <span>
                      Q {idx + 1} / {battleQuestions.length} ·{' '}
                      <span className="text-[#102544] dark:text-[#FACC15]">{q.subjectName}</span>
                    </span>
                    <span className="font-mono-num font-bold">
                      {myAns?.correct ? (
                        <span className="text-[#16A36A]">+{myAns.points} pts</span>
                      ) : (
                        <span className="text-[#E5484D]">0 pts</span>
                      )}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-[#172033] dark:text-white">
                    {q.question}
                  </h3>
                  <div className="mt-3 space-y-2">
                    {q.options.map((opt, oIdx) => {
                      const isCorrect = oIdx === q.correctIndex;
                      const isUser = oIdx === chosen;
                      let cls =
                        'border-[#E2E8F0] bg-white text-[#172033] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#CBD5E1]';
                      if (isCorrect) {
                        cls =
                          'border-[#16A36A] bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200';
                      } else if (isUser) {
                        cls =
                          'border-[#E5484D] bg-red-50 text-red-950 dark:bg-red-950/40 dark:text-red-200';
                      }
                      return (
                        <div key={opt} className={`rounded-xl border px-3.5 py-2.5 text-sm ${cls}`}>
                          <span className="font-mono-num font-bold">{'ABCD'[oIdx]}.</span> {opt}{' '}
                          {isCorrect && <strong className="ml-1 text-[#16A36A]">(Correct)</strong>}
                          {!isCorrect && isUser && <strong className="ml-1 text-[#E5484D]">(Your Pick)</strong>}
                        </div>
                      );
                    })}
                  </div>
                  {q.explanation && (
                    <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] p-3 text-xs text-[#172033] sm:text-sm dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#CBD5E1]">
                      <strong className="text-[#102544] dark:text-[#FACC15]">Explanation:</strong>{' '}
                      {q.explanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ===================== ACTIVE LIVE QUESTION VIEW =====================
  const activeQuestion = battleQuestions[curIdx];
  const recordedAnswer = myPlayer?.answers?.[String(curIdx)];
  const displaySelection = selectedOpt !== null ? selectedOpt : recordedAnswer?.selectedIndex;

  if (!activeQuestion) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center dark:border-[#24385C] dark:bg-[#122443]">
          <p className="text-sm font-semibold text-[#64748B] dark:text-[#9FB0C8]">
            Loading question bank for this battle…
          </p>
        </div>
      </div>
    );
  }

  const timerPct = Math.max(
    0,
    Math.min(100, Math.round((qSecondsLeft / Math.max(1, room.secondsPerQuestion)) * 100))
  );

  return (
    <div className="mx-auto max-w-4xl px-3 py-4 sm:px-6 sm:py-6">
      {/* Live Scoreboard Bar */}
      <div className="rounded-2xl border border-[#1B3A6B] bg-[#102544] p-4 text-white shadow-sm">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#FACC15]">
            LIVE BATTLE · ROOM {room.code}
          </span>
          <span className="font-mono-num font-bold text-[#CBD5E1]">
            Question {curIdx + 1} / {battleQuestions.length}
          </span>
        </div>

        <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1">
          {players.map((p, idx) => {
            const isMe = p.uid === firebaseUser.uid;
            return (
              <div
                key={p.uid}
                className={`flex min-w-[148px] shrink-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                  isMe
                    ? 'border-[#FACC15] bg-[#16294B]'
                    : 'border-[#24385C] bg-[#0B1730]'
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-white">
                    #{idx + 1} {p.displayName}
                    {isMe ? ' (You)' : ''}
                  </div>
                  <div className="font-mono-num text-[11px] text-[#9FB0C8]">
                    {p.finished ? 'Done' : `${p.answeredCount}/${battleQuestions.length}`}
                  </div>
                </div>
                <div className="shrink-0 font-mono-num text-sm font-extrabold text-[#FACC15]">
                  {p.score}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Question Card */}
      <div className="mt-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:p-7 dark:border-[#24385C] dark:bg-[#122443]">
        {/* Timer Progress Strip */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-bold text-[#64748B] dark:text-[#9FB0C8]">
            {activeQuestion.subjectName}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1 font-mono-num text-sm font-extrabold ${
              qSecondsLeft <= 5
                ? 'bg-red-100 text-[#E5484D] dark:bg-red-950/50'
                : 'bg-[#EDF2FA] text-[#102544] dark:bg-[#0B1730] dark:text-[#FACC15]'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>{qSecondsLeft}s</span>
          </span>
        </div>

        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#EDF2FA] dark:bg-[#0B1730]">
          <div
            className={`h-full transition-all duration-300 ${
              qSecondsLeft <= 5 ? 'bg-[#E5484D]' : 'bg-[#FACC15]'
            }`}
            style={{ width: `${timerPct}%` }}
          />
        </div>

        <h2 className="mt-5 text-lg font-bold leading-relaxed text-[#172033] sm:text-xl dark:text-white">
          {activeQuestion.question}
        </h2>

        <div className="mt-5 space-y-3">
          {activeQuestion.options.map((opt, oIdx) => {
            const hasAnswered = lockedForQuestion || recordedAnswer !== undefined;
            const isCorrect = oIdx === activeQuestion.correctIndex;
            const isPicked = displaySelection === oIdx;

            let btnStyle =
              'border-[#E2E8F0] bg-white hover:border-[#102544] hover:bg-[#F4F7FC] dark:border-[#24385C] dark:bg-[#0B1730] dark:hover:border-[#FACC15]';
            if (hasAnswered) {
              if (isCorrect) {
                btnStyle =
                  'border-[#16A36A] bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200';
              } else if (isPicked) {
                btnStyle =
                  'border-[#E5484D] bg-red-50 text-red-950 dark:bg-red-950/40 dark:text-red-200';
              } else {
                btnStyle = 'border-[#E2E8F0] bg-white/60 opacity-70 dark:border-[#24385C] dark:bg-[#0B1730]/60';
              }
            }

            return (
              <button
                key={opt}
                type="button"
                disabled={hasAnswered}
                onClick={() => void submitQuestionAnswer(curIdx, oIdx)}
                className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left text-sm transition-all active:scale-[0.99] sm:text-base ${btnStyle}`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl font-mono-num text-xs font-bold ${
                      hasAnswered && isCorrect
                        ? 'bg-[#16A36A] text-white'
                        : hasAnswered && isPicked
                          ? 'bg-[#E5484D] text-white'
                          : 'bg-[#EDF2FA] text-[#102544] dark:bg-[#16294B] dark:text-[#FACC15]'
                    }`}
                  >
                    {'ABCD'[oIdx]}
                  </span>
                  <span className="font-medium text-[#172033] dark:text-[#F1F5F9]">{opt}</span>
                </div>
                {hasAnswered && isCorrect && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#16A36A]" />
                )}
                {hasAnswered && !isCorrect && isPicked && (
                  <XCircle className="h-5 w-5 shrink-0 text-[#E5484D]" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
