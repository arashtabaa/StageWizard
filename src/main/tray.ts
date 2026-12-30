import { app, Tray, Menu, nativeImage } from 'electron';
import { getOperatorWindow, getTrayIconPath } from './windows';
import { IPC, APP_NAME, APP_MODULE, APP_SUBTITLE } from '../shared/types';
import * as fs from 'fs';

let tray: Tray | null = null;

/**
 * Fallback procedural tray icon
 */
function createDefaultTrayIcon(): Electron.NativeImage {
  const trayPath = getTrayIconPath();
  if (trayPath && fs.existsSync(trayPath)) {
    return nativeImage.createFromPath(trayPath);
  }

  // 16x16 RGBA buffer fallback
  const width = 16;
  const height = 16;
  const buffer = Buffer.alloc(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const isInner = x >= 4 && x <= 11 && y >= 4 && y <= 11;
      if (isInner) {
        buffer[idx] = 46;     // Emerald
        buffer[idx + 1] = 204;
        buffer[idx + 2] = 153;
        buffer[idx + 3] = 255;
      } else {
        buffer[idx + 3] = 0;
      }
    }
  }

  return nativeImage.createFromBuffer(buffer, { width, height });
}

function sendToOperator(channel: string): void {
  const win = getOperatorWindow();
  if (win && !win.isDestroyed()) {
    win.webContents.send(channel);
  }
}

/**
 * Initialize the system tray
 */
export function initTray(): Tray {
  if (tray) {
    return tray;
  }

  const trayPath = getTrayIconPath();
  const icon = (trayPath && fs.existsSync(trayPath))
    ? nativeImage.createFromPath(trayPath)
    : createDefaultTrayIcon();

  tray = new Tray(icon);
  tray.setToolTip(`${APP_NAME} • ${APP_SUBTITLE}`);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: `${APP_NAME} (${APP_MODULE})`,
      click: () => {
        const win = getOperatorWindow();
        if (win && !win.isDestroyed()) {
          if (win.isMinimized()) win.restore();
          win.show();
          win.focus();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Go Live (F5)',
      click: () => sendToOperator(IPC.HOTKEY_GO_LIVE),
    },
    {
      label: 'Next Cue (F7)',
      click: () => sendToOperator(IPC.HOTKEY_NEXT),
    },
    {
      label: 'Previous Cue (F6)',
      click: () => sendToOperator(IPC.HOTKEY_PREV),
    },
    { type: 'separator' },
    {
      label: 'Output Hold (F8)',
      click: () => sendToOperator(IPC.HOTKEY_FREEZE),
    },
    {
      label: 'Blackout (F9)',
      click: () => sendToOperator(IPC.HOTKEY_BLACKOUT),
    },
    { type: 'separator' },
    {
      label: `Exit ${APP_NAME}`,
      click: () => {
        const win = getOperatorWindow();
        if (win && !win.isDestroyed()) {
          if (win.isMinimized()) win.restore();
          win.show();
          win.focus();
          win.webContents.send(IPC.MENU_ACTION, 'exit');
        } else {
          app.quit();
        }
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  // Left-click on tray icon restores/focuses operator window
  tray.on('click', () => {
    const win = getOperatorWindow();
    if (win && !win.isDestroyed()) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
  });

  return tray;
}

/**
 * Destroy the system tray on quit
 */
export function destroyTray(): void {
  if (tray) {
    tray.destroy();
    tray = null;
  }
}
