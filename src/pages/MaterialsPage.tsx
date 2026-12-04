import React, { useMemo, useState } from 'react';
import { Bookmark, Download, Eye, FileText, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DemoLabel, EmptyState } from '../components/CommonUI';
import { PdfViewerModal } from '../components/PdfViewerModal';
import { type StudyMaterialItem } from '../data/demoData';
import { resolveMaterialPdfPayload, resolveMaterialPdfSrc } from '../firebase';

const PAGE_SIZE = 8;

const hasAttachedPdf = (mat: StudyMaterialItem): boolean =>
  Boolean(mat.pdfUrl || mat.pdfDataUrl || (mat.pdfChunkCount && mat.pdfChunkCount > 0));

export const MaterialsPage: React.FC = () => {
  const { state, t, toggleSaveMaterial, trackMaterialEngagement, showToast } = useApp();
  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [savedOnly, setSavedOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loadingPdfId, setLoadingPdfId] = useState<string | null>(null);
  const [previewPdf, setPreviewPdf] = useState<{
    mat: StudyMaterialItem;
    title: string;
    src: string;
    bytes?: Uint8Array;
  } | null>(null);

  const publishedMaterials = useMemo(
    () => state.materials.filter((m) => m.published),
    [state.materials]
  );

  const subjects = useMemo(
    () => ['All', ...Array.from(new Set(publishedMaterials.map((m) => m.subject)))],
    [publishedMaterials]
  );

  const savedCount = useMemo(
    () => publishedMaterials.filter((m) => state.savedMaterials.includes(m.id)).length,
    [publishedMaterials, state.savedMaterials]
  );

  const filtered = publishedMaterials.filter((m) => {
    if (savedOnly && !state.savedMaterials.includes(m.id)) return false;
    const matchSub = subjectFilter === 'All' || m.subject === subjectFilter;
    const matchQ =
      !query.trim() ||
      m.title.toLowerCase().includes(query.toLowerCase()) ||
      m.subject.toLowerCase().includes(query.toLowerCase());
    return matchSub && matchQ;
  });

  const shownMaterials = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  const handleDownload = async (mat: StudyMaterialItem) => {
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

    const content = `LEARN WITH TG - Study Material Summary\nTitle: ${mat.title}\nSubject: ${mat.subject}\n\nSummary:\n${mat.summary}\n\nNote: Sample summary. Admin can upload the full PDF file from Admin Panel.`;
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

  const handlePreview = async (mat: StudyMaterialItem) => {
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

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-[#1B3A6B] bg-[#102544] p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="text-xs font-bold text-[#FACC15]">
              PDF Study Notes &amp; Revision Capsules
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              {t.hub.materialsTitle}
            </h1>
            <p className="mt-1.5 text-sm text-[#CBD5E1]">{t.hub.materialsSub}</p>
          </div>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder={t.hub.searchMaterials}
            aria-label={t.hub.searchMaterials}
            className="h-11 w-full rounded-xl border border-[#24385C] bg-white px-3.5 text-sm text-[#172033] placeholder:text-[#64748B] focus:border-[#FACC15] focus:outline-none sm:h-10 sm:w-72"
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar flex max-w-full flex-nowrap gap-1.5 overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white p-1.5 sm:inline-flex sm:flex-wrap dark:border-[#24385C] dark:bg-[#122443]">
          {subjects.map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => {
                setSubjectFilter(sub);
                setVisibleCount(PAGE_SIZE);
              }}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors sm:min-h-[36px] sm:text-sm ${
                subjectFilter === sub
                  ? 'bg-[#102544] text-white dark:bg-[#FACC15] dark:text-[#102544]'
                  : 'text-[#64748B] hover:bg-[#EDF2FA] hover:text-[#102544] dark:text-[#9FB0C8] dark:hover:bg-[#16294B] dark:hover:text-white'
              }`}
            >
              {sub === 'All' ? t.common.all : sub}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setSavedOnly((prev) => !prev);
            setVisibleCount(PAGE_SIZE);
          }}
          aria-pressed={savedOnly}
          className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors sm:min-h-[36px] sm:text-sm ${
            savedOnly
              ? 'border-[#102544] bg-[#102544] text-[#FACC15] dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#102544]'
              : 'border-[#E2E8F0] bg-white text-[#102544] hover:bg-[#EDF2FA] dark:border-[#24385C] dark:bg-[#122443] dark:text-white dark:hover:bg-[#16294B]'
          }`}
        >
          <Bookmark className={`h-3.5 w-3.5 ${savedOnly ? 'fill-current' : ''}`} />
          <span>Saved</span>
          <span className="font-mono-num">({savedCount})</span>
        </button>
      </div>

      <div className="mt-6">
        {filtered.length === 0 ? (
          <EmptyState onReset={() => { setQuery(''); setSubjectFilter('All'); setSavedOnly(false); setVisibleCount(PAGE_SIZE); }} />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {shownMaterials.map((mat) => {
                const isSaved = state.savedMaterials.includes(mat.id);
                const pdfAttached = hasAttachedPdf(mat);
                const isBusy = loadingPdfId === mat.id;
                return (
                  <div
                    key={mat.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition-all hover:border-[#102544]/40 hover:shadow-md dark:border-[#24385C] dark:bg-[#122443] dark:hover:border-[#FACC15]/50"
                  >
                    <div>
                      {pdfAttached ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#16A36A]">
                          <FileText className="h-3.5 w-3.5" />
                          <span>{mat.fileName ? `PDF · ${mat.fileName}` : 'PDF Attached'}</span>
                        </span>
                      ) : (
                        <DemoLabel text={`${t.common.demo} PDF`} />
                      )}
                      <h2 className="mt-1.5 font-display text-lg font-bold text-[#102544] dark:text-white">
                        {mat.title}
                      </h2>
                      <p className="mt-1 text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                        {mat.subject} · <span className="font-mono-num">{mat.pages}</span> {t.common.pages}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
                        <span className="inline-flex items-center gap-1" title="Total views">
                          <Eye className="h-3.5 w-3.5 text-[#102544] dark:text-[#FACC15]" />
                          <span className="font-mono-num text-[#102544] dark:text-white">
                            {(mat.viewCount || 0).toLocaleString()}
                          </span>
                          <span>views</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1" title="Total downloads">
                          <Download className="h-3.5 w-3.5 text-[#16A36A]" />
                          <span className="font-mono-num text-[#102544] dark:text-white">
                            {(mat.downloadCount || 0).toLocaleString()}
                          </span>
                          <span>downloads</span>
                        </span>
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
                        {mat.summary}
                      </p>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDownload(mat)}
                        className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FACC15] px-3 text-xs font-bold text-[#102544] transition-transform active:scale-[0.98] hover:bg-[#EAB308] disabled:opacity-70 sm:h-9"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                        <span>{isBusy ? 'Loading…' : t.hub.download}</span>
                      </button>
                      {pdfAttached && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handlePreview(mat)}
                          aria-label={`Preview ${mat.title}`}
                          className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#EDF2FA] px-3 text-xs font-bold text-[#102544] hover:bg-[#E2E8F0] disabled:opacity-70 sm:h-9 sm:min-w-0 sm:px-2.5 dark:border-[#24385C] dark:bg-[#16294B] dark:text-white dark:hover:bg-[#1E355E]"
                        >
                          <Eye className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleSaveMaterial(mat.id)}
                        aria-pressed={isSaved}
                        className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors sm:h-9 ${
                          isSaved
                            ? 'border-[#102544] bg-[#102544] text-[#FACC15] dark:border-[#FACC15] dark:bg-[#16294B]'
                            : 'border-[#E2E8F0] bg-white text-[#172033] hover:bg-[#F4F7FC] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#F1F5F9] dark:hover:bg-[#16294B]'
                        }`}
                      >
                        <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
                        <span>{isSaved ? t.hub.savedBtn : t.hub.saveBtn}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {hasMore && (
              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-6 text-sm font-bold text-[#102544] transition-colors hover:bg-[#EDF2FA] dark:border-[#24385C] dark:bg-[#122443] dark:text-[#FACC15] dark:hover:bg-[#16294B]"
                >
                  Load More Materials ({filtered.length - shownMaterials.length} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Embedded PDF.js Reader Modal */}
      {previewPdf && (
        <PdfViewerModal
          title={previewPdf.title}
          src={previewPdf.src}
          bytes={previewPdf.bytes}
          closeLabel={t.nav.close}
          onDownload={() => void handleDownload(previewPdf.mat)}
          onClose={() => setPreviewPdf(null)}
        />
      )}
    </div>
  );
};
