// src/shared/types.ts — Shared type definitions for Stage Wizard (Stage Core)
// Used across main, preload, and renderer processes

// ─── Branding ────────────────────────────────────────────────
export const APP_NAME = 'Stage Wizard';
export const APP_MODULE = 'Stage Core';
export const APP_SUBTITLE = 'Live Event & Projector Control';
export const APP_VERSION = '1.0.0';
export const APP_DEVELOPER = 'Seyed Arash Tabatabaei Hakim';
export const APP_ID = 'com.stagewizard.app';
export const APP_DESCRIPTION_EN = 'A professional live-event projector and media control system.';
export const APP_DESCRIPTION_FA = 'سیستم حرفه‌ای کنترل رسانه و مدیریت خروجی پروژکتور در برنامه‌ها و رویدادهای زنده.';
export const PROJECT_EXTENSION = '.stagewizard';
export const LEGACY_PROJECT_EXTENSION = '.stagecue';

// ─── Cue Types ───────────────────────────────────────────────
export type CueType = 'image' | 'video' | 'audio' | 'bgm' | 'text' | 'black' | 'blank';

export type CueStatus = 'ready' | 'missing' | 'error' | 'unsupported' | 'not-tested' | 'loading';

export type MediaCheckResult = 'ready' | 'missing' | 'unsupported' | 'failed' | 'unknown';

export type ImageFitMode = 'fit' | 'fill' | 'stretch' | 'actual';

export type TransitionType = 'cut' | 'fade' | 'crossfade' | 'slide' | 'push' | 'wipe' | 'zoom';

export type VideoEndBehavior = 'hold' | 'black' | 'advance' | 'return-default' | 'specific' | 'follow-action';

export type FollowAction =
  | 'none'
  | 'next'
  | 'cue'
  | 'default-image'
  | 'black'
  | 'play-audio'
  | 'resume-bgm'
  | 'pause-bgm'
  | 'stop-bgm';

export interface FollowActionConfig {
  action: FollowAction;
  targetCueId?: string;
  targetAudioId?: string;
  delayMs?: number;
}

export interface AutoSequenceConfig {
  enabled: boolean;
  intervalSeconds: number; // e.g. 15, 30, 120
  order?: number;
}

export interface CueGroup {
  id: string;
  name: string;
  color?: string;
  collapsed: boolean;
}

export interface TextConfig {
  title: string;
  subtitle: string;
  body: string;
  alignment: 'left' | 'center' | 'right';
  fontSize: number;
  textColor: string;
  backgroundColor: string;
}

export type AudioVisualBehavior = 'keep' | 'return-default' | 'specific' | 'black';

export interface Cue {
  id: string;
  number: number;
  title: string;
  type: CueType;
  mediaPath: string;
  notes: string;
  status: CueStatus;
  duration: number;         // seconds, 0 = unknown/manual
  transition: TransitionType;
  transitionDuration: number; // ms
  loop: boolean;
  autoAdvance: boolean;
  textConfig?: TextConfig;
  imageFit?: ImageFitMode;
  videoEndBehavior?: VideoEndBehavior;
  audioVisualBehavior?: AudioVisualBehavior; // Visual behavior when audio cue goes live (default: 'keep')
  audioVisualTargetId?: string; // Target cue if audioVisualBehavior === 'specific'
  volume?: number;          // 0-1
  groupId?: string;         // Group / section membership
  autoSequence?: AutoSequenceConfig; // Selective auto-sequence
  followAction?: FollowActionConfig; // Post-cue follow action
}

// ─── BGM ─────────────────────────────────────────────────────
export interface BGMTrack {
  id: string;
  title: string;
  path: string;
  duration: number;
}

export interface BGMState {
  tracks: BGMTrack[];
  currentIndex: number;
  playing: boolean;
  volume: number;        // 0-1
  muted: boolean;
  loopTrack: boolean;
  loopPlaylist: boolean;
  shuffle: boolean;
  elapsed: number;
  remaining: number;
}

// ─── Display ─────────────────────────────────────────────────
export interface DisplayInfo {
  id: number;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
  workArea: { x: number; y: number; width: number; height: number };
  scaleFactor: number;
  isPrimary: boolean;
  isInternal: boolean;
  rotation: number;
}

// ─── Project ─────────────────────────────────────────────────
export interface ProjectFile {
  version: string;
  name: string;
  groups?: CueGroup[];
  cues: Cue[];
  bgmTracks: BGMTrack[];
  settings: ProjectSettings;
  createdAt: string;
  modifiedAt: string;
  exportedAt?: string;
}

