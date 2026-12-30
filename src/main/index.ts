import { app, BrowserWindow, protocol } from 'electron';
import { Readable } from 'stream';
import * as path from 'path';
import * as fs from 'fs';
import {
  createOperatorWindow,
  getOperatorWindow,
  closeOutputIfDisplayGone,
} from './windows';
import { initDisplayMonitoring } from './displays';
import { registerIpcHandlers } from './ipc-handlers';
import { registerUpdateHandlers, scheduleAutoUpdateCheck } from './updater';
import { registerGlobalHotkeys, unregisterGlobalHotkeys } from './hotkeys';
import { buildAppMenu } from './menu';
import { initTray, destroyTray } from './tray';
import {
  loadSettings,
  checkRecoveryFile,
  stopAutoSave,
  clearRecoveryFile,
} from './project';
import { IPC, APP_ID } from '../shared/types';

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.mp4':
    case '.m4v':
      return 'video/mp4';
    case '.webm':
      return 'video/webm';
    case '.mov':
      return 'video/quicktime';
    case '.mkv':
      return 'video/x-matroska';
    case '.mp3':
      return 'audio/mpeg';
    case '.wav':
      return 'audio/wav';
    case '.ogg':
      return 'audio/ogg';
    case '.m4a':
    case '.aac':
      return 'audio/mp4';
    case '.flac':
      return 'audio/flac';
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.svg':
      return 'image/svg+xml';
    default:
      return 'application/octet-stream';
  }
}

// Set stable Windows App User Model ID early
app.setAppUserModelId(APP_ID);

// Register privileged custom scheme before app ready
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
      bypassCSP: true,
    },
  },
]);

// Ensure single instance lock for reliable projection control
const gotLock = app.requestSingleInstanceLock();

