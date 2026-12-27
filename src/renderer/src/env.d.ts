/// <reference types="vite/client" />

interface OperatorApi {
  // Window controls
  minimize(): void;
  maximize(): void;
  close(): void;
  forceClose(): void;
  isMaximized(): Promise<boolean>;
  onMaximizeChange(callback: (maximized: boolean) => void): void;

  // Display
  getDisplays(): Promise<import('@shared/types').DisplayInfo[]>;
  refreshDisplays(): Promise<import('@shared/types').DisplayInfo[]>;
  identifyDisplays(): void;
  setOutputDisplay(displayId: number): void;
  onSetOutputDisplay?(callback: (displayId: number) => void): (() => void) | void;

  // Output window
  openOutput(displayId?: number): void;
  closeOutput(): void;
  openMovableOutput(): void;
  fullscreenOutput(): void;
  onOutputStatus(callback: (open: boolean) => void): void;

  // Output commands
  showImage(path: string, fitMode: import('@shared/types').ImageFitMode): void;
  showVideo(path: string, options: {
    volume?: number;
    loop?: boolean;
    endBehavior?: import('@shared/types').VideoEndBehavior;
  }): void;
  showText(config: import('@shared/types').TextConfig): void;
  showBlack(): void;
  freeze(): void;
  unfreeze(): void;
  blackout(): void;
  restore(): void;
  showTestPattern(type: import('@shared/types').TestPatternType): void;
  identifyDisplay(num: number): void;
  videoControl(action: 'play' | 'pause' | 'stop' | 'restart' | 'seek' | 'volume' | 'mute' | 'unmute' | 'loop', value?: number): void;

  // Output events
  onVideoEnded(callback: () => void): (() => void) | void;
  onVideoTime(callback: (current: number, duration: number) => void): (() => void) | void;

  // Project
  newProject(): Promise<boolean>;
  openProject(): Promise<import('@shared/types').ProjectFile | null>;
  saveProject(data: import('@shared/types').ProjectFile): Promise<boolean>;
  saveProjectAs(data: import('@shared/types').ProjectFile): Promise<string | null>;
  exportPortableProject(data: import('@shared/types').ProjectFile): Promise<boolean>;
  importPortableProject(): Promise<{ project: import('@shared/types').ProjectFile; projectPath: string } | null>;
  getRecentProjects(): Promise<string[]>;
  onProjectLoaded(callback: (project: import('@shared/types').ProjectFile) => void): void;

  // Media
  importMedia(): Promise<string[]>;
  checkMedia(path: string): Promise<import('@shared/types').MediaCheckResult>;
  checkAllMedia(cues: import('@shared/types').Cue[]): Promise<import('@shared/types').MediaCheckReport>;
  resolveMediaPath(): Promise<string | null>;
  readFileAsDataUrl(path: string): Promise<string | null>;
  fileExists(path: string): Promise<boolean>;
  diagnoseMedia(path: string, cueType: import('@shared/types').CueType): Promise<import('@shared/types').MediaDiagnosticResult>;

  // Audio
  getAudioDevices(): Promise<MediaDeviceInfo[]>;

  // Settings
  getSettings(): Promise<import('@shared/types').ProjectSettings>;
  setSettings(settings: Partial<import('@shared/types').ProjectSettings>): void;
  getLocale(): Promise<'fa' | 'en'>;
  setLocale(locale: 'fa' | 'en'): void;

  // Hotkey events
  onGoLive(callback: () => void): (() => void) | void;
  onPrevCue(callback: () => void): (() => void) | void;
  onNextCue(callback: () => void): (() => void) | void;
  onFreeze(callback: () => void): (() => void) | void;
  onBlackout(callback: () => void): (() => void) | void;

  // Menu actions
  onMenuAction(callback: (action: string) => void): (() => void) | void;

  // App info
  getAppInfo(): Promise<import('@shared/types').AppInfo>;
  getAppPath(name: string): Promise<string>;

  // Dialog
  showOpenDialog(options: Electron.OpenDialogOptions): Promise<Electron.OpenDialogReturnValue>;
  showSaveDialog(options: Electron.SaveDialogOptions): Promise<Electron.SaveDialogReturnValue>;

  // Display change events
  onDisplayChanged(callback: () => void): (() => void) | void;
}

interface Window {
  api: OperatorApi;
  stageWizard?: OperatorApi;
  stageCue?: OperatorApi;
}
