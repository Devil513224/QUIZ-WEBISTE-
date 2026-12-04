export interface ParsedYouTubeVideo {
  valid: true;
  videoId: string;
  isShort: boolean;
  normalizedUrl: string;
  embedUrl: string;
  thumbnails: string[];
  primaryThumbnail: string;
}

export interface InvalidYouTubeVideo {
  valid: false;
  error: string;
}

export type YouTubeParseResult = ParsedYouTubeVideo | InvalidYouTubeVideo;

const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

export function isValidYouTubeId(id: string): boolean {
  return VIDEO_ID_REGEX.test(id.trim());
}

export function isValidHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getYouTubeThumbnails(videoId: string): string[] {
  if (!isValidYouTubeId(videoId)) return [];
  const safeId = videoId.trim();
  return [
    `https://i.ytimg.com/vi/${safeId}/maxresdefault.jpg`,
    `https://i.ytimg.com/vi/${safeId}/sddefault.jpg`,
    `https://i.ytimg.com/vi/${safeId}/hqdefault.jpg`,
    `https://i.ytimg.com/vi/${safeId}/mqdefault.jpg`,
  ];
}

export function getYouTubeEmbedUrl(videoId: string): string {
  if (!isValidYouTubeId(videoId)) return '';
  return `https://www.youtube.com/embed/${videoId.trim()}`;
}

export function parseYouTubeUrl(rawUrl: string): YouTubeParseResult {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter a YouTube video URL.' };
  }

  // Reject unsafe schemes immediately
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:')
  ) {
    return { valid: false, error: 'Invalid or unsafe URL scheme.' };
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { valid: false, error: 'Enter a valid YouTube URL.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Only HTTP/HTTPS YouTube URLs are allowed.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return { valid: false, error: 'URL must be from youtube.com or youtu.be.' };
  }

  const pathSegments = parsed.pathname.split('/').filter(Boolean);
  let videoId = '';
  let isShort = false;

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    videoId = pathSegments[0] || '';
  } else {
    const first = (pathSegments[0] || '').toLowerCase();
    if (first === 'watch' || pathSegments.length === 0) {
      videoId = parsed.searchParams.get('v') || '';
    } else if (first === 'shorts') {
      isShort = true;
      videoId = pathSegments[1] || '';
    } else if (first === 'embed' || first === 'live' || first === 'v') {
      videoId = pathSegments[1] || '';
    } else {
      // Fallback for URLs like youtube.com/?v=...
      videoId = parsed.searchParams.get('v') || '';
    }
  }

  // Clean trailing punctuation or parameters if any leaked into segment
  videoId = videoId.trim();
  if (!isValidYouTubeId(videoId)) {
    return {
      valid: false,
      error:
        'Could not find a valid 11-character YouTube Video ID. Supported links: watch?v=, youtu.be/, shorts/, embed/, or live/.',
    };
  }

  const thumbnails = getYouTubeThumbnails(videoId);
  const normalizedUrl = isShort
    ? `https://www.youtube.com/shorts/${videoId}`
    : `https://www.youtube.com/watch?v=${videoId}`;

  return {
    valid: true,
    videoId,
    isShort,
    normalizedUrl,
    embedUrl: getYouTubeEmbedUrl(videoId),
    thumbnails,
    primaryThumbnail: thumbnails[0],
  };
}
