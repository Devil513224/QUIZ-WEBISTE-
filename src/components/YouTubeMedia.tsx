import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Calendar,
  Clock,
  ExternalLink,
  Film,
  Loader2,
  Play,
  Star,
  Tag,
  X,
} from 'lucide-react';
import type { VideoItem } from '../data/demoData';
import {
  getYouTubeEmbedUrl,
  getYouTubeThumbnails,
  isValidHttpsUrl,
} from '../utils/youtube';

export const YouTubePlayBadgeIcon: React.FC<{
  className?: string;
  strokeWidth?: number;
}> = ({ className = 'h-5 w-5', strokeWidth = 2 }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="2.5" y="4.5" width="19" height="15" rx="4" />
    <polygon points="10 9 16 12 10 15 10 9" fill="currentColor" stroke="none" />
  </svg>
);

export const YouTubeThumbnail: React.FC<{
  videoId: string;
  customThumbnailUrl?: string;
  title: string;
  isShort?: boolean;
  className?: string;
}> = ({ videoId, customThumbnailUrl, title, isShort, className = '' }) => {
  const candidates = useMemo(() => {
    const list: string[] = [];
    if (customThumbnailUrl && isValidHttpsUrl(customThumbnailUrl)) {
      list.push(customThumbnailUrl.trim());
    }
    list.push(...getYouTubeThumbnails(videoId));
    return list;
  }, [videoId, customThumbnailUrl]);

  const [candidateIdx, setCandidateIdx] = useState(0);

  useEffect(() => {
    setCandidateIdx(0);
  }, [videoId, customThumbnailUrl]);

  const activeSrc = candidates[candidateIdx];

  if (!activeSrc) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-[#102544] p-4 text-center text-white ${className}`}
      >
        <Film className="mb-2 h-8 w-8 text-[#FACC15]" />
        <span className="line-clamp-2 text-xs font-semibold text-[#CBD5E1]">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={title}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={(e) => {
        // YouTube serves a 120x90 grey placeholder when maxresdefault does not exist
        if (
          e.currentTarget.naturalWidth > 0 &&
          e.currentTarget.naturalWidth <= 120 &&
          activeSrc.includes('maxresdefault.jpg') &&
          candidateIdx + 1 < candidates.length
        ) {
          setCandidateIdx((prev) => prev + 1);
        }
      }}
      onError={() => {
        if (candidateIdx < candidates.length) {
          setCandidateIdx((prev) => prev + 1);
        }
      }}
      className={`h-full w-full ${isShort ? 'object-cover object-center' : 'object-cover'} ${className}`}
    />
  );
};

interface VideoPlayerModalProps {
  video: VideoItem;
  relatedVideos: VideoItem[];
  isFavorite: boolean;
  onToggleFavorite: (videoId: string) => void;
  onSelectVideo: (video: VideoItem) => void;
  onClose: () => void;
}

