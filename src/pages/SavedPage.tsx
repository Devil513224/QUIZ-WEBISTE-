import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Eye,
  FileText,
  HelpCircle,
  Loader2,
  Newspaper,
  Play,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyState } from '../components/CommonUI';
import { PdfViewerModal } from '../components/PdfViewerModal';
import { VideoPlayerModal, YouTubeThumbnail } from '../components/YouTubeMedia';
import { type StudyMaterialItem, type VideoItem } from '../data/demoData';
import { resolveMaterialPdfPayload, resolveMaterialPdfSrc } from '../firebase';

type SavedTab = 'all' | 'materials' | 'questions' | 'videos' | 'affairs' | 'jobs';

const hasAttachedPdf = (mat: StudyMaterialItem): boolean =>
  Boolean(mat.pdfUrl || mat.pdfDataUrl || (mat.pdfChunkCount && mat.pdfChunkCount > 0));

export const SavedPage: React.FC = () => {
  const {
    state,
    t,
    toggleSaveMaterial,
    toggleBookmarkQuestion,
    toggleFavoriteVideo,
    recordVideoWatch,
    toggleSaveAffair,
    toggleSaveJob,
    trackMaterialEngagement,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<SavedTab>('all');
  const [query, setQuery] = useState('');
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({});
  const [loadingPdfId, setLoadingPdfId] = useState<string | null>(null);
  const [previewPdf, setPreviewPdf] = useState<{
    mat: StudyMaterialItem;
    title: string;
    src: string;
    bytes?: Uint8Array;
  } | null>(null);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);

  const savedMaterials = useMemo(() => {
    const idSet = new Set(state.savedMaterials);
    return state.materials.filter((m) => m.published && idSet.has(m.id));
  }, [state.materials, state.savedMaterials]);

  const savedQuestions = useMemo(() => {
    const idSet = new Set(state.bookmarkedQuestionIds || []);
    return state.questions.filter((q) => idSet.has(q.id));
  }, [state.questions, state.bookmarkedQuestionIds]);

  const savedVideos = useMemo(() => {
    const idSet = new Set(state.favoriteVideos || []);
    return state.videos.filter((v) => v.published && idSet.has(v.id));
  }, [state.videos, state.favoriteVideos]);

  const savedAffairs = useMemo(() => {
    const idSet = new Set(state.savedAffairIds || []);
    return state.affairs.filter((a) => a.published && idSet.has(a.id));
  }, [state.affairs, state.savedAffairIds]);

  const savedJobs = useMemo(() => {
    const idSet = new Set(state.savedJobIds || []);
    return state.jobs.filter((j) => j.published && idSet.has(j.id));
  }, [state.jobs, state.savedJobIds]);

  const qLower = query.trim().toLowerCase();

  const filteredMaterials = useMemo(
    () =>
      savedMaterials.filter(
        (m) =>
          !qLower ||
          m.title.toLowerCase().includes(qLower) ||
          m.subject.toLowerCase().includes(qLower) ||
          m.summary.toLowerCase().includes(qLower)
      ),
    [savedMaterials, qLower]
  );

  const filteredQuestions = useMemo(
    () =>
      savedQuestions.filter(
        (qItem) =>
          !qLower ||
          qItem.question.toLowerCase().includes(qLower) ||
          qItem.subjectName.toLowerCase().includes(qLower)
      ),
    [savedQuestions, qLower]
  );

  const filteredVideos = useMemo(
    () =>
      savedVideos.filter(
        (v) =>
          !qLower ||
          v.title.toLowerCase().includes(qLower) ||
          v.category.toLowerCase().includes(qLower)
      ),
    [savedVideos, qLower]
  );

  const filteredAffairs = useMemo(
    () =>
      savedAffairs.filter(
        (a) =>
          !qLower ||
          a.title.toLowerCase().includes(qLower) ||
          a.summary.toLowerCase().includes(qLower) ||
          a.category.toLowerCase().includes(qLower)
      ),
    [savedAffairs, qLower]
  );

  const filteredJobs = useMemo(
    () =>
      savedJobs.filter(
        (j) =>
          !qLower ||
          j.title.toLowerCase().includes(qLower) ||
          j.organization.toLowerCase().includes(qLower)
      ),
    [savedJobs, qLower]
  );

  const totalSaved =
    savedMaterials.length +
    savedQuestions.length +
    savedVideos.length +
    savedAffairs.length +
    savedJobs.length;

  const visibleCount =
    (activeTab === 'all' || activeTab === 'materials' ? filteredMaterials.length : 0) +
    (activeTab === 'all' || activeTab === 'questions' ? filteredQuestions.length : 0) +
    (activeTab === 'all' || activeTab === 'videos' ? filteredVideos.length : 0) +
    (activeTab === 'all' || activeTab === 'affairs' ? filteredAffairs.length : 0) +
    (activeTab === 'all' || activeTab === 'jobs' ? filteredJobs.length : 0);

  const handleDownloadPdf = async (mat: StudyMaterialItem) => {
    if (hasAttachedPdf(mat)) {
      setLoadingPdfId(mat.id);
      try {
        const pdfSrc = await resolveMaterialPdfSrc(mat);
        if (pdfSrc) {
          const a = document.createElement('a');
          a.href = pdfSrc;
          a.download = mat.fileName || `${mat.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          void trackMaterialEngagement(mat.id, 'download');
          showToast(`Downloading ${mat.fileName || mat.title}…`);
          return;
        }
      } catch {
        showToast('Could not download the PDF right now. Please try again.');
        return;
      } finally {
        setLoadingPdfId(null);
      }
    }

    const content = `LEARN WITH TG - Study Material Summary\nTitle: ${mat.title}\nSubject: ${mat.subject}\n\nSummary:\n${mat.summary}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${mat.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-summary.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    void trackMaterialEngagement(mat.id, 'download');
    showToast(t.hub.downloadToast.replace('{title}', mat.title));
  };

  const handlePreviewPdf = async (mat: StudyMaterialItem) => {
    setLoadingPdfId(mat.id);
    try {
      const payload = await resolveMaterialPdfPayload(mat);
      if (!payload) {
        showToast('PDF file could not be loaded.');
        return;
      }
      setPreviewPdf({ mat, title: mat.title, src: payload.src, bytes: payload.bytes });
      void trackMaterialEngagement(mat.id, 'view');
    } catch {
      showToast('Could not open PDF preview right now.');
    } finally {
      setLoadingPdfId(null);
    }
  };

  const tabs: Array<{ key: SavedTab; label: string; count: number }> = [
    { key: 'all', label: 'All Saved', count: totalSaved },
    { key: 'materials', label: 'PDFs', count: savedMaterials.length },
    { key: 'questions', label: 'Questions', count: savedQuestions.length },
    { key: 'videos', label: 'Videos', count: savedVideos.length },
    { key: 'affairs', label: 'Affairs', count: savedAffairs.length },
    { key: 'jobs', label: 'Jobs', count: savedJobs.length },
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <div className="text-xs font-bold text-[#FACC15]">
              Personal Revision Library · Synced to your account
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              My Saved &amp; Bookmarks
            </h1>
            <p className="mt-1.5 font-mono-num text-xs text-[#CBD5E1] sm:text-sm">
              {savedMaterials.length} PDFs · {savedQuestions.length} Questions · {savedVideos.length} Videos ·{' '}
              {savedAffairs.length} Affairs · {savedJobs.length} Jobs
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search saved items…"
              aria-label="Search saved items"
              className="h-11 w-full rounded-xl border border-[#24385C] bg-white pl-9 pr-3 text-sm text-[#172033] placeholder:text-[#64748B] focus:border-[#FACC15] focus:outline-none sm:h-10"
            />
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="no-scrollbar mt-5 flex max-w-full flex-nowrap gap-1.5 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white p-1.5 sm:inline-flex sm:flex-wrap dark:border-[#24385C] dark:bg-[#122443]">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors sm:min-h-[36px] sm:text-sm ${
              activeTab === tab.key
                ? 'bg-[#102544] text-white dark:bg-[#FACC15] dark:text-[#102544]'
                : 'text-[#64748B] hover:bg-[#EDF2FA] hover:text-[#102544] dark:text-[#9FB0C8] dark:hover:bg-[#16294B] dark:hover:text-white'
            }`}
          >
            <span>{tab.label}</span>
            <span className="font-mono-num opacity-80">({tab.count})</span>
          </button>
        ))}
      </div>

      {/* Empty Library State */}
      {totalSaved === 0 ? (
        <div className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-xs dark:border-[#24385C] dark:bg-[#122443]">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EDF2FA] text-[#102544] dark:bg-[#16294B] dark:text-[#FACC15]">
            <Bookmark className="h-6 w-6" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#102544] dark:text-white">
            Your saved library is empty
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-[#64748B] dark:text-[#9FB0C8]">
            Tap Save or Bookmark on PDF notes, tough test questions, video classes, current affairs, or job alerts — they will appear right here for quick revision.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <Link
              to="/materials"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FACC15] px-4 text-xs font-bold text-[#102544] hover:bg-[#EAB308]"
            >
              <FileText className="h-4 w-4" />
              <span>Browse PDFs</span>
            </Link>
            <Link
              to="/tests"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-4 text-xs font-bold text-[#102544] hover:bg-[#E2E8F0] dark:border-[#24385C] dark:bg-[#16294B] dark:text-white"
            >
              <HelpCircle className="h-4 w-4" />
              <span>Practice Tests</span>
            </Link>
            <Link
              to="/videos"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-4 text-xs font-bold text-[#102544] hover:bg-[#E2E8F0] dark:border-[#24385C] dark:bg-[#16294B] dark:text-white"
            >
              <Play className="h-4 w-4" />
              <span>Video Classes</span>
            </Link>
            <Link
              to="/affairs"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-4 text-xs font-bold text-[#102544] hover:bg-[#E2E8F0] dark:border-[#24385C] dark:bg-[#16294B] dark:text-white"
            >
              <Newspaper className="h-4 w-4" />
              <span>Current Affairs</span>
            </Link>
          </div>
        </div>
      ) : visibleCount === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No saved items match this filter"
            subtitle="Clear your search query or switch to another saved tab."
            onReset={() => {
              setQuery('');
              setActiveTab('all');
            }}
          />
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          {/* 1. Saved PDFs / Materials */}
          {(activeTab === 'all' || activeTab === 'materials') && filteredMaterials.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#102544] dark:text-white">
                  <FileText className="h-5 w-5 text-[#102544] dark:text-[#FACC15]" />
                  <span>Saved Study Materials</span>
                  <span className="font-mono-num text-sm font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                    ({filteredMaterials.length})
                  </span>
                </h2>
                <Link to="/materials" className="text-xs font-bold text-[#102544] hover:underline dark:text-[#FACC15]">
                  Browse all PDFs
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredMaterials.map((mat) => {
                  const pdfAttached = hasAttachedPdf(mat);
                  const isBusy = loadingPdfId === mat.id;
                  return (
                    <div
                      key={mat.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]"
                    >
                      <div>
                        <div className="text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                          {mat.subject} · <span className="font-mono-num">{mat.pages}</span> {t.common.pages}
                        </div>
                        <h3 className="mt-1 font-display text-base font-bold text-[#102544] dark:text-white">
                          {mat.title}
                        </h3>
                        <p className="mt-2 line-clamp-2 text-sm text-[#64748B] dark:text-[#CBD5E1]">
                          {mat.summary}
                        </p>
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {pdfAttached && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handlePreviewPdf(mat)}
                            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#102544] px-3 text-xs font-bold text-white hover:bg-[#1B3A6B] disabled:opacity-60 dark:bg-[#FACC15] dark:text-[#102544]"
                          >
                            {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
                            <span>Read PDF</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDownloadPdf(mat)}
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-3 text-xs font-bold text-[#102544] hover:bg-[#E2E8F0] disabled:opacity-60 dark:border-[#24385C] dark:bg-[#16294B] dark:text-white"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            toggleSaveMaterial(mat.id);
                            showToast('Removed from saved PDFs.');
                          }}
                          aria-label={`Remove ${mat.title} from saved`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#64748B] hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-[#24385C] dark:text-[#9FB0C8] dark:hover:bg-red-950/30 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2. Saved Questions */}
          {(activeTab === 'all' || activeTab === 'questions') && filteredQuestions.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#102544] dark:text-white">
                  <Star className="h-5 w-5 fill-[#FACC15] text-[#EAB308]" />
                  <span>Bookmarked Questions</span>
                  <span className="font-mono-num text-sm font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                    ({filteredQuestions.length})
                  </span>
                </h2>
                <Link to="/tests" className="text-xs font-bold text-[#102544] hover:underline dark:text-[#FACC15]">
                  Practice in Tests
                </Link>
              </div>
              <div className="space-y-3">
                {filteredQuestions.map((qItem, idx) => {
                  const isOpen = Boolean(revealedAnswers[qItem.id]);
                  return (
                    <div
                      key={qItem.id}
                      className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                            Q<span className="font-mono-num">{idx + 1}</span> · {qItem.subjectName}
                            {qItem.language ? ` · ${qItem.language}` : ''}
                          </div>
                          <h3 className="mt-1.5 text-base font-bold leading-snug text-[#172033] dark:text-white">
                            {qItem.question}
                          </h3>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedAnswers((prev) => ({
                                ...prev,
                                [qItem.id]: !prev[qItem.id],
                              }))
                            }
                            className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-3 text-xs font-bold text-[#102544] hover:bg-[#E2E8F0] dark:border-[#24385C] dark:bg-[#16294B] dark:text-[#FACC15]"
                          >
                            {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                            <span>{isOpen ? 'Hide Answer' : 'Show Answer'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              toggleBookmarkQuestion(qItem.id);
                              showToast('Question bookmark removed.');
                            }}
                            aria-label="Remove question bookmark"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#64748B] hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-[#24385C] dark:text-[#9FB0C8] dark:hover:bg-red-950/30 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="mt-4 space-y-2 border-t border-[#E2E8F0] pt-4 dark:border-[#24385C]">
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {qItem.options.map((opt, oIdx) => {
                              const isCorrect = oIdx === qItem.correctIndex;
                              return (
                                <div
                                  key={`${qItem.id}_${oIdx}`}
                                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs sm:text-sm ${
                                    isCorrect
                                      ? 'border-emerald-300 bg-emerald-50 font-bold text-emerald-900 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#9FB0C8]'
                                  }`}
                                >
                                  <span className="font-mono-num font-bold">{'ABCD'[oIdx]}.</span>
                                  <span className="flex-1">{opt}</span>
                                  {isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />}
                                </div>
                              );
                            })}
                          </div>
                          {qItem.explanation && (
                            <p className="rounded-xl bg-[#F4F7FC] p-3 text-xs leading-relaxed text-[#475569] dark:bg-[#0B1730] dark:text-[#CBD5E1]">
                              <strong className="text-[#102544] dark:text-[#FACC15]">Explanation:</strong>{' '}
                              {qItem.explanation}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3. Saved Videos */}
          {(activeTab === 'all' || activeTab === 'videos') && filteredVideos.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#102544] dark:text-white">
                  <Play className="h-5 w-5 text-[#102544] dark:text-[#FACC15]" />
                  <span>Saved Video Classes</span>
                  <span className="font-mono-num text-sm font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                    ({filteredVideos.length})
                  </span>
                </h2>
                <Link to="/videos" className="text-xs font-bold text-[#102544] hover:underline dark:text-[#FACC15]">
                  Browse all videos
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredVideos.map((video) => (
                  <div
                    key={video.id}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs dark:border-[#24385C] dark:bg-[#122443]"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          recordVideoWatch(video.id);
                          setActiveVideo(video);
                        }}
                        className="block w-full text-left"
                      >
                        <YouTubeThumbnail
                          videoId={video.youtubeVideoId}
                          customThumbnailUrl={video.thumbnailUrl}
                          title={video.title}
                          isShort={video.isShort}
                        />
                      </button>
                      <div className="p-4">
                        <div className="text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                          {video.category}
                          {video.isShort ? ' · Short' : ''}
                          {video.duration ? ` · ${video.duration}` : ''}
                        </div>
                        <h3 className="mt-1 line-clamp-2 font-display text-base font-bold text-[#102544] dark:text-white">
                          {video.title}
                        </h3>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 px-4 pb-4">
                      <button
                        type="button"
                        onClick={() => {
                          recordVideoWatch(video.id);
                          setActiveVideo(video);
                        }}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FACC15] px-3 text-xs font-bold text-[#102544] hover:bg-[#EAB308]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Watch</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          toggleFavoriteVideo(video.id);
                          showToast('Removed from saved videos.');
                        }}
                        aria-label={`Remove ${video.title} from saved videos`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#64748B] hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-[#24385C] dark:text-[#9FB0C8] dark:hover:bg-red-950/30 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 4. Saved Current Affairs */}
          {(activeTab === 'all' || activeTab === 'affairs') && filteredAffairs.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#102544] dark:text-white">
                  <Newspaper className="h-5 w-5 text-[#102544] dark:text-[#FACC15]" />
                  <span>Saved Current Affairs</span>
                  <span className="font-mono-num text-sm font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                    ({filteredAffairs.length})
                  </span>
                </h2>
                <Link to="/affairs" className="text-xs font-bold text-[#102544] hover:underline dark:text-[#FACC15]">
                  All Current Affairs
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredAffairs.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#24385C] dark:bg-[#122443]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#102544] dark:text-[#FACC15]">
                          {item.category} · {item.period}
                        </span>
                        <span className="font-mono-num text-[#64748B] dark:text-[#9FB0C8]">
                          {item.date}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-display text-base font-bold text-[#102544] dark:text-white">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                        {item.summary}
                      </p>
                    </div>
                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          toggleSaveAffair(item.id);
                          showToast('Removed from saved current affairs.');
                        }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3 text-xs font-semibold text-[#64748B] hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-[#24385C] dark:text-[#9FB0C8] dark:hover:bg-red-950/30 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* 5. Saved Jobs & Alerts */}
          {(activeTab === 'all' || activeTab === 'jobs') && filteredJobs.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#102544] dark:text-white">
                  <Briefcase className="h-5 w-5 text-[#102544] dark:text-[#FACC15]" />
                  <span>Saved Job Alerts</span>
                  <span className="font-mono-num text-sm font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                    ({filteredJobs.length})
                  </span>
                </h2>
                <Link to="/jobs" className="text-xs font-bold text-[#102544] hover:underline dark:text-[#FACC15]">
                  All Job Updates
                </Link>
              </div>
              <div className="space-y-3">
                {filteredJobs.map((job) => (
                  <div
                    key={job.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:flex-row sm:items-center dark:border-[#24385C] dark:bg-[#122443]"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                        {job.tab} · {job.organization}
                      </div>
                      <h3 className="mt-1 font-display text-base font-bold text-[#102544] dark:text-white">
                        {job.title}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#64748B] dark:text-[#9FB0C8]">
                        <span>
                          Published: <strong className="font-mono-num text-[#102544] dark:text-white">{job.publishedDate}</strong>
                        </span>
                        <span>
                          Deadline: <strong className="font-mono-num text-[#102544] dark:text-[#FACC15]">{job.deadline}</strong>
                        </span>
                        {job.eligibility && <span>Eligibility: {job.eligibility}</span>}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {job.officialLink ? (
                        <a
                          href={job.officialLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FACC15] px-3.5 text-xs font-bold text-[#102544] hover:bg-[#EAB308]"
                        >
                          <span>Notice</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <Link
                          to="/jobs"
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#FACC15] px-3.5 text-xs font-bold text-[#102544] hover:bg-[#EAB308]"
                        >
                          <span>View Details</span>
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          toggleSaveJob(job.id);
                          showToast('Removed from saved jobs.');
                        }}
                        aria-label={`Remove ${job.title} from saved jobs`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#64748B] hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-[#24385C] dark:text-[#9FB0C8] dark:hover:bg-red-950/30 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {previewPdf && (
        <PdfViewerModal
          title={previewPdf.title}
          src={previewPdf.src}
          bytes={previewPdf.bytes}
          closeLabel={t.nav.close}
          onDownload={() => void handleDownloadPdf(previewPdf.mat)}
          onClose={() => setPreviewPdf(null)}
        />
      )}

      {activeVideo && (
        <VideoPlayerModal
          video={activeVideo}
          relatedVideos={savedVideos.filter((v) => v.id !== activeVideo.id).slice(0, 6)}
          isFavorite={(state.favoriteVideos || []).includes(activeVideo.id)}
          onToggleFavorite={toggleFavoriteVideo}
          onSelectVideo={(v) => {
            recordVideoWatch(v.id);
            setActiveVideo(v);
          }}
          onClose={() => setActiveVideo(null)}
        />
      )}
    </div>
  );
};
