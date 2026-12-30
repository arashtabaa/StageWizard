// src/main/windows.ts — Window creation and lifecycle management for Operator & Output windows
import { BrowserWindow, screen, app } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { IPC } from '../shared/types';
import { getDisplayById } from './displays';

let operatorWindow: BrowserWindow | null = null;
let outputWindow: BrowserWindow | null = null;
let isOutputMovableMode = false;

/**
 * Resolve icon path for application windows
 */
export function getAppIconPath(): string {
  const candidates = [
    path.join(__dirname, '../../resources/branding/stagewizard-icon.png'),
    path.join(process.resourcesPath, 'branding/stagewizard-icon.png'),
    path.join(__dirname, '../resources/branding/stagewizard-icon.png'),
    path.join(app.getAppPath(), 'resources/branding/stagewizard-icon.png'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || '';
}

export function getTrayIconPath(): string {
  const candidates = [
    path.join(__dirname, '../../resources/branding/stagewizard-tray.png'),
    path.join(process.resourcesPath, 'branding/stagewizard-tray.png'),
    path.join(__dirname, '../resources/branding/stagewizard-tray.png'),
    path.join(app.getAppPath(), 'resources/branding/stagewizard-tray.png'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || getAppIconPath();
}

/**
 * Resolve correct preload script path
 */
function getPreloadPath(scriptName: 'index.js' | 'output.js'): string {
  // Try standard electron-vite output directory: out/preload/<scriptName>
  const directPath = path.join(__dirname, '../preload', scriptName);
  if (fs.existsSync(directPath)) {
    return directPath;
  }
  // Try sibling directory in dev
  const localPath = path.join(__dirname, scriptName);
  if (fs.existsSync(localPath)) {
    return localPath;
  }
  return directPath;
}

/**
 * Get current operator window instance
 */
export function getOperatorWindow(): BrowserWindow | null {
  return operatorWindow && !operatorWindow.isDestroyed() ? operatorWindow : null;
}

/**
 * Get current output window instance
 */
export function getOutputWindow(): BrowserWindow | null {
  return outputWindow && !outputWindow.isDestroyed() ? outputWindow : null;
}

/**
 * Check if output window is currently open
 */
export function isOutputOpen(): boolean {
  return outputWindow !== null && !outputWindow.isDestroyed();
}

/**
 * Check if output window is in movable mode
 */
export function isOutputMovable(): boolean {
  return isOutputMovableMode;
}

/**
 * Notify the operator window about output window status changes
 */
export function notifyOutputStatus(isOpen: boolean): void {
  const op = getOperatorWindow();
  if (op) {
    op.webContents.send(IPC.OUTPUT_STATUS, isOpen);
  }
}

/**
 * Create or focus the Operator Window (laptop display, frameless title bar)
 */
export function createOperatorWindow(): BrowserWindow {
  if (operatorWindow && !operatorWindow.isDestroyed()) {
    if (operatorWindow.isMinimized()) operatorWindow.restore();
    operatorWindow.focus();
    return operatorWindow;
  }

  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenWidth, height: screenHeight } = primaryDisplay.workArea;

  const initialWidth = Math.min(1366, Math.max(1024, Math.round(screenWidth * 0.9)));
  const initialHeight = Math.min(880, Math.max(700, Math.round(screenHeight * 0.9)));

  operatorWindow = new BrowserWindow({
    width: initialWidth,
    height: initialHeight,
    minWidth: 1024,
    minHeight: 700,
    center: true,
    frame: false, // Custom title bar for Stage Wizard
    backgroundColor: '#12151c',
    show: false,
    title: 'Stage Wizard - Stage Core',
    icon: getAppIconPath() || undefined,
    webPreferences: {
      preload: getPreloadPath('index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true,
    },
  });

  // Load operator content
  if (process.env['ELECTRON_RENDERER_URL']) {
    operatorWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    operatorWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  operatorWindow.once('ready-to-show', () => {
    if (operatorWindow && !operatorWindow.isDestroyed()) {
      operatorWindow.show();
      operatorWindow.focus();
    }
  });

  // Track maximize state changes for renderer custom title bar
  const opWin = operatorWindow;
  opWin.on('maximize', () => {
    if (!opWin.isDestroyed()) opWin.webContents.send('window:maximize-change', true);
  });

  opWin.on('unmaximize', () => {
    if (!opWin.isDestroyed()) opWin.webContents.send('window:maximize-change', false);
  });

  opWin.on('closed', () => {
    if (operatorWindow === opWin) operatorWindow = null;
    // When operator closes, close output window as well
    if (outputWindow && !outputWindow.isDestroyed()) {
      outputWindow.close();
    }
  });

  return operatorWindow;
}

/**
 * Helper to load output window URL in dev or prod
 */
function loadOutputContent(window: BrowserWindow): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL'];
  if (devUrl) {
    // In dev mode with Vite
    const parsed = new URL(devUrl);
    // Try output path on the dev server
    window.loadURL(`${parsed.origin}/output/index.html`).catch(() => {
      window.loadURL(`${devUrl}#output`).catch(() => {
        window.loadURL(devUrl);
      });
    });
  } else {
    // In production
    const candidates = [
      path.join(__dirname, '../renderer/output/index.html'),
      path.join(__dirname, '../renderer/output.html'),
      path.join(__dirname, '../output/index.html'),
      path.join(__dirname, '../renderer/index.html'),
    ];

    const found = candidates.find((p) => fs.existsSync(p));
    if (found) {
      window.loadFile(found);
    } else {
      window.loadFile(path.join(__dirname, '../renderer/index.html'), { hash: 'output' });
    }
  }
}

/**
 * Create or update the Output Window (projector / audience display)
 */
export function createOutputWindow(options?: {
  displayId?: number;
  movable?: boolean;
}): BrowserWindow {
  const wantMovable = !!options?.movable;
  // Frame/skipTaskbar are creation-time only: recreate when mode changes
  if (outputWindow && !outputWindow.isDestroyed() && isOutputMovableMode !== wantMovable) {
    const old = outputWindow;
    outputWindow = null;
    old.close();
  }
  isOutputMovableMode = wantMovable;

  // Determine target display
  const allDisplays = screen.getAllDisplays();
  const primaryDisplay = screen.getPrimaryDisplay();

  let targetDisplay = options?.displayId ? getDisplayById(options.displayId) : undefined;

  // If no target display specified, pick the first non-primary display (projector)
  if (!targetDisplay) {
    const secondaryDisplay = allDisplays.find((d) => d.id !== primaryDisplay.id);
    targetDisplay = secondaryDisplay || primaryDisplay;
  }

  // If output window already exists, reconfigure position and mode
  if (outputWindow && !outputWindow.isDestroyed()) {
    if (isOutputMovableMode) {
      outputWindow.setFullScreen(false);
      outputWindow.setMenuBarVisibility(true);
      outputWindow.setBounds({
        x: targetDisplay.bounds.x + 80,
        y: targetDisplay.bounds.y + 80,
        width: 960,
        height: 540,
      });
      outputWindow.focus();
    } else {
      outputWindow.setBounds(targetDisplay.bounds);
      outputWindow.setFullScreen(true);
      outputWindow.focus();
    }
    notifyOutputStatus(true);
    return outputWindow;
  }

  if (isOutputMovableMode) {
    // Movable / Emergency Fallback mode
    outputWindow = new BrowserWindow({
      title: 'Stage Wizard - Projector Output (Movable Mode)',
      width: 960,
      height: 540,
      minWidth: 480,
      minHeight: 270,
      x: targetDisplay.bounds.x + 60,
      y: targetDisplay.bounds.y + 60,
      frame: true,
      backgroundColor: '#000000',
      skipTaskbar: false,
      resizable: true,
      movable: true,
      show: false,
      icon: getAppIconPath() || undefined,
      webPreferences: {
        preload: getPreloadPath('output.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        webSecurity: true,
      },
    });
  } else {
    // Standard Projector mode: Frameless, borderless, fullscreen on designated display
    outputWindow = new BrowserWindow({
      title: 'Stage Wizard - Projector Output',
      x: targetDisplay.bounds.x,
      y: targetDisplay.bounds.y,
      width: targetDisplay.bounds.width,
      height: targetDisplay.bounds.height,
      frame: false,
      fullscreen: true,
      backgroundColor: '#000000',
      skipTaskbar: true,
      autoHideMenuBar: true,
      show: false,
      alwaysOnTop: false,
      icon: getAppIconPath() || undefined,
      webPreferences: {
        preload: getPreloadPath('output.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        webSecurity: true,
      },
    });
  }

  const win = outputWindow;
  loadOutputContent(win);

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) {
      win.show();
      if (outputWindow === win && !isOutputMovableMode) {
        win.setFullScreen(true);
      }
      if (outputWindow === win) notifyOutputStatus(true);
    }
  });

  win.on('closed', () => {
    if (outputWindow === win) {
      outputWindow = null;
      isOutputMovableMode = false;
      notifyOutputStatus(false);
    }
  });

  return win;
}

/**
 * Open movable output window (emergency mode)
 */
export function openMovableOutput(): BrowserWindow {
  return createOutputWindow({ movable: true });
}

/**
 * Close output window safely
 */
/** Close the output window if its display was disconnected (avoid it landing fullscreen on the operator screen). */
export function closeOutputIfDisplayGone(displays: { bounds: { x: number; y: number; width: number; height: number } }[]): void {
  if (!outputWindow || outputWindow.isDestroyed() || isOutputMovableMode) return;
  const b = outputWindow.getBounds();
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const stillVisible = displays.some(
    (d) => cx >= d.bounds.x && cx < d.bounds.x + d.bounds.width && cy >= d.bounds.y && cy < d.bounds.y + d.bounds.height
  );
  if (!stillVisible) closeOutputWindow();
}

export function closeOutputWindow(): void {
  const win = outputWindow;
  outputWindow = null;
  isOutputMovableMode = false;
  if (win && !win.isDestroyed()) {
    win.close();
  }
  notifyOutputStatus(false);
}

/**
 * Fullscreen output window on the current display where the output window resides
 */
export function fullscreenOutputHere(): void {
  if (!outputWindow || outputWindow.isDestroyed()) {
    createOutputWindow({ movable: false });
    return;
  }

  const currentBounds = outputWindow.getBounds();
  const currentDisplay = screen.getDisplayMatching(currentBounds);

  outputWindow.setFullScreen(false);
  outputWindow.setBounds(currentDisplay.bounds);
  outputWindow.setFullScreen(true);
  isOutputMovableMode = false;
  notifyOutputStatus(true);
}