export type ThemeType = 'system' | 'dark' | 'light' | 'midnight' | 'graphite';
export type AccentColor = 'blue' | 'red' | 'green' | 'amber' | 'purple';
export type AnimationMode = 'on' | 'reduced' | 'off';

export interface ProjectSettings {
  outputDisplayId: number | null;
  defaultTransition: TransitionType;
  defaultTransitionDuration: number;
  defaultImageFit: ImageFitMode;
  defaultVideoEndBehavior: VideoEndBehavior;
  defaultReturnImagePath: string;
  transitionsEnabled: boolean;
  uiAnimations: AnimationMode;
  defaultBGMVolume: number;
  defaultVideoVolume: number;
  fadeDuration: number;
  duckBGMDuringVideo: boolean;
  bgmVideoBehavior: 'none' | 'duck' | 'pause' | 'fade-out' | 'stop';
  bgmVideoEndBehavior: 'none' | 'restore-volume' | 'resume' | 'start-track' | 'start-playlist';
  autoSave: boolean;
  autoSaveInterval: number;     // seconds
  restoreLastProject: boolean;
  confirmDestructive: boolean;
  autoCheckUpdates: boolean;
  hideCursorOnOutput: boolean;
  language: 'fa' | 'en';
  theme: ThemeType;
  accentColor: AccentColor;
}

/**
 * Settings precedence (documented decision):
 * - Global app preferences (language, theme, accent, UI animation, autosave,
 *   restore/confirm behaviour, cursor hiding, automatic update checks)
 *   belong to the operator, are persisted in userData across launches, and
 *   always win. Opening a project
 *   must never silently change them (especially the language).
 * - Show settings (transitions, cue defaults, volumes, BGM behaviour, return
 *   image, output display) are stored in the project file and applied when a
 *   project is opened. Editing them also updates the global file, so they act
 *   as the operator's last-used defaults for the next launch / new project.
 */
export const GLOBAL_SETTING_KEYS = [
  'language',
  'theme',
  'accentColor',
  'uiAnimations',
  'autoSave',
  'autoSaveInterval',
  'restoreLastProject',
  'confirmDestructive',
  'autoCheckUpdates',
  'hideCursorOnOutput',
] as const satisfies readonly (keyof ProjectSettings)[];

const SETTING_VALIDATORS: { [K in keyof ProjectSettings]: (value: unknown) => boolean } = {
  outputDisplayId: (v) => v === null || (typeof v === 'number' && Number.isFinite(v)),
  defaultTransition: (v) =>
    v === 'cut' || v === 'fade' || v === 'crossfade' || v === 'slide' || v === 'push' || v === 'wipe' || v === 'zoom',
  defaultTransitionDuration: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0,
  defaultImageFit: (v) => v === 'fit' || v === 'fill' || v === 'stretch' || v === 'actual',
  defaultVideoEndBehavior: (v) =>
    v === 'hold' || v === 'black' || v === 'advance' || v === 'return-default' || v === 'specific' || v === 'follow-action',
  defaultReturnImagePath: (v) => typeof v === 'string',
  transitionsEnabled: (v) => typeof v === 'boolean',
  uiAnimations: (v) => v === 'on' || v === 'reduced' || v === 'off',
  defaultBGMVolume: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1,
  defaultVideoVolume: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1,
  fadeDuration: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0,
  duckBGMDuringVideo: (v) => typeof v === 'boolean',
  bgmVideoBehavior: (v) => v === 'none' || v === 'duck' || v === 'pause' || v === 'fade-out' || v === 'stop',
  bgmVideoEndBehavior: (v) =>
    v === 'none' || v === 'restore-volume' || v === 'resume' || v === 'start-track' || v === 'start-playlist',
  autoSave: (v) => typeof v === 'boolean',
  autoSaveInterval: (v) => typeof v === 'number' && Number.isFinite(v) && v > 0,
  restoreLastProject: (v) => typeof v === 'boolean',
  confirmDestructive: (v) => typeof v === 'boolean',
  autoCheckUpdates: (v) => typeof v === 'boolean',
  hideCursorOnOutput: (v) => typeof v === 'boolean',
  language: (v) => v === 'fa' || v === 'en',
  theme: (v) => v === 'system' || v === 'dark' || v === 'light' || v === 'midnight' || v === 'graphite',
  accentColor: (v) => v === 'blue' || v === 'red' || v === 'green' || v === 'amber' || v === 'purple',
};

