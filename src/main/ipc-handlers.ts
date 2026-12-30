// src/main/ipc-handlers.ts — Centralized and validated IPC handlers
import { ipcMain, dialog, app } from 'electron';
import * as path from 'path';
import {
  IPC,
  AppInfo,
  APP_NAME,
  APP_SUBTITLE,
  APP_VERSION,
  APP_DEVELOPER,
  APP_DESCRIPTION_EN,
  APP_DESCRIPTION_FA,
  PROJECT_EXTENSION,
  ProjectFile,
  ProjectSettings,
  Cue,
  BGMTrack,
  ImageFitMode,
  VideoEndBehavior,
  TransitionType,
  TestPatternType,
  TextConfig,
  CueType,
} from '../shared/types';
import {
  getOperatorWindow,
  getOutputWindow,
  createOutputWindow,
  closeOutputWindow,
  openMovableOutput,
  fullscreenOutputHere,
  isOutputOpen,
} from './windows';
import { getAllDisplayInfos, identifyDisplays, getDisplayById } from './displays';
import {
  loadProjectFile,
  saveProjectFile,
  getRecentProjects,
  setCurrentProjectPath,
  getCurrentProjectPath,
  loadSettings,
  saveSettings,
  getSettingsSync,
  startAutoSave,
  validateProjectData,
  saveRecoveryFile,
  clearRecoveryFile,
  exportPortableProject,
  importPortableProject,
} from './project';
import { checkMedia, checkAllMedia, readFileAsDataUrl, fileExists, diagnoseMedia } from './media';
import { updateMenuLocale } from './menu';

/**
 * Register all IPC handlers for the application
 */
