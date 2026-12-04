import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  Bookmark,
  Calendar,
  Clock,
  Film,
  History,
  Play,
  Plus,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEFAULT_VIDEO_CATEGORIES, type VideoItem } from '../data/demoData';
import { EmptyState, ErrorState } from '../components/CommonUI';
import {
  VideoPlayerModal,
  YouTubePlayBadgeIcon,
  YouTubeThumbnail,
} from '../components/YouTubeMedia';

type DiscoveryFilter = 'all' | 'latest' | 'featured' | 'favorites' | 'recent';
type SortOption = 'newest' | 'oldest' | 'alpha';

const PAGE_SIZE = 12;

export const VideosPage: React.FC = () => {
  const {
    state,
    isAdmin,
    videosLoading,
    videosError,
    videosRulePending,
    toggleFavoriteVideo,
    recordVideoWatch,
  } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const [queryText, setQueryText] = useState(() => searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(
    () => searchParams.get('category') || 'All Videos'
  );
  const [discoveryFilter, setDiscoveryFilter] = useState<DiscoveryFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);

  const publishedVideos = useMemo(
    () => state.videos.filter((v) => v.published && v.youtubeVideoId),
    [state.videos]
  );

  // Sync deep-linked ?v=videoId once videos arrive
  useEffect(() => {
    const paramId = searchParams.get('v');
    if (!paramId || activeVideo) return;
    const found = publishedVideos.find((v) => v.id === paramId || v.youtubeVideoId === paramId);
    if (found) {
      setActiveVideo(found);
      recordVideoWatch(found.id);
    }
  }, [searchParams, publishedVideos, activeVideo, recordVideoWatch]);

  // Dynamic categories managed via Admin Studio + Video Categories + Published Video categories
  const categoryOptions = useMemo(() => {
    const seen = new Map<string, string>();
    const addCat = (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) seen.set(key, trimmed);
    };

    (state.adminTables.categories || [])
      .filter((row) => row.pub !== false)
      .forEach((row) => addCat(String(row.name || '')));

    DEFAULT_VIDEO_CATEGORIES.forEach(addCat);
    publishedVideos.forEach((v) => addCat(v.category));

    return ['All Videos', ...Array.from(seen.values())];
  }, [state.adminTables.categories, publishedVideos]);

  const recentWeekCount = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return publishedVideos.filter((v) => (v.createdAtMs || 0) >= cutoff).length;
  }, [publishedVideos]);

  const favoriteSet = useMemo(() => new Set(state.favoriteVideos || []), [state.favoriteVideos]);
  const recentOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    (state.recentVideos || []).forEach((id, idx) => map.set(id, idx));
    return map;
  }, [state.recentVideos]);

  const filteredVideos = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const catLower = selectedCategory.toLowerCase();

    const list = publishedVideos.filter((v) => {
      if (selectedCategory !== 'All Videos' && v.category.toLowerCase() !== catLower) {
        return false;
      }
      if (discoveryFilter === 'featured' && !v.featured) {
        return false;
      }
      if (discoveryFilter === 'favorites' && !favoriteSet.has(v.id)) {
        return false;
      }
      if (discoveryFilter === 'recent' && !recentOrderMap.has(v.id)) {
        return false;
      }
      if (q) {
        const hay = [v.title, v.category, v.description, ...(v.tags || [])]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (discoveryFilter === 'recent') {
      return [...list].sort(
        (a, b) => (recentOrderMap.get(a.id) ?? 9999) - (recentOrderMap.get(b.id) ?? 9999)
      );
    }

    if (discoveryFilter === 'latest') {
      return [...list].sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    }

    return [...list].sort((a, b) => {
      if (sortBy === 'alpha') {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === 'oldest') {
        return (a.createdAtMs || 0) - (b.createdAtMs || 0);
      }
      // newest first; keep featured pinned gently only when viewing 'all' with no active search
      return (b.createdAtMs || 0) - (a.createdAtMs || 0);
    });
  }, [
    publishedVideos,
    selectedCategory,
    discoveryFilter,
    favoriteSet,
    recentOrderMap,
    queryText,
    sortBy,
  ]);

  const visibleVideos = useMemo(
    () => filteredVideos.slice(0, visibleLimit),
    [filteredVideos, visibleLimit]
  );

  const hasMore = visibleVideos.length < filteredVideos.length;

  const relatedVideos = useMemo(() => {
    if (!activeVideo) return [];
    const activeTags = new Set(activeVideo.tags.map((t) => t.toLowerCase()));
    return publishedVideos
      .filter((v) => v.id !== activeVideo.id)
      .map((v) => {
        let score = 0;
        if (v.category.toLowerCase() === activeVideo.category.toLowerCase()) score += 4;
        v.tags.forEach((t) => {
          if (activeTags.has(t.toLowerCase())) score += 2;
        });
        if (v.featured) score += 1;
        return { video: v, score };
      })
      .sort((a, b) => b.score - a.score || (b.video.createdAtMs || 0) - (a.video.createdAtMs || 0))
      .slice(0, 3)
      .map((entry) => entry.video);
  }, [activeVideo, publishedVideos]);

  const openVideoPlayer = (video: VideoItem) => {
    setActiveVideo(video);
    recordVideoWatch(video.id);
    const next = new URLSearchParams(searchParams);
    next.set('v', video.id);
    setSearchParams(next, { replace: true });
  };

  const closeVideoPlayer = () => {
    setActiveVideo(null);
    if (searchParams.has('v')) {
      const next = new URLSearchParams(searchParams);
      next.delete('v');
      setSearchParams(next, { replace: true });
    }
  };

  const resetFilters = () => {
    setQueryText('');
    setSelectedCategory('All Videos');
    setDiscoveryFilter('all');
    setSortBy('newest');
    setVisibleLimit(PAGE_SIZE);
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#1B3A6B] bg-[#102544] p-5 text-white shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FACC15]">
              <YouTubePlayBadgeIcon className="h-4 w-4" />
              <span>Free Educational Video Library</span>
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              Learn With TG Videos
            </h1>
            <p className="mt-1 text-sm text-[#CBD5E1] sm:text-base">
              Watch. Learn. Practice. Grow.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-semibold text-[#CBD5E1]">
              <span className="inline-flex items-center gap-1.5 font-mono-num">
                <Film className="h-4 w-4 text-[#FACC15]" />
                <span>{publishedVideos.length} Published Videos</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono-num">
                <Sparkles className="h-4 w-4 text-[#FACC15]" />
                <span>
                  {recentWeekCount > 0
                    ? `${recentWeekCount} Added This Week`
                    : `${publishedVideos.filter((v) => v.featured).length} Featured Classes`}
                </span>
              </span>
              {isAdmin && (
                <Link
                  to="/admin/videos"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#FACC15] px-2.5 py-1 text-xs font-bold text-[#102544] hover:bg-[#EAB308]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Manage Videos</span>
                </Link>
              )}
            </div>
          </div>

          {/* Inline Search Field */}
          <div className="w-full lg:max-w-sm">
            <label htmlFor="video-library-search" className="sr-only">
              Search videos
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9FB0C8]" />
              <input
                id="video-library-search"
                type="search"
                value={queryText}
                onChange={(e) => {
                  setQueryText(e.target.value);
                  setVisibleLimit(PAGE_SIZE);
                }}
                placeholder="Search classes, topics, GK, Java…"
                className="h-11 w-full rounded-xl border border-[#24385C] bg-[#0B1730] pl-10 pr-10 text-sm text-white placeholder-[#9FB0C8] focus:border-[#FACC15] focus:outline-none"
              />
              {queryText && (
                <button
                  type="button"
                  onClick={() => setQueryText('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#9FB0C8] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {videosRulePending && isAdmin && (
        <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-medium text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
          Firestore rule publish pending for the <code className="font-mono font-bold">videos</code>{' '}
          collection. Deploy the updated <code className="font-mono font-bold">firestore.rules</code>{' '}
          in Firebase Console to enable live public video streaming.
        </div>
      )}

      {/* Dynamic Category Filter Strip */}
      <div className="mt-5">
        <div
          role="tablist"
          aria-label="Video categories"
          className="flex gap-2 overflow-x-auto pb-2 sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          {categoryOptions.map((category) => {
            const active = selectedCategory.toLowerCase() === category.toLowerCase();
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedCategory(category);
                  setVisibleLimit(PAGE_SIZE);
                }}
                className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-xl border px-3.5 text-xs font-bold transition-colors ${
                  active
                    ? 'border-[#102544] bg-[#102544] text-white dark:border-[#FACC15] dark:bg-[#FACC15] dark:text-[#102544]'
                    : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#102544]/40 hover:text-[#102544] dark:border-[#24385C] dark:bg-[#122443] dark:text-[#CBD5E1] dark:hover:border-[#FACC15]/50'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      {/* Discovery Tabs & Sort Controls */}
      <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-[#24385C] dark:bg-[#122443]">
        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0">
          {(
            [
              { key: 'all', label: 'All Videos', icon: Film },
              { key: 'latest', label: 'Latest Videos', icon: Clock },
              { key: 'featured', label: 'Featured Videos', icon: Star },
              {
                key: 'favorites',
                label: `Favorites (${(state.favoriteVideos || []).filter((id) => publishedVideos.some((v) => v.id === id)).length})`,
                icon: Bookmark,
              },
              {
                key: 'recent',
                label: `History (${(state.recentVideos || []).filter((id) => publishedVideos.some((v) => v.id === id)).length})`,
                icon: History,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = discoveryFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setDiscoveryFilter(tab.key);
                  setVisibleLimit(PAGE_SIZE);
                }}
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#EDF2FA] text-[#102544] dark:bg-[#16294B] dark:text-[#FACC15]'
                    : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#102544] dark:text-[#9FB0C8] dark:hover:bg-[#16294B] dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
          <span className="font-mono-num text-xs font-semibold text-[#64748B] dark:text-[#9FB0C8]">
            {filteredVideos.length} result{filteredVideos.length === 1 ? '' : 's'}
          </span>
          <div className="relative flex items-center">
            <ArrowUpDown className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#64748B] dark:text-[#9FB0C8]" />
            <select
              aria-label="Sort videos"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              disabled={discoveryFilter === 'recent'}
              className="h-9 cursor-pointer rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-8 pr-3 text-xs font-bold text-[#102544] disabled:opacity-60 dark:border-[#24385C] dark:bg-[#0B1730] dark:text-white"
            >
              <option value="newest">Recently Added</option>
              <option value="oldest">Oldest First</option>
              <option value="alpha">Alphabetical Order</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Content Area: Loading / Error / Empty / Grid */}
      <div className="mt-6">
        {videosLoading && publishedVideos.length === 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white dark:border-[#24385C] dark:bg-[#122443]"
              >
                <div className="aspect-video w-full bg-[#EDF2FA] dark:bg-[#16294B]" />
                <div className="space-y-2.5 p-4">
                  <div className="h-3 w-24 rounded bg-[#EDF2FA] dark:bg-[#16294B]" />
                  <div className="h-5 w-4/5 rounded bg-[#EDF2FA] dark:bg-[#16294B]" />
                  <div className="h-3.5 w-full rounded bg-[#EDF2FA] dark:bg-[#16294B]" />
                  <div className="h-9 w-full rounded-xl bg-[#EDF2FA] dark:bg-[#16294B]" />
                </div>
              </div>
            ))}
          </div>
        ) : videosError && publishedVideos.length === 0 ? (
          <ErrorState message={videosError} />
        ) : filteredVideos.length === 0 ? (
          publishedVideos.length === 0 ? (
            <EmptyState
              title="Video classes are coming soon"
              subtitle="No published YouTube classes are live yet. Check back shortly for free GK, Computer, Science, and exam preparation lessons."
              actionLabel={isAdmin ? 'Add First Video in Admin' : undefined}
              onAction={
                isAdmin
                  ? () => {
                      window.location.assign('/admin/videos');
                    }
                  : undefined
              }
            />
          ) : (
            <EmptyState
              title="No matching videos found"
              subtitle="Try a different keyword, switch category, or reset your active filters."
              onReset={resetFilters}
            />
          )
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleVideos.map((video) => {
                const isFav = favoriteSet.has(video.id);
                return (
                  <article
                    key={video.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs transition-all hover:border-[#102544]/40 hover:shadow-md dark:border-[#24385C] dark:bg-[#122443] dark:hover:border-[#FACC15]/50"
                  >
                    {/* Lazy-loaded Thumbnail Container (zero iframe until clicked) */}
                    <div className="relative aspect-video w-full overflow-hidden bg-[#102544]">
                      <button
                        type="button"
                        onClick={() => openVideoPlayer(video)}
                        aria-label={`Play ${video.title}`}
                        className="block h-full w-full text-left focus:outline-none"
                      >
                        <YouTubeThumbnail
                          videoId={video.youtubeVideoId}
                          customThumbnailUrl={video.thumbnailUrl}
                          title={video.title}
                          isShort={video.isShort}
                          className="transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors group-hover:bg-black/35">
                          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FACC15] text-[#102544] shadow-lg transition-transform group-hover:scale-110">
                            <Play className="ml-0.5 h-5 w-5 fill-current" />
                          </span>
                        </div>
                      </button>

                      {/* Top Badges */}
                      <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5">
                        {video.isShort && (
                          <span className="rounded-md bg-[#102544]/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#FACC15]">
                            Short
                          </span>
                        )}
                        {video.featured && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#FACC15] px-2 py-0.5 text-[10px] font-extrabold text-[#102544] shadow-xs">
                            <Star className="h-2.5 w-2.5 fill-current" />
                            Featured
                          </span>
                        )}
                      </div>

                      {/* Favorite Bookmark Toggle */}
                      <button
                        type="button"
                        onClick={() => toggleFavoriteVideo(video.id)}
                        aria-label={isFav ? 'Remove from favorites' : 'Save to favorites'}
                        className={`absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                          isFav
                            ? 'bg-[#FACC15] text-[#102544] shadow-sm'
                            : 'bg-[#0B1730]/75 text-white hover:bg-[#102544]'
                        }`}
                      >
                        <Bookmark className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>

                      {/* Duration Chip */}
                      {video.duration && (
                        <span className="pointer-events-none absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-0.5 font-mono-num text-[11px] font-bold text-white">
                          {video.duration}
                        </span>
                      )}
                    </div>

                    {/* Card Details */}
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-bold text-[#102544] dark:text-[#FACC15]">
                            {video.category}
                          </span>
                          {video.updatedAt && video.updatedAt !== '—' && (
                            <span className="inline-flex shrink-0 items-center gap-1 font-mono-num text-[11px] text-[#64748B] dark:text-[#9FB0C8]">
                              <Calendar className="h-3 w-3" />
                              {video.updatedAt.slice(0, 10)}
                            </span>
                          )}
                        </div>

                        <h2
                          onClick={() => openVideoPlayer(video)}
                          className="mt-1.5 line-clamp-2 cursor-pointer font-display text-base font-bold leading-snug text-[#172033] hover:text-[#102544] dark:text-white dark:hover:text-[#FACC15]"
                        >
                          {video.title}
                        </h2>

                        {video.description && (
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#64748B] dark:text-[#9FB0C8]">
                            {video.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 pt-1">
                        <button
                          type="button"
                          onClick={() => openVideoPlayer(video)}
                          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 text-xs font-extrabold text-[#102544] transition-colors hover:bg-[#EAB308]"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>Play Video</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {hasMore && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#102544] bg-white px-6 text-sm font-bold text-[#102544] transition-colors hover:bg-[#EDF2FA] dark:border-[#FACC15] dark:bg-[#122443] dark:text-[#FACC15] dark:hover:bg-[#16294B]"
                >
                  Load More ({filteredVideos.length - visibleVideos.length} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {activeVideo && (
        <VideoPlayerModal
          video={activeVideo}
          relatedVideos={relatedVideos}
          isFavorite={favoriteSet.has(activeVideo.id)}
          onToggleFavorite={toggleFavoriteVideo}
          onSelectVideo={openVideoPlayer}
          onClose={closeVideoPlayer}
        />
      )}
    </div>
  );
};