/**
 * Keep only known settings keys whose values have the right shape. Anything
 * else (corrupt settings file, hand-edited project, future keys) is dropped
 * instead of poisoning the app state.
 */
export function sanitizeSettings(input: unknown): Partial<ProjectSettings> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const out: Partial<ProjectSettings> = {};
  for (const key of Object.keys(SETTING_VALIDATORS) as (keyof ProjectSettings)[]) {
    const value = (input as Record<string, unknown>)[key];
    if (value !== undefined && SETTING_VALIDATORS[key](value)) {
      (out as Record<string, unknown>)[key] = value;
    }
  }
  return out;
}

/**
 * Merge settings for opening a project: defaults, then the operator's global
 * preferences, then the project's show settings. Global preference keys are
 * re-applied last so a project file can never clobber them.
 */
export function mergeProjectSettings(
  globalSettings: Partial<ProjectSettings>,
  projectSettings: unknown
): ProjectSettings {
  const global = sanitizeSettings(globalSettings);
  const project = sanitizeSettings(projectSettings);
  const merged: ProjectSettings = { ...DEFAULT_SETTINGS, ...global, ...project };
  for (const key of GLOBAL_SETTING_KEYS) {
    if (global[key] !== undefined) {
      (merged as unknown as Record<string, unknown>)[key] = global[key];
    }
  }
  return merged;
}

export const DEFAULT_SETTINGS: ProjectSettings = {
  outputDisplayId: null,
  defaultTransition: 'cut',
  defaultTransitionDuration: 300,
  defaultImageFit: 'fit',
  defaultVideoEndBehavior: 'hold',
  defaultReturnImagePath: '',
  transitionsEnabled: true,
  uiAnimations: 'on',
  defaultBGMVolume: 0.5,
  defaultVideoVolume: 0.8,
  fadeDuration: 1000,
  duckBGMDuringVideo: false,
  bgmVideoBehavior: 'none',
  bgmVideoEndBehavior: 'none',
  autoSave: true,
  autoSaveInterval: 60,
  restoreLastProject: true,
  confirmDestructive: true,
  autoCheckUpdates: true,
  hideCursorOnOutput: true,
  language: 'fa',
  theme: 'dark',
  accentColor: 'blue',
};

// ─── Live State ──────────────────────────────────────────────
export interface LiveState {
  liveCueId: string | null;
  nextCueId: string | null;
  frozen: boolean;
  blackout: boolean;
  outputOpen: boolean;
  outputDisplayId: number | null;
}

// ─── Preflight ───────────────────────────────────────────────
export type PreflightItemStatus = 'pass' | 'warning' | 'fail' | 'not-tested';

export interface PreflightItem {
  id: string;
  labelKey: string;      // i18n key
  status: PreflightItemStatus;
  detail?: string;
  requiresOperatorConfirmation?: boolean;
  confirmedByOperator?: boolean;
}

export type PreflightOverall = 'ready' | 'ready-with-warnings' | 'not-ready';

export interface PreflightReport {
  items: PreflightItem[];
  overall: PreflightOverall;
  timestamp: string;
}

// ─── Media Check ─────────────────────────────────────────────
export interface MediaCheckItem {
  cueId: string;
  cueTitle: string;
  mediaPath: string;
  result: MediaCheckResult;
  detail?: string;
  duration?: number;
}

export interface MediaCheckReport {
  items: MediaCheckItem[];
  ready: number;
  warnings: number;
  missing: number;
  failed: number;
  timestamp: string;
}

export type MediaDiagnosticCode =
  | 'FILE_NOT_FOUND'
  | 'FILE_NOT_READABLE'
  | 'URL_RESOLUTION_FAILED'
  | 'MEDIA_DECODE_FAILED'
  | 'UNSUPPORTED_FORMAT';

export interface MediaDiagnosticResult {
  code: MediaDiagnosticCode;
  message: string;
  detail?: string;
  path: string;
}

// ─── Test Patterns ───────────────────────────────────────────
export type TestPatternType =
  | 'info'
  | 'white'
  | 'black'
  | 'red'
  | 'green'
  | 'blue'
  | 'grayscale'
  | 'colorbars'
  | 'checkerboard'
  | 'grid'
  | 'safe-area'
  | 'aspect-16-9'
  | 'aspect-4-3'
  | 'crosshair'
  | 'motion';

