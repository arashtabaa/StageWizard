// src/preload/index.ts — Preload script for Operator Window (laptop display)
import { contextBridge, ipcRenderer } from 'electron';
import {
  IPC,
  DisplayInfo,
  ProjectFile,
  ProjectSettings,
  Cue,
  MediaCheckResult,
  MediaCheckReport,
  ImageFitMode,
  VideoEndBehavior,
  TextConfig,
  TestPatternType,
  AppInfo,
  CueType,
  MediaDiagnosticResult,
} from '../shared/types';

const api = {
  // Window controls
  minimize: (): void => {
    ipcRenderer.send(IPC.WINDOW_MINIMIZE);
  },
  maximize: (): void => {
    ipcRenderer.send(IPC.WINDOW_MAXIMIZE);
  },
  close: (): void => {
    ipcRenderer.send(IPC.WINDOW_CLOSE);
  },
  forceClose: (): void => {
    ipcRenderer.send('window:force-close');
  },
  isMaximized: (): Promise<boolean> => {
    return ipcRenderer.invoke(IPC.WINDOW_IS_MAXIMIZED);
  },
  onMaximizeChange: (callback: (maximized: boolean) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, maximized: boolean) => callback(maximized);
    ipcRenderer.on('window:maximize-change', handler);
    return () => ipcRenderer.removeListener('window:maximize-change', handler);
  },

  // Display
  getDisplays: (): Promise<DisplayInfo[]> => {
    return ipcRenderer.invoke(IPC.GET_DISPLAYS);
  },
  refreshDisplays: (): Promise<DisplayInfo[]> => {
    return ipcRenderer.invoke(IPC.REFRESH_DISPLAYS);
  },
  identifyDisplays: (): void => {
    ipcRenderer.send(IPC.IDENTIFY_DISPLAYS);
  },
  setOutputDisplay: (displayId: number): void => {
    ipcRenderer.send(IPC.SET_OUTPUT_DISPLAY, displayId);
  },
  onSetOutputDisplay: (callback: (displayId: number) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, displayId: number) => callback(displayId);
    ipcRenderer.on(IPC.SET_OUTPUT_DISPLAY, handler);
    return () => ipcRenderer.removeListener(IPC.SET_OUTPUT_DISPLAY, handler);
  },

  // Output window
  openOutput: (displayId?: number): void => {
    ipcRenderer.send(IPC.OPEN_OUTPUT, displayId);
  },
  closeOutput: (): void => {
    ipcRenderer.send(IPC.CLOSE_OUTPUT);
  },
  openMovableOutput: (): void => {
    ipcRenderer.send(IPC.OPEN_MOVABLE_OUTPUT);
  },
  fullscreenOutput: (): void => {
    ipcRenderer.send(IPC.FULLSCREEN_OUTPUT);
  },
  onOutputStatus: (callback: (open: boolean) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, open: boolean) => callback(open);
    ipcRenderer.on(IPC.OUTPUT_STATUS, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_STATUS, handler);
  },

  // Output commands
  showImage: (path: string, fitMode: ImageFitMode): void => {
    ipcRenderer.send(IPC.OUTPUT_SHOW_IMAGE, path, fitMode);
  },
  showVideo: (
    path: string,
    options: {
      volume?: number;
      loop?: boolean;
      endBehavior?: VideoEndBehavior;
    }
  ): void => {
    ipcRenderer.send(IPC.OUTPUT_SHOW_VIDEO, path, options);
  },
  showText: (config: TextConfig): void => {
    ipcRenderer.send(IPC.OUTPUT_SHOW_TEXT, config);
  },
  showBlack: (): void => {
    ipcRenderer.send(IPC.OUTPUT_SHOW_BLACK);
  },
  freeze: (): void => {
    ipcRenderer.send(IPC.OUTPUT_FREEZE);
  },
  unfreeze: (): void => {
    ipcRenderer.send(IPC.OUTPUT_UNFREEZE);
  },
  blackout: (): void => {
    ipcRenderer.send(IPC.OUTPUT_BLACKOUT);
  },
  restore: (): void => {
    ipcRenderer.send(IPC.OUTPUT_RESTORE);
  },
  showTestPattern: (type: TestPatternType): void => {
    ipcRenderer.send(IPC.OUTPUT_TEST_PATTERN, type);
  },
  identifyDisplay: (num: number): void => {
    ipcRenderer.send(IPC.OUTPUT_IDENTIFY, num);
  },
  videoControl: (
    action: 'play' | 'pause' | 'stop' | 'restart' | 'seek' | 'volume' | 'mute' | 'unmute' | 'loop',
    value?: number
  ): void => {
    ipcRenderer.send(IPC.OUTPUT_VIDEO_CONTROL, action, value);
  },

  // Output events
  onVideoEnded: (callback: () => void): (() => void) => {
    const handler = () => callback();
    ipcRenderer.on(IPC.OUTPUT_VIDEO_ENDED, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_VIDEO_ENDED, handler);
  },
  onVideoTime: (callback: (current: number, duration: number) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, current: number, duration: number) =>
      callback(current, duration);
    ipcRenderer.on(IPC.OUTPUT_VIDEO_TIME, handler);
    return () => ipcRenderer.removeListener(IPC.OUTPUT_VIDEO_TIME, handler);
  },

  // Project
  newProject: (): Promise<boolean> => {
    return ipcRenderer.invoke(IPC.PROJECT_NEW);
  },
  openProject: (): Promise<ProjectFile | null> => {
    return ipcRenderer.invoke(IPC.PROJECT_OPEN);
  },
  saveProject: (data: ProjectFile): Promise<boolean> => {
    return ipcRenderer.invoke(IPC.PROJECT_SAVE, data);
  },
  saveProjectAs: (data: ProjectFile): Promise<string | null> => {
    return ipcRenderer.invoke(IPC.PROJECT_SAVE_AS, data);
  },
  exportPortableProject: (data: ProjectFile): Promise<boolean> => {
    return ipcRenderer.invoke(IPC.PROJECT_EXPORT_PORTABLE, data);
  },
  importPortableProject: (): Promise<{ project: ProjectFile; projectPath: string } | null> => {
    return ipcRenderer.invoke(IPC.PROJECT_IMPORT_PORTABLE);
  },
  getRecentProjects: (): Promise<string[]> => {
    return ipcRenderer.invoke(IPC.PROJECT_GET_RECENT);
  },
  onProjectLoaded: (callback: (project: ProjectFile) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, project: ProjectFile) => callback(project);
    ipcRenderer.on(IPC.PROJECT_LOADED, handler);
    return () => ipcRenderer.removeListener(IPC.PROJECT_LOADED, handler);
  },

  // Media
  importMedia: (): Promise<string[]> => {
    return ipcRenderer.invoke(IPC.IMPORT_MEDIA);
  },
  checkMedia: (path: string): Promise<MediaCheckResult> => {
    return ipcRenderer.invoke(IPC.CHECK_MEDIA, path);
  },
  checkAllMedia: (cues: Cue[]): Promise<MediaCheckReport> => {
    return ipcRenderer.invoke(IPC.CHECK_ALL_MEDIA, cues);
  },
  resolveMediaPath: (): Promise<string | null> => {
    return ipcRenderer.invoke(IPC.RESOLVE_MEDIA_PATH);
  },
  readFileAsDataUrl: (path: string): Promise<string | null> => {
    return ipcRenderer.invoke(IPC.READ_FILE_AS_DATA_URL, path);
  },
  fileExists: (path: string): Promise<boolean> => {
    return ipcRenderer.invoke(IPC.FILE_EXISTS, path);
  },
  diagnoseMedia: (path: string, cueType: CueType): Promise<MediaDiagnosticResult> => {
    return ipcRenderer.invoke(IPC.DIAGNOSE_MEDIA, path, cueType);
  },

  // Audio
  getAudioDevices: (): Promise<MediaDeviceInfo[]> => {
    return ipcRenderer.invoke(IPC.AUDIO_GET_DEVICES);
  },

  // Settings
  getSettings: (): Promise<ProjectSettings> => {
    return ipcRenderer.invoke(IPC.GET_SETTINGS);
  },
  setSettings: (settings: Partial<ProjectSettings>): void => {
    ipcRenderer.send(IPC.SET_SETTINGS, settings);
  },
  getLocale: (): Promise<'fa' | 'en'> => {
    return ipcRenderer.invoke(IPC.GET_LOCALE);
  },
  setLocale: (locale: 'fa' | 'en'): void => {
    ipcRenderer.send(IPC.SET_LOCALE, locale);
  },

  // Hotkey events
  onGoLive: (callback: () => void): (() => void) => {
    const handler = () => callback();
    ipcRenderer.on(IPC.HOTKEY_GO_LIVE, handler);
    return () => ipcRenderer.removeListener(IPC.HOTKEY_GO_LIVE, handler);
  },
  onPrevCue: (callback: () => void): (() => void) => {
    const handler = () => callback();
    ipcRenderer.on(IPC.HOTKEY_PREV, handler);
    return () => ipcRenderer.removeListener(IPC.HOTKEY_PREV, handler);
  },
  onNextCue: (callback: () => void): (() => void) => {
    const handler = () => callback();
    ipcRenderer.on(IPC.HOTKEY_NEXT, handler);
    return () => ipcRenderer.removeListener(IPC.HOTKEY_NEXT, handler);
  },
  onFreeze: (callback: () => void): (() => void) => {
    const handler = () => callback();
    ipcRenderer.on(IPC.HOTKEY_FREEZE, handler);
    return () => ipcRenderer.removeListener(IPC.HOTKEY_FREEZE, handler);
  },
  onBlackout: (callback: () => void): (() => void) => {
    const handler = () => callback();
    ipcRenderer.on(IPC.HOTKEY_BLACKOUT, handler);
    return () => ipcRenderer.removeListener(IPC.HOTKEY_BLACKOUT, handler);
  },

  // Menu actions
  onMenuAction: (callback: (action: string) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, action: string) => callback(action);
    ipcRenderer.on(IPC.MENU_ACTION, handler);
    return () => ipcRenderer.removeListener(IPC.MENU_ACTION, handler);
  },

  // App info
  getAppInfo: (): Promise<AppInfo> => {
    return ipcRenderer.invoke(IPC.GET_APP_INFO);
  },
  getAppPath: (name: string): Promise<string> => {
    return ipcRenderer.invoke(IPC.GET_APP_PATH, name);
  },

  // Dialogs
  showOpenDialog: (
    options: Electron.OpenDialogOptions
  ): Promise<Electron.OpenDialogReturnValue> => {
    return ipcRenderer.invoke(IPC.SHOW_OPEN_DIALOG, options);
  },
  showSaveDialog: (
    options: Electron.SaveDialogOptions
  ): Promise<Electron.SaveDialogReturnValue> => {
    return ipcRenderer.invoke(IPC.SHOW_SAVE_DIALOG, options);
  },

  // Display changed
  onDisplayChanged: (callback: () => void): (() => void) => {
    const handler = () => callback();
    ipcRenderer.on(IPC.DISPLAY_CHANGED, handler);
    return () => ipcRenderer.removeListener(IPC.DISPLAY_CHANGED, handler);
  },
};

// Expose strictly via contextBridge
contextBridge.exposeInMainWorld('api', api);
contextBridge.exposeInMainWorld('stageWizard', api);
contextBridge.exposeInMainWorld('stageCue', api);
