// src/main/media.ts — Media file checking, validation, and metadata probing
import * as fs from 'fs';
import * as path from 'path';
import {
  Cue,
  BGMTrack,
  CueType,
  MediaCheckResult,
  MediaCheckItem,
  MediaCheckReport,
  MediaDiagnosticResult,
  MediaDiagnosticCode,
} from '../shared/types';

const SUPPORTED_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg', '.avif', '.ico']);
const SUPPORTED_VIDEO_EXTS = new Set(['.mp4', '.webm', '.mkv', '.mov', '.avi', '.m4v', '.ogv']);
const SUPPORTED_AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac', '.wma', '.opus']);

const MIME_MAP: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.m4v': 'video/x-m4v',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.flac': 'audio/flac',
  '.aac': 'audio/aac',
  '.opus': 'audio/opus',
};

/**
 * Check if a file exists on disk
 */
export async function fileExists(filePath: string): Promise<boolean> {
  if (!filePath || typeof filePath !== 'string') return false;
  try {
    await fs.promises.access(filePath, fs.constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Check single media file validity
 */
export async function checkMedia(filePath: string): Promise<MediaCheckResult> {
  if (!filePath || typeof filePath !== 'string' || filePath.trim().length === 0) {
    return 'missing';
  }

  try {
    const exists = await fileExists(filePath);
    if (!exists) {
      return 'missing';
    }

    const stat = await fs.promises.stat(filePath);
    if (!stat.isFile() || stat.size === 0) {
      return 'failed';
    }

    const ext = path.extname(filePath).toLowerCase();
    const isImage = SUPPORTED_IMAGE_EXTS.has(ext);
    const isVideo = SUPPORTED_VIDEO_EXTS.has(ext);
    const isAudio = SUPPORTED_AUDIO_EXTS.has(ext);

    if (!isImage && !isVideo && !isAudio) {
      return 'unsupported';
    }

    return 'ready';
  } catch {
    return 'failed';
  }
}

/**
 * Detailed probe of a media file
 */
export async function probeMedia(
  filePath: string,
  cueType: CueType
): Promise<{ result: MediaCheckResult; duration?: number; detail?: string }> {
  if (cueType === 'black' || cueType === 'blank' || cueType === 'text') {
    return { result: 'ready' };
  }

  if (!filePath || filePath.trim().length === 0) {
    return { result: 'missing', detail: 'Path is empty' };
  }

  try {
    const exists = await fileExists(filePath);
    if (!exists) {
      return { result: 'missing', detail: `File not found: ${filePath}` };
    }

    const stat = await fs.promises.stat(filePath);
    if (stat.size === 0) {
      return { result: 'failed', detail: 'File is 0 bytes (empty)' };
    }

    const ext = path.extname(filePath).toLowerCase();

    if (cueType === 'image') {
      if (!SUPPORTED_IMAGE_EXTS.has(ext)) {
        return { result: 'unsupported', detail: `Unsupported image format: ${ext}` };
      }
      return { result: 'ready', detail: `${(stat.size / 1024).toFixed(1)} KB` };
    }

    if (cueType === 'video') {
      if (!SUPPORTED_VIDEO_EXTS.has(ext)) {
        return { result: 'unsupported', detail: `Unsupported video format: ${ext}` };
      }
      return { result: 'ready', detail: `${(stat.size / (1024 * 1024)).toFixed(1)} MB` };
    }

    if (cueType === 'audio' || cueType === 'bgm') {
      if (!SUPPORTED_AUDIO_EXTS.has(ext)) {
        return { result: 'unsupported', detail: `Unsupported audio format: ${ext}` };
      }
      return { result: 'ready', detail: `${(stat.size / (1024 * 1024)).toFixed(1)} MB` };
    }

    return { result: 'ready' };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return { result: 'failed', detail: message };
  }
}

/**
 * Perform preflight / batch check on all cues and BGM tracks
 */
export async function checkAllMedia(
  cues: Cue[],
  bgmTracks: BGMTrack[] = []
): Promise<MediaCheckReport> {
  const items: MediaCheckItem[] = [];

  let readyCount = 0;
  let warningsCount = 0;
  let missingCount = 0;
  let failedCount = 0;

  for (const cue of cues) {
    if (cue.type === 'black' || cue.type === 'blank' || cue.type === 'text') {
      items.push({
        cueId: cue.id,
        cueTitle: cue.title || `Cue ${cue.number}`,
        mediaPath: '',
        result: 'ready',
        detail: 'Synthesized / Internal Cue',
      });
      readyCount++;
      continue;
    }

    const probe = await probeMedia(cue.mediaPath, cue.type);
    items.push({
      cueId: cue.id,
      cueTitle: cue.title || `Cue ${cue.number}`,
      mediaPath: cue.mediaPath,
      result: probe.result,
      detail: probe.detail,
      duration: probe.duration,
    });

    switch (probe.result) {
      case 'ready':
        readyCount++;
        break;
      case 'missing':
        missingCount++;
        break;
      case 'unsupported':
        warningsCount++;
        break;
      case 'failed':
      default:
        failedCount++;
        break;
    }
  }

  for (const track of bgmTracks) {
    const probe = await probeMedia(track.path, 'bgm');
    items.push({
      cueId: track.id,
      cueTitle: track.title || 'BGM Track',
      mediaPath: track.path,
      result: probe.result,
      detail: probe.detail,
      duration: probe.duration || track.duration,
    });

    switch (probe.result) {
      case 'ready':
        readyCount++;
        break;
      case 'missing':
        missingCount++;
        break;
      case 'unsupported':
        warningsCount++;
        break;
      case 'failed':
      default:
        failedCount++;
        break;
    }
  }

  return {
    items,
    ready: readyCount,
    warnings: warningsCount,
    missing: missingCount,
    failed: failedCount,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Read local media file as Data URL for safe renderer preview
 */
export async function readFileAsDataUrl(filePath: string): Promise<string | null> {
  try {
    const exists = await fileExists(filePath);
    if (!exists) return null;

    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_MAP[ext] || 'application/octet-stream';

    // Protect against huge files in data URL (> 50MB)
    const stat = await fs.promises.stat(filePath);
    if (stat.size > 50 * 1024 * 1024) {
      return null;
    }

    const buffer = await fs.promises.readFile(filePath);
    return `data:${mime};base64,${buffer.toString('base64')}`;
  } catch (err) {
    console.error('Failed to read file as data url:', err);
    return null;
  }
}

/**
 * Granular diagnosis of media file loading failures
 */
export async function diagnoseMedia(
  filePath: string | undefined | null,
  cueType: CueType
): Promise<MediaDiagnosticResult> {
  if (!filePath || typeof filePath !== 'string' || filePath.trim().length === 0) {
    return {
      code: 'URL_RESOLUTION_FAILED',
      message: 'Path is empty or invalid',
      path: filePath || '',
    };
  }

  // If remote or data URL
  if (/^(https?|data|blob):/i.test(filePath.trim())) {
    return {
      code: 'MEDIA_DECODE_FAILED',
      message: 'Network or data URL failed to decode in renderer',
      path: filePath,
    };
  }

  // Normalize path
  let cleanPath = filePath.trim();
  if (/^media:\/\/+/i.test(cleanPath)) {
    cleanPath = decodeURIComponent(cleanPath.replace(/^media:\/\/+/i, ''));
    cleanPath = cleanPath.replace(/^app\//i, '');
  } else if (/^file:\/\/+/i.test(cleanPath)) {
    cleanPath = decodeURIComponent(cleanPath.replace(/^file:\/\/+/i, ''));
  }
  cleanPath = cleanPath.replace(/\\/g, '/');
  if (/^\/[a-zA-Z]:/.test(cleanPath)) {
    cleanPath = cleanPath.slice(1);
  }

  try {
    const exists = await fileExists(cleanPath);
    if (!exists) {
      return {
        code: 'FILE_NOT_FOUND',
        message: 'File not found on disk',
        detail: cleanPath,
        path: filePath,
      };
    }

    const stat = await fs.promises.stat(cleanPath);
    if (!stat.isFile() || stat.size === 0) {
      return {
        code: 'FILE_NOT_READABLE',
        message: 'File is empty (0 bytes) or unreadable',
        detail: `Size: ${stat.size} bytes`,
        path: filePath,
      };
    }

    const ext = path.extname(cleanPath).toLowerCase();
    const isImage = SUPPORTED_IMAGE_EXTS.has(ext);
    const isVideo = SUPPORTED_VIDEO_EXTS.has(ext);
    const isAudio = SUPPORTED_AUDIO_EXTS.has(ext);

    if (cueType === 'image' && !isImage) {
      return {
        code: 'UNSUPPORTED_FORMAT',
        message: `Unsupported image format: ${ext}`,
        detail: `Expected: ${Array.from(SUPPORTED_IMAGE_EXTS).join(', ')}`,
        path: filePath,
      };
    }

    if (cueType === 'video' && !isVideo) {
      return {
        code: 'UNSUPPORTED_FORMAT',
        message: `Unsupported video format: ${ext}`,
        detail: `Expected: ${Array.from(SUPPORTED_VIDEO_EXTS).join(', ')}`,
        path: filePath,
      };
    }

    if ((cueType === 'audio' || cueType === 'bgm') && !isAudio) {
      return {
        code: 'UNSUPPORTED_FORMAT',
        message: `Unsupported audio format: ${ext}`,
        detail: `Expected: ${Array.from(SUPPORTED_AUDIO_EXTS).join(', ')}`,
        path: filePath,
      };
    }

    // File exists, has size > 0, and has supported format, so error is decode error
    return {
      code: 'MEDIA_DECODE_FAILED',
      message: 'File exists but browser media decoder failed',
      detail: `${ext.toUpperCase()} (${(stat.size / 1024).toFixed(1)} KB)`,
      path: filePath,
    };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    return {
      code: 'FILE_NOT_READABLE',
      message: 'Failed to access file on disk',
      detail: errMsg,
      path: filePath,
    };
  }
}