export function registerIpcHandlers(): void {
  // ─── 1. Window Controls ────────────────────────────────────
  ipcMain.on(IPC.WINDOW_MINIMIZE, () => {
    const win = getOperatorWindow();
    if (win && !win.isDestroyed()) {
      win.minimize();
    }
  });

  ipcMain.on(IPC.WINDOW_MAXIMIZE, () => {
    const win = getOperatorWindow();
    if (win && !win.isDestroyed()) {
      if (win.isMaximized()) {
        win.unmaximize();
      } else {
        win.maximize();
      }
    }
  });

  ipcMain.on(IPC.WINDOW_CLOSE, () => {
    const win = getOperatorWindow();
    if (win && !win.isDestroyed()) {
      win.close();
    }
  });

  ipcMain.on('window:force-close', async () => {
    await clearRecoveryFile();
    app.exit(0);
  });

  ipcMain.handle(IPC.WINDOW_IS_MAXIMIZED, () => {
    const win = getOperatorWindow();
    return win && !win.isDestroyed() ? win.isMaximized() : false;
  });

  // ─── 2. Display Management ─────────────────────────────────
  ipcMain.handle(IPC.GET_DISPLAYS, () => {
    return getAllDisplayInfos();
  });

  ipcMain.handle(IPC.REFRESH_DISPLAYS, () => {
    return getAllDisplayInfos();
  });

  ipcMain.on(IPC.IDENTIFY_DISPLAYS, () => {
    identifyDisplays();
  });

  ipcMain.on(IPC.SET_OUTPUT_DISPLAY, async (_event, displayId: unknown) => {
    if (typeof displayId !== 'number') return;
    await saveSettings({ outputDisplayId: displayId });

    // If output window is already open, move it to the selected display
    const outWin = getOutputWindow();
    if (outWin && !outWin.isDestroyed()) {
      const targetDisplay = getDisplayById(displayId);
      if (targetDisplay) {
        outWin.setFullScreen(false);
        outWin.setBounds(targetDisplay.bounds);
        outWin.setFullScreen(true);
      }
    }
  });

  // ─── 3. Output Window Lifecycle ────────────────────────────
  ipcMain.on(IPC.OPEN_OUTPUT, (_event, displayId?: unknown) => {
    const targetDisplayId = typeof displayId === 'number' ? displayId : undefined;
    createOutputWindow({ displayId: targetDisplayId, movable: false });
  });

  ipcMain.on(IPC.CLOSE_OUTPUT, () => {
    closeOutputWindow();
  });

  ipcMain.handle(IPC.OUTPUT_STATUS, () => {
    return isOutputOpen();
  });

  ipcMain.on(IPC.OPEN_MOVABLE_OUTPUT, () => {
    openMovableOutput();
  });

  ipcMain.on(IPC.FULLSCREEN_OUTPUT, () => {
    fullscreenOutputHere();
  });

  // ─── 4. Output Commands (Operator -> Output Window) ────────
  // Remember the last show command + freeze/blackout so a (re)opened
  // output window can be resynced on OUTPUT_READY instead of staying black.
  let lastShowCommand: { channel: string; args: unknown[] } | null = null;
  let isOutputFrozen = false;
  const sendToOutput = (channel: string, ...args: unknown[]) => {
    const outWin = getOutputWindow();
    if (outWin && !outWin.isDestroyed()) outWin.webContents.send(channel, ...args);
  };
  ipcMain.on(
    IPC.OUTPUT_SHOW_IMAGE,
    (_event, pathVal: unknown, fitMode: unknown, transition?: unknown, transitionDuration?: unknown) => {
      if (typeof pathVal !== 'string') return;

      const validFit = (['fit', 'fill', 'stretch', 'actual'] as ImageFitMode[]).includes(fitMode as ImageFitMode)
        ? (fitMode as ImageFitMode)
        : 'fit';

      lastShowCommand = { channel: IPC.OUTPUT_SHOW_IMAGE, args: [pathVal, validFit, transition, transitionDuration] };
      sendToOutput(IPC.OUTPUT_SHOW_IMAGE, pathVal, validFit, transition, transitionDuration);
    }
  );

  ipcMain.on(IPC.OUTPUT_SHOW_VIDEO, (_event, pathVal: unknown, options?: unknown) => {
    if (typeof pathVal !== 'string') return;
    lastShowCommand = { channel: IPC.OUTPUT_SHOW_VIDEO, args: [pathVal, options] };
    sendToOutput(IPC.OUTPUT_SHOW_VIDEO, pathVal, options);
  });

  ipcMain.on(
    IPC.OUTPUT_SHOW_TEXT,
    (_event, config: unknown, transition?: unknown, transitionDuration?: unknown) => {
      if (!config || typeof config !== 'object') return;
      lastShowCommand = { channel: IPC.OUTPUT_SHOW_TEXT, args: [config as TextConfig, transition, transitionDuration] };
      sendToOutput(IPC.OUTPUT_SHOW_TEXT, config as TextConfig, transition, transitionDuration);
    }
  );

  ipcMain.on(
    IPC.OUTPUT_SHOW_BLACK,
    (_event, transition?: unknown, transitionDuration?: unknown) => {
      lastShowCommand = { channel: IPC.OUTPUT_SHOW_BLACK, args: [transition, transitionDuration] };
      sendToOutput(IPC.OUTPUT_SHOW_BLACK, transition, transitionDuration);
    }
  );

  // Track blackout state in main process to guarantee output window sync across open/reopen
  let isOutputBlackout = false;

  ipcMain.on(IPC.OUTPUT_FREEZE, () => {
    isOutputFrozen = true;
    const outWin = getOutputWindow();
    if (outWin && !outWin.isDestroyed()) {
      outWin.webContents.send(IPC.OUTPUT_FREEZE);
    }
  });

  ipcMain.on(IPC.OUTPUT_UNFREEZE, () => {
    isOutputFrozen = false;
    const outWin = getOutputWindow();
    if (outWin && !outWin.isDestroyed()) {
      outWin.webContents.send(IPC.OUTPUT_UNFREEZE);
    }
  });

  ipcMain.on(IPC.OUTPUT_BLACKOUT, () => {
    isOutputBlackout = true;
    const outWin = getOutputWindow();
    if (outWin && !outWin.isDestroyed()) {
      outWin.webContents.send(IPC.OUTPUT_BLACKOUT);
    }
  });

  ipcMain.on(IPC.OUTPUT_RESTORE, () => {
    isOutputBlackout = false;
    const outWin = getOutputWindow();
    if (outWin && !outWin.isDestroyed()) {
      outWin.webContents.send(IPC.OUTPUT_RESTORE);
    }
  });

  ipcMain.on(IPC.OUTPUT_TEST_PATTERN, (_event, type: unknown) => {
    const outWin = getOutputWindow();
    if (outWin && !outWin.isDestroyed() && typeof type === 'string') {
      outWin.webContents.send(IPC.OUTPUT_TEST_PATTERN, type as TestPatternType);
    }
  });

  ipcMain.on(IPC.OUTPUT_IDENTIFY, (_event, num: unknown) => {
    const outWin = getOutputWindow();
    if (outWin && !outWin.isDestroyed() && typeof num === 'number') {
      outWin.webContents.send(IPC.OUTPUT_IDENTIFY, num);
    }
  });

  ipcMain.on(IPC.OUTPUT_VIDEO_CONTROL, (_event, action: unknown, value?: unknown) => {
    const outWin = getOutputWindow();
    if (outWin && !outWin.isDestroyed() && typeof action === 'string') {
      outWin.webContents.send(IPC.OUTPUT_VIDEO_CONTROL, action, value);
    }
  });

  ipcMain.on(IPC.OUTPUT_TRANSITION, (_event, type: unknown, duration?: unknown) => {
    const outWin = getOutputWindow();
    if (outWin && !outWin.isDestroyed() && typeof type === 'string') {
      outWin.webContents.send(IPC.OUTPUT_TRANSITION, type as TransitionType, duration);
    }
  });

  // ─── 5. Output Window Events (Output -> Operator Window) ───
  ipcMain.on(IPC.OUTPUT_VIDEO_ENDED, () => {
    const opWin = getOperatorWindow();
    if (opWin && !opWin.isDestroyed()) {
      opWin.webContents.send(IPC.OUTPUT_VIDEO_ENDED);
    }
  });

  ipcMain.on(IPC.OUTPUT_VIDEO_TIME, (_event, current: unknown, duration: unknown, playing: unknown) => {
    const opWin = getOperatorWindow();
    if (opWin && !opWin.isDestroyed()) {
      opWin.webContents.send(IPC.OUTPUT_VIDEO_TIME, current, duration, playing === true);
    }
  });

  ipcMain.on(IPC.OUTPUT_READY, () => {
    const outWin = getOutputWindow();
    if (outWin && !outWin.isDestroyed()) {
      if (lastShowCommand) {
        outWin.webContents.send(lastShowCommand.channel, ...lastShowCommand.args);
      }
      if (isOutputFrozen) outWin.webContents.send(IPC.OUTPUT_FREEZE);
      if (isOutputBlackout) outWin.webContents.send(IPC.OUTPUT_BLACKOUT);
    }
    const opWin = getOperatorWindow();
    if (opWin && !opWin.isDestroyed()) {
      opWin.webContents.send(IPC.OUTPUT_READY);
    }
  });

  // ─── 6. Project Management ─────────────────────────────────
  ipcMain.handle(IPC.PROJECT_NEW, async () => {
    setCurrentProjectPath(null);
    return true;
  });

  ipcMain.handle(IPC.PROJECT_OPEN, async (_event, customPath?: unknown) => {
    let filePath: string | null = null;

    if (typeof customPath === 'string' && customPath.trim().length > 0) {
      filePath = customPath;
    } else {
      const opWin = getOperatorWindow();
      const result = await dialog.showOpenDialog(opWin || undefined!, {
        title: 'Open Stage Wizard Project',
        filters: [{ name: 'Stage Wizard Project', extensions: ['stagewizard', 'stagecue', 'json'] }],
        properties: ['openFile'],
      });
      if (!result.canceled && result.filePaths.length > 0) {
        filePath = result.filePaths[0];
      }
    }

    if (!filePath) return null;

    try {
      const project = await loadProjectFile(filePath);
      return project;
    } catch (err) {
      console.error('Failed to open project:', err);
      return null;
    }
  });

  ipcMain.handle(IPC.PROJECT_SAVE, async (_event, data: unknown) => {
    if (!validateProjectData(data)) {
      throw new Error('Invalid project data to save');
    }

    let currentPath = getCurrentProjectPath();
    if (!currentPath) {
      const opWin = getOperatorWindow();
      const result = await dialog.showSaveDialog(opWin || undefined!, {
        title: 'Save Stage Wizard Project',
        defaultPath: `${data.name || 'Untitled'}${PROJECT_EXTENSION}`,
        filters: [{ name: 'Stage Wizard Project', extensions: ['stagewizard', 'stagecue'] }],
      });
      if (result.canceled || !result.filePath) {
        return false;
      }
      currentPath = result.filePath;
    }

    try {
      await saveProjectFile(currentPath, data);
      return true;
    } catch (err) {
      console.error('Failed to save project:', err);
      return false;
    }
  });

  ipcMain.handle(IPC.PROJECT_SAVE_AS, async (_event, data: unknown) => {
    if (!validateProjectData(data)) {
      throw new Error('Invalid project data to save as');
    }

    const opWin = getOperatorWindow();
    const result = await dialog.showSaveDialog(opWin || undefined!, {
      title: 'Save Stage Wizard Project As',
      defaultPath: `${data.name || 'Untitled'}${PROJECT_EXTENSION}`,
      filters: [{ name: 'Stage Wizard Project', extensions: ['stagewizard', 'stagecue'] }],
    });

    if (result.canceled || !result.filePath) {
      return null;
    }

    try {
      const actualPath = await saveProjectFile(result.filePath, data);
      return actualPath;
    } catch (err) {
      console.error('Failed to save project as:', err);
      return null;
    }
  });

  ipcMain.handle(IPC.PROJECT_EXPORT_PORTABLE, async (_event, data: unknown) => {
    if (!validateProjectData(data)) {
      throw new Error('Invalid project data to export');
    }
    const opWin = getOperatorWindow();
    const result = await dialog.showSaveDialog(opWin || undefined!, {
      title: 'Export Portable Project Package',
      defaultPath: `${data.name || 'Project'}.stagewizard.zip`,
      filters: [{ name: 'Stage Wizard Portable Package', extensions: ['zip', 'stagewizard.zip'] }],
    });
    if (result.canceled || !result.filePath) {
      return false;
    }
    return exportPortableProject(data, result.filePath);
  });

  ipcMain.handle(IPC.PROJECT_IMPORT_PORTABLE, async () => {
    const opWin = getOperatorWindow();
    const result = await dialog.showOpenDialog(opWin || undefined!, {
      title: 'Import Portable Project Package',
      filters: [{ name: 'Stage Wizard Portable Package', extensions: ['zip', 'stagewizard.zip'] }],
      properties: ['openFile'],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    return importPortableProject(result.filePaths[0]);
  });

  ipcMain.handle('project:save-recovery', async (_event, data: unknown) => {
    if (!validateProjectData(data)) return false;
    await saveRecoveryFile(data);
    return true;
  });

  ipcMain.handle(IPC.PROJECT_GET_RECENT, async () => {
    return getRecentProjects();
  });

  // ─── 7. Media ──────────────────────────────────────────────
  ipcMain.handle(IPC.IMPORT_MEDIA, async () => {
    const opWin = getOperatorWindow();
    const result = await dialog.showOpenDialog(opWin || undefined!, {
      title: 'Import Media Files',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'All Supported Media',
          extensions: [
            'mp4', 'webm', 'mov', 'avi', 'mkv',
            'png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg',
            'mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac',
          ],
        },
        { name: 'Video Files', extensions: ['mp4', 'webm', 'mov', 'avi', 'mkv'] },
        { name: 'Image Files', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg'] },
        { name: 'Audio Files', extensions: ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac'] },
        { name: 'All Files', extensions: ['*'] },
      ],
    });

    return result.canceled ? [] : result.filePaths;
  });

  ipcMain.handle(IPC.CHECK_MEDIA, async (_event, filePath: unknown) => {
    if (typeof filePath !== 'string') return 'missing';
    return checkMedia(filePath);
  });

  ipcMain.handle(IPC.CHECK_ALL_MEDIA, async (_event, cues: unknown, bgmTracks?: unknown) => {
    const validCues = Array.isArray(cues) ? (cues as Cue[]) : [];
    const validBgm = Array.isArray(bgmTracks) ? (bgmTracks as BGMTrack[]) : [];
    return checkAllMedia(validCues, validBgm);
  });

  ipcMain.handle(IPC.RESOLVE_MEDIA_PATH, async () => {
    const opWin = getOperatorWindow();
    const result = await dialog.showOpenDialog(opWin || undefined!, {
      title: 'Relocate / Find Media File',
      properties: ['openFile'],
      filters: [{ name: 'All Files', extensions: ['*'] }],
    });
    return result.canceled || result.filePaths.length === 0 ? null : result.filePaths[0];
  });

  ipcMain.handle(IPC.DIAGNOSE_MEDIA, async (_event, filePath: unknown, cueType: unknown) => {
    return diagnoseMedia(typeof filePath === 'string' ? filePath : '', (cueType as CueType) || 'image');
  });

  // ─── 8. Settings & Locale ──────────────────────────────────
  ipcMain.handle(IPC.GET_SETTINGS, () => {
    return getSettingsSync();
  });

  ipcMain.on(IPC.SET_SETTINGS, async (_event, partialSettings: unknown) => {
    if (!partialSettings || typeof partialSettings !== 'object') return;
    const updated = await saveSettings(partialSettings as Partial<ProjectSettings>);

    // Update auto-save interval if changed
    if (typeof (partialSettings as Partial<ProjectSettings>).autoSaveInterval === 'number') {
      // Reconfigured by caller or index.ts
    }

    const language = (partialSettings as Partial<ProjectSettings>).language;
    if (language === 'fa' || language === 'en') {
      await updateMenuLocale(language);
    }
  });

  ipcMain.handle(IPC.GET_LOCALE, () => {
    const s = getSettingsSync();
    return s.language || 'fa';
  });

  ipcMain.on(IPC.SET_LOCALE, async (_event, locale: unknown) => {
    if (locale === 'fa' || locale === 'en') {
      await saveSettings({ language: locale });
      await updateMenuLocale(locale);
    }
  });

  // ─── 9. Audio Devices ──────────────────────────────────────
  ipcMain.handle(IPC.AUDIO_GET_DEVICES, () => {
    return [];
  });

  // ─── 10. App Info ──────────────────────────────────────────
  ipcMain.handle(IPC.GET_APP_INFO, (): AppInfo => {
    return {
      appName: APP_NAME,
      appSubtitle: APP_SUBTITLE,
      // Real packaged version (package.json), so About and the updater agree
      appVersion: app.getVersion() || APP_VERSION,
      developer: APP_DEVELOPER,
      descriptionEn: APP_DESCRIPTION_EN,
      descriptionFa: APP_DESCRIPTION_FA,
      electronVersion: process.versions.electron || '',
      chromiumVersion: process.versions.chrome || '',
      nodeVersion: process.versions.node || '',
      platform: process.platform,
      arch: process.arch,
    };
  });

  ipcMain.handle(IPC.GET_APP_PATH, (_event, name: unknown) => {
    if (typeof name !== 'string') return '';
    try {
      return app.getPath(name as any);
    } catch {
      return '';
    }
  });

  // ─── 11. File System & Dialogs ─────────────────────────────
  ipcMain.handle(IPC.READ_FILE_AS_DATA_URL, async (_event, filePath: unknown) => {
    if (typeof filePath !== 'string') return null;
    return readFileAsDataUrl(filePath);
  });

  ipcMain.handle(IPC.FILE_EXISTS, async (_event, filePath: unknown) => {
    if (typeof filePath !== 'string') return false;
    return fileExists(filePath);
  });

  ipcMain.handle(IPC.SHOW_OPEN_DIALOG, async (_event, options: unknown) => {
    const opWin = getOperatorWindow();
    return dialog.showOpenDialog(opWin || undefined!, (options as Electron.OpenDialogOptions) || {});
  });

  ipcMain.handle(IPC.SHOW_SAVE_DIALOG, async (_event, options: unknown) => {
    const opWin = getOperatorWindow();
    return dialog.showSaveDialog(opWin || undefined!, (options as Electron.SaveDialogOptions) || {});
  });
}
