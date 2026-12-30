// src/main/displays.ts — Display detection, selection, and monitoring using Electron screen API
import { screen, BrowserWindow, Display } from 'electron';
import { DisplayInfo } from '../shared/types';

let identifyWindows: BrowserWindow[] = [];
let identifyTimer: NodeJS.Timeout | null = null;
let cleanupMonitoring: (() => void) | null = null;

/**
 * Convert Electron Display object to shared DisplayInfo
 */
export function toDisplayInfo(display: Display, index: number, primaryId: number): DisplayInfo {
  const isPrimary = display.id === primaryId;
  const label = display.label && display.label.trim().length > 0
    ? display.label
    : `Display ${index + 1} (${display.bounds.width}×${display.bounds.height}${isPrimary ? ' - Primary' : ''})`;

  return {
    id: display.id,
    label,
    bounds: {
      x: display.bounds.x,
      y: display.bounds.y,
      width: display.bounds.width,
      height: display.bounds.height,
    },
    workArea: {
      x: display.workArea.x,
      y: display.workArea.y,
      width: display.workArea.width,
      height: display.workArea.height,
    },
    scaleFactor: display.scaleFactor || 1,
    isPrimary,
    isInternal: (display as Display & { internal?: boolean }).internal ?? false,
    rotation: display.rotation || 0,
  };
}

/**
 * Get all available displays mapped to DisplayInfo
 */
export function getAllDisplayInfos(): DisplayInfo[] {
  const primary = screen.getPrimaryDisplay();
  const all = screen.getAllDisplays();

  return all.map((d, index) => toDisplayInfo(d, index, primary.id));
}

/**
 * Get a specific display by its ID
 */
export function getDisplayById(displayId: number): Display | undefined {
  return screen.getAllDisplays().find((d) => d.id === displayId);
}

/**
 * Get primary display info
 */
export function getPrimaryDisplayInfo(): DisplayInfo {
  const primary = screen.getPrimaryDisplay();
  return toDisplayInfo(primary, 0, primary.id);
}

/**
 * Identify all connected displays by overlaying a large, readable indicator on each
 */
export function identifyDisplays(): void {
  // Close any existing identification overlays
  closeIdentifyWindows();

  const primary = screen.getPrimaryDisplay();
  const allDisplays = screen.getAllDisplays();

  allDisplays.forEach((display, index) => {
    const displayNum = index + 1;
    const isPrimary = display.id === primary.id;
    const label = display.label || `Display ${displayNum}`;
    const res = `${display.bounds.width} × ${display.bounds.height}`;
    const scale = `${Math.round(display.scaleFactor * 100)}%`;

    const overlay = new BrowserWindow({
      x: display.bounds.x,
      y: display.bounds.y,
      width: display.bounds.width,
      height: display.bounds.height,
      frame: false,
      transparent: true,
      alwaysOnTop: true,
      skipTaskbar: true,
      focusable: false,
      resizable: false,
      movable: false,
      hasShadow: false,
      backgroundColor: '#00000000',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
    });

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            width: 100vw;
            height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            background: transparent;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            overflow: hidden;
            user-select: none;
          }
          .card {
            background: rgba(17, 24, 39, 0.94);
            border: 3px solid #3b82f6;
            border-radius: 24px;
            padding: 48px 64px;
            text-align: center;
            box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 40px rgba(59, 130, 246, 0.4);
            animation: fadeIn 0.25s ease-out;
            color: #ffffff;
            min-width: 420px;
          }
          .num {
            font-size: 110px;
            font-weight: 800;
            line-height: 1;
            color: #60a5fa;
            text-shadow: 0 4px 20px rgba(96, 165, 250, 0.5);
            margin-bottom: 12px;
          }
          .label {
            font-size: 26px;
            font-weight: 700;
            letter-spacing: -0.02em;
            color: #f3f4f6;
            margin-bottom: 8px;
          }
          .badge {
            display: inline-block;
            background: ${isPrimary ? '#10b981' : '#3b82f6'};
            color: #ffffff;
            font-size: 13px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            padding: 4px 14px;
            border-radius: 9999px;
            margin-bottom: 16px;
          }
          .meta {
            font-size: 17px;
            color: #9ca3af;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          }
          @keyframes fadeIn {
            from { opacity: 0; transform: scale(0.92); }
            to { opacity: 1; transform: scale(1); }
          }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="num">${displayNum}</div>
          <div class="label">${escapeHtml(label)}</div>
          <div class="badge">${isPrimary ? 'Primary Display' : 'Output Display'}</div>
          <div class="meta">${res} &bull; Scale: ${scale}</div>
        </div>
      </body>
      </html>
    `;

    overlay.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`);
    overlay.setIgnoreMouseEvents(true);
    identifyWindows.push(overlay);
  });

  // Automatically close all identification overlays after 3.5 seconds
  if (identifyTimer) clearTimeout(identifyTimer);
  identifyTimer = setTimeout(() => {
    identifyTimer = null;
    closeIdentifyWindows();
  }, 3500);
}

/**
 * Close any open identify overlays
 */
export function closeIdentifyWindows(): void {
  if (identifyTimer) {
    clearTimeout(identifyTimer);
    identifyTimer = null;
  }
  identifyWindows.forEach((win) => {
    if (!win.isDestroyed()) {
      win.close();
    }
  });
  identifyWindows = [];
}

/**
 * Escape HTML utility
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Monitor display changes and trigger callbacks
 */
export function initDisplayMonitoring(
  onDisplayChange: (event: 'added' | 'removed' | 'metrics-changed', displays: DisplayInfo[]) => void
): () => void {
  if (cleanupMonitoring) {
    cleanupMonitoring();
  }

  const handleAdded = () => {
    onDisplayChange('added', getAllDisplayInfos());
  };

  const handleRemoved = () => {
    onDisplayChange('removed', getAllDisplayInfos());
  };

  const handleMetricsChanged = () => {
    onDisplayChange('metrics-changed', getAllDisplayInfos());
  };

  screen.on('display-added', handleAdded);
  screen.on('display-removed', handleRemoved);
  screen.on('display-metrics-changed', handleMetricsChanged);

  cleanupMonitoring = () => {
    screen.removeListener('display-added', handleAdded);
    screen.removeListener('display-removed', handleRemoved);
    screen.removeListener('display-metrics-changed', handleMetricsChanged);
    cleanupMonitoring = null;
  };

  return cleanupMonitoring;
}