export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({
  video,
  relatedVideos,
  isFavorite,
  onToggleFavorite,
  onSelectVideo,
  onClose,
}) => {
  const [iframeLoaded, setIframeLoaded] = useState(false);

  useEffect(() => {
    setIframeLoaded(false);
  }, [video.id, video.youtubeVideoId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const baseEmbed = getYouTubeEmbedUrl(video.youtubeVideoId);
  const embedSrc = baseEmbed ? `${baseEmbed}?rel=0&modestbranding=1&autoplay=1` : '';
  const watchUrl =
    video.youtubeUrl && isValidHttpsUrl(video.youtubeUrl)
      ? video.youtubeUrl
      : video.youtubeVideoId
        ? `https://www.youtube.com/watch?v=${video.youtubeVideoId}`
        : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0B1730]/85 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 my-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#24385C] dark:bg-[#122443]">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#102544] px-4 py-3 text-white sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FACC15] text-[#102544]">
              <Play className="h-4 w-4 fill-current" />
            </span>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold sm:text-base">
                {video.title}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-[#CBD5E1]">
                <span>{video.category}</span>
                {video.isShort && <span>· Short</span>}
                {video.duration && <span>· {video.duration}</span>}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleFavorite(video.id)}
              aria-label={isFavorite ? 'Remove from saved videos' : 'Save video'}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                isFavorite
                  ? 'border-[#FACC15] bg-[#FACC15] text-[#102544]'
                  : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
              <span className="hidden sm:inline">{isFavorite ? 'Saved' : 'Save'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to videos"
              className="inline-flex h-9 items-center gap-1 rounded-xl bg-white/10 px-3 text-xs font-bold text-white transition-colors hover:bg-white/20"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        {/* Responsive Embedded YouTube Player */}
        <div className="bg-[#081124] p-2 sm:p-4">
          {embedSrc ? (
            <div
              className={`relative overflow-hidden rounded-xl bg-black shadow-lg ${
                video.isShort
                  ? 'mx-auto aspect-[9/16] max-h-[68vh] w-full max-w-[360px]'
                  : 'aspect-video w-full'
              }`}
            >
              {!iframeLoaded && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#0B1730] text-white">
                  <Loader2 className="h-7 w-7 animate-spin text-[#FACC15]" />
                  <span className="text-xs font-medium text-[#CBD5E1]">
                    Loading YouTube player…
                  </span>
                </div>
              )}
              <iframe
                key={video.youtubeVideoId}
                src={embedSrc}
                title={video.title}
                onLoad={() => setIframeLoaded(true)}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
          ) : (
            <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl bg-[#0B1730] p-6 text-center text-white">
              <Film className="mb-2 h-9 w-9 text-[#FACC15]" />
              <p className="font-display text-base font-bold">
                Video stream is unavailable for embedding
              </p>
              <p className="mt-1 text-xs text-[#CBD5E1]">
                This video may be restricted or removed on YouTube.
              </p>
            </div>
          )}

          {watchUrl && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#9FB0C8]">
              <span>
                If playback is restricted by the channel owner, open it directly on YouTube.
              </span>
              <a
                href={watchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#FACC15] hover:underline"
              >
                <span>Open on YouTube</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>

        {/* Metadata & Description */}
        <div className="space-y-4 p-4 sm:p-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-md bg-[#EDF2FA] px-2.5 py-1 text-[#102544] dark:bg-[#16294B] dark:text-[#FACC15]">
                {video.category}
              </span>
              {video.featured && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                  <Star className="h-3 w-3 fill-current" />
                  Featured
                </span>
              )}
              {video.duration && (
                <span className="inline-flex items-center gap-1 font-mono-num text-[#64748B] dark:text-[#9FB0C8]">
                  <Clock className="h-3.5 w-3.5" />
                  {video.duration}
                </span>
              )}
              {video.updatedAt && video.updatedAt !== '—' && (
                <span className="inline-flex items-center gap-1 font-mono-num text-[#64748B] dark:text-[#9FB0C8]">
                  <Calendar className="h-3.5 w-3.5" />
                  {video.updatedAt.slice(0, 10)}
                </span>
              )}
            </div>

            <h2 className="mt-2 font-display text-xl font-extrabold text-[#102544] sm:text-2xl dark:text-white">
              {video.title}
            </h2>

            {video.description && (
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                {video.description}
              </p>
            )}

            {video.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-[#64748B] dark:text-[#9FB0C8]" />
                {video.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-xs font-medium text-[#475569] dark:border-[#24385C] dark:bg-[#0B1730] dark:text-[#9FB0C8]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Related / Recommended Videos */}
          {relatedVideos.length > 0 && (
            <div className="border-t border-[#E2E8F0] pt-4 dark:border-[#24385C]">
              <h3 className="mb-3 font-display text-sm font-bold text-[#102544] dark:text-white">
                Related Videos
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {relatedVideos.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectVideo(rel)}
                    className="group flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-left transition-colors hover:border-[#102544] dark:border-[#24385C] dark:bg-[#0B1730] dark:hover:border-[#FACC15]"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-[#102544]">
                      <YouTubeThumbnail
                        videoId={rel.youtubeVideoId}
                        customThumbnailUrl={rel.thumbnailUrl}
                        title={rel.title}
                        isShort={rel.isShort}
                        className="transition-transform duration-300 group-hover:scale-105"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity group-hover:opacity-100">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FACC15] text-[#102544] shadow-md">
                          <Play className="h-4 w-4 fill-current" />
                        </span>
                      </span>
                      {rel.duration && (
                        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-white">
                          {rel.duration}
                        </span>
                      )}
                    </div>
                    <div className="p-2.5">
                      <div className="text-[11px] font-semibold text-[#64748B] dark:text-[#FACC15]">
                        {rel.category}
                      </div>
                      <div className="mt-0.5 line-clamp-2 text-xs font-bold text-[#102544] dark:text-white">
                        {rel.title}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