if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const opWin = getOperatorWindow();
    if (opWin && !opWin.isDestroyed()) {
      if (opWin.isMinimized()) opWin.restore();
      opWin.focus();
    }
  });

  // App initialization
  app.whenReady().then(async () => {
    // 0. Register media protocol handler to serve local images/videos/audio safely with HTTP 206 Range support
    protocol.handle('media', (request) => {
      try {
        const parsed = new URL(request.url);
        let rawPath = decodeURIComponent(parsed.pathname);

        // If host was interpreted as a drive letter e.g. media://c/...
        if (/^[a-zA-Z]$/.test(parsed.host)) {
          rawPath = `${parsed.host.toUpperCase()}:${rawPath}`;
        } else if (/^\/[a-zA-Z]:/.test(rawPath)) {
          // e.g. /C:/Users/...
          rawPath = rawPath.slice(1);
        }

        rawPath = rawPath.replace(/\\/g, '/');

        // Check if file exists on disk
        if (!fs.existsSync(rawPath)) {
          console.warn('[media-protocol] File not found on disk:', rawPath);
          return new Response('File not found', { status: 404 });
        }

        const stat = fs.statSync(rawPath);
        if (!stat.isFile()) {
          return new Response('Not a file', { status: 404 });
        }
        const fileSize = stat.size;
        const mimeType = getMimeType(rawPath);
        const rangeHeader = request.headers.get('range') || request.headers.get('Range');

        if (rangeHeader && fileSize > 0) {
          const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
          if (match) {
            let start: number;
            let end: number;
            if (!match[1] && match[2]) {
              // Suffix range: last N bytes
              const suffix = parseInt(match[2], 10);
              start = Math.max(0, fileSize - suffix);
              end = fileSize - 1;
            } else {
              start = match[1] ? parseInt(match[1], 10) : 0;
              end = match[2] ? Math.min(fileSize - 1, parseInt(match[2], 10)) : fileSize - 1;
            }

            if (isNaN(start) || start >= fileSize || start > end) {
              return new Response(null, {
                status: 416,
                headers: {
                  'Content-Range': `bytes */${fileSize}`,
                },
              });
            }

            const chunkSize = end - start + 1;
            const nodeStream = fs.createReadStream(rawPath, { start, end });
            if (request.signal) {
              request.signal.addEventListener('abort', () => nodeStream.destroy(), { once: true });
            }
            const webStream = Readable.toWeb(nodeStream) as unknown as BodyInit;

            return new Response(webStream, {
              status: 206,
              headers: {
                'Content-Range': `bytes ${start}-${end}/${fileSize}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': String(chunkSize),
                'Content-Type': mimeType,
              },
            });
          }
        }

        const nodeStream = fs.createReadStream(rawPath);
        if (request.signal) {
          request.signal.addEventListener('abort', () => nodeStream.destroy(), { once: true });
        }
        const webStream = Readable.toWeb(nodeStream) as unknown as BodyInit;

        return new Response(webStream, {
          status: 200,
          headers: {
            'Accept-Ranges': 'bytes',
            'Content-Length': String(fileSize),
            'Content-Type': mimeType,
          },
        });
      } catch (err) {
        console.error('Failed to handle media protocol request:', request.url, err);
        return new Response('Media load failed', { status: 500 });
      }
    });

    // 1. Load user settings & preferences
    const settings = await loadSettings();

    // 2. Setup display change listeners (connect/disconnect/resolution changes)
    initDisplayMonitoring((event, displays) => {
      if (event === 'removed') {
        closeOutputIfDisplayGone(displays);
      }
      const opWin = getOperatorWindow();
      if (opWin && !opWin.isDestroyed()) {
        opWin.webContents.send(IPC.DISPLAY_CHANGED, { event, displays });
      }
      // Keep menu display items synced dynamically
      buildAppMenu().catch(() => {});
    });

    // 3. Register centralized IPC handlers
    registerIpcHandlers();
    registerUpdateHandlers();

    // 4. Create primary Operator Window
    const operatorWindow = createOperatorWindow();

    // 5. Build dynamic application menu with user language
    await buildAppMenu(settings.language || 'fa');

    // 6. Initialize system tray with live action shortcuts
    initTray();

    // 6b. Silent automatic update check (never blocks startup or shows errors)
    scheduleAutoUpdateCheck();

    // 7. Register hardware global hotkeys (F5, F6, F7, F8, F9)
    registerGlobalHotkeys(operatorWindow);

    // 8. Check for emergency recovery session from previous crash
    operatorWindow.webContents.once('did-finish-load', async () => {
      try {
        const recoveryProject = await checkRecoveryFile();
        if (recoveryProject && !operatorWindow.isDestroyed()) {
          operatorWindow.webContents.send('project:recovery-available', recoveryProject);
        }
      } catch (err) {
        console.error('Error checking recovery session:', err);
      }

      // 9. Automated Visual QA runner (when STAGEWIZARD_QA is set)
      if (process.env.STAGEWIZARD_QA === 'true') {
        try {
          const qaScriptPath = path.join(process.cwd(), 'scripts/qa-runner.js');
          if (fs.existsSync(qaScriptPath)) {
            const runner = require(qaScriptPath);
            await runner.runQA(operatorWindow);
          }
        } catch (qaErr) {
          console.error('[QA RUNNER ERROR]', qaErr);
        }
      }

      // 10. Automated Packaged Smoke Test runner (when STAGEWIZARD_SMOKE is set)
      if (process.env.STAGEWIZARD_SMOKE === 'true') {
        try {
          const smokeScriptPath = path.join(process.cwd(), 'scripts/smoke-runner.js');
          if (fs.existsSync(smokeScriptPath)) {
            const runner = require(smokeScriptPath);
            await runner.runSmokeTest(operatorWindow);
          }
        } catch (smokeErr) {
          console.error('[SMOKE RUNNER ERROR]', smokeErr);
        }
      }

      // 11. Automated Regression Verification runner (when STAGEWIZARD_REGRESSION is set)
      if (process.env.STAGEWIZARD_REGRESSION === 'true') {
        try {
          const regressionScriptPath = path.join(process.cwd(), 'scripts/regression-runner.js');
          if (fs.existsSync(regressionScriptPath)) {
            const runner = require(regressionScriptPath);
            await runner.runRegressionVerification(operatorWindow);
          }
        } catch (regErr) {
          console.error('[REGRESSION RUNNER ERROR]', regErr);
        }
      }
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createOperatorWindow();
      }
    });
  });

  // Quit when all windows are closed (except on macOS if needed, though StageCue quits cleanly)
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  // Clean shutdown
  app.on('will-quit', () => {
    unregisterGlobalHotkeys();
    stopAutoSave();
    destroyTray();
    clearRecoveryFile().catch(() => {});
  });
}
