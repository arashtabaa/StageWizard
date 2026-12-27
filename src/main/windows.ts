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
  operatorWindow.on('maximize', () => {
    operatorWindow?.webContents.send('window:maximize-change', true);
  });

  operatorWindow.on('unmaximize', () => {
    operatorWindow?.webContents.send('window:maximize-change', false);
  });

  operatorWindow.on('closed', () => {
    operatorWindow = null;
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
  isOutputMovableMode = !!options?.movable;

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

  loadOutputContent(outputWindow);

  outputWindow.once('ready-to-show', () => {
    if (outputWindow && !outputWindow.isDestroyed()) {
      outputWindow.show();
      if (!isOutputMovableMode) {
        outputWindow.setFullScreen(true);
      }
      notifyOutputStatus(true);
    }
  });

  outputWindow.on('closed', () => {
    outputWindow = null;
    isOutputMovableMode = false;
    notifyOutputStatus(false);
  });

  return outputWindow;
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
export function closeOutputWindow(): void {
  if (outputWindow && !outputWindow.isDestroyed()) {
    outputWindow.close();
  }
  outputWindow = null;
  isOutputMovableMode = false;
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