// ─── IPC Channels ────────────────────────────────────────────
export const IPC = {
  // Window controls
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_MAXIMIZE: 'window:maximize',
  WINDOW_CLOSE: 'window:close',
  WINDOW_IS_MAXIMIZED: 'window:is-maximized',

  // Display
  GET_DISPLAYS: 'display:get-all',
  REFRESH_DISPLAYS: 'display:refresh',
  IDENTIFY_DISPLAYS: 'display:identify',
  SET_OUTPUT_DISPLAY: 'display:set-output',
  DISPLAY_CHANGED: 'display:changed',

  // Output window
  OPEN_OUTPUT: 'output:open',
  CLOSE_OUTPUT: 'output:close',
  OUTPUT_STATUS: 'output:status',
  OPEN_MOVABLE_OUTPUT: 'output:open-movable',
  FULLSCREEN_OUTPUT: 'output:fullscreen-here',

  // Output commands (main -> output)
  OUTPUT_SHOW_IMAGE: 'output:show-image',
  OUTPUT_SHOW_VIDEO: 'output:show-video',
  OUTPUT_SHOW_TEXT: 'output:show-text',
  OUTPUT_SHOW_BLACK: 'output:show-black',
  OUTPUT_FREEZE: 'output:freeze',
  OUTPUT_UNFREEZE: 'output:unfreeze',
  OUTPUT_BLACKOUT: 'output:blackout',
  OUTPUT_RESTORE: 'output:restore',
  OUTPUT_TEST_PATTERN: 'output:test-pattern',
  OUTPUT_IDENTIFY: 'output:identify',
  OUTPUT_VIDEO_CONTROL: 'output:video-control',
  OUTPUT_TRANSITION: 'output:transition',

  // Output events (output -> main)
  OUTPUT_VIDEO_ENDED: 'output:video-ended',
  OUTPUT_VIDEO_TIME: 'output:video-time',
  OUTPUT_READY: 'output:ready',

  // Project
  PROJECT_NEW: 'project:new',
  PROJECT_OPEN: 'project:open',
  PROJECT_SAVE: 'project:save',
  PROJECT_SAVE_AS: 'project:save-as',
  PROJECT_GET_RECENT: 'project:get-recent',
  PROJECT_LOADED: 'project:loaded',
  PROJECT_SAVED: 'project:saved',

  // Media
  IMPORT_MEDIA: 'media:import',
  CHECK_MEDIA: 'media:check',
  CHECK_ALL_MEDIA: 'media:check-all',
  MEDIA_RESULT: 'media:result',
  RESOLVE_MEDIA_PATH: 'media:resolve-path',
  DIAGNOSE_MEDIA: 'media:diagnose',

  // Audio test
  AUDIO_GET_DEVICES: 'audio:get-devices',

  // Settings
  GET_SETTINGS: 'settings:get',
  SET_SETTINGS: 'settings:set',
  GET_LOCALE: 'locale:get',
  SET_LOCALE: 'locale:set',

  // Hotkey events (main -> renderer)
  HOTKEY_GO_LIVE: 'hotkey:go-live',
  HOTKEY_PREV: 'hotkey:prev',
  HOTKEY_NEXT: 'hotkey:next',
  HOTKEY_FREEZE: 'hotkey:freeze',
  HOTKEY_BLACKOUT: 'hotkey:blackout',

  // App info
  GET_APP_INFO: 'app:get-info',
  GET_APP_PATH: 'app:get-path',

  // File system
  READ_FILE_AS_DATA_URL: 'fs:read-data-url',
  FILE_EXISTS: 'fs:exists',
  SHOW_OPEN_DIALOG: 'dialog:open',
  SHOW_SAVE_DIALOG: 'dialog:save',

  // Portable project package
  PROJECT_EXPORT_PORTABLE: 'project:export-portable',
  PROJECT_IMPORT_PORTABLE: 'project:import-portable',

  // Menu actions (main -> renderer)
  MENU_ACTION: 'menu:action',

  // Updates
  UPDATE_CHECK: 'update:check',
  UPDATE_DOWNLOAD_INSTALL: 'update:download-install',
  UPDATE_CANCEL_DOWNLOAD: 'update:cancel-download',
  UPDATE_EVENT: 'update:event',
} as const;

export type IPCChannel = (typeof IPC)[keyof typeof IPC];

// ─── App Info ────────────────────────────────────────────────
export interface AppInfo {
  appName: string;
  appSubtitle: string;
  appVersion: string;
  developer: string;
  descriptionEn: string;
  descriptionFa: string;
  electronVersion: string;
  chromiumVersion: string;
  nodeVersion: string;
  platform: string;
  arch: string;
}
