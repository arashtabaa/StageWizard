// src/shared/mediaUrl.ts — Centralized media URL resolution and fit helpers
import type { ImageFitMode } from './types';

/**
 * Centralized media source resolver.
 * Normalizes local file paths or URLs for reliable <img>, <video>, and <audio> playback.
 * Supports Windows drive letters, backslashes, spaces, and special characters (#, %, (, ), Persian / Unicode).
 * Serves via registered 'media://app/...' protocol in Electron or standard URL.
 */
export function resolveMediaSource(filePath: string | undefined | null): string {
  if (!filePath || typeof filePath !== 'string') return '';
  const trimmed = filePath.trim();
  if (!trimmed) return '';

  // Already a full web, blob, or data URL
  if (/^(https?|data|blob):/i.test(trimmed)) {
    return trimmed;
  }

  // Already standard media://app/... protocol
  if (/^media:\/\/app\//i.test(trimmed)) {
    return trimmed;
  }

  let cleanPath = trimmed;

  // If starts with legacy media:/// or media://
  if (/^media:\/\//i.test(cleanPath)) {
    cleanPath = cleanPath.replace(/^media:\/\/+/i, '');
    cleanPath = cleanPath.replace(/^app\//i, '');
  } else if (/^file:\/\//i.test(cleanPath)) {
    cleanPath = cleanPath.replace(/^file:\/\/+/i, '');
  }

  // Normalize Windows backslashes to forward slashes
  const normalized = cleanPath.replace(/\\/g, '/');

  // Strip redundant leading slashes before Windows drive letter: e.g. "/C:/" -> "C:/"
  const driveNormalized = normalized.replace(/^\/+([a-zA-Z]:)/, '$1');

  // Encode URI segments while preserving drive colon and slashes
  const segments = driveNormalized.split('/').map((seg, index) => {
    // Preserve Windows drive letter "C:" without encoding colon
    if (index === 0 && /^[a-zA-Z]:$/.test(seg)) {
      return seg;
    }
    return encodeURIComponent(seg);
  });

  return `media://app/${segments.join('/')}`;
}

/**
 * Backward compatibility alias for resolveMediaSource
 */
export const formatMediaUrl = resolveMediaSource;

/**
 * Fallback file:/// URL formatter for contexts where media:// protocol is not available (e.g. unit tests)
 */
export function formatFileUrl(filePath: string | undefined | null): string {
  if (!filePath || typeof filePath !== 'string') return '';
  const trimmed = filePath.trim();
  if (!trimmed) return '';

  if (/^(https?|data|blob|file):/i.test(trimmed)) {
    return trimmed;
  }

  const normalized = trimmed.replace(/\\/g, '/');
  const driveNormalized = normalized.replace(/^\/+([a-zA-Z]:)/, '$1');
  const segments = driveNormalized.split('/').map((seg, index) => {
    if (index === 0 && /^[a-zA-Z]:$/.test(seg)) {
      return seg;
    }
    return encodeURIComponent(seg);
  });

  return `file:///${segments.join('/')}`;
}

/**
 * Map Stage Wizard ImageFitMode to CSS object-fit property
 */
export function mapImageFitToCss(fitMode?: ImageFitMode): 'contain' | 'cover' | 'fill' | 'none' {
  switch (fitMode) {
    case 'fill':
      return 'cover';
    case 'stretch':
      return 'fill';
    case 'actual':
      return 'none';
    case 'fit':
    default:
      return 'contain';
  }
}
