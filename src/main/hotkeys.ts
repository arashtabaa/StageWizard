// src/main/hotkeys.ts — Global keyboard shortcuts registration & dispatch
import { globalShortcut, BrowserWindow } from 'electron';
import { IPC } from '../shared/types';
import { getOperatorWindow } from './windows';

let areHotkeysRegistered = false;

interface ShortcutDef {
  accelerator: string;
  channel: string;
  description: string;
}

const SHORTCUT_DEFINITIONS: ShortcutDef[] = [
  { accelerator: 'F5', channel: IPC.HOTKEY_GO_LIVE, description: 'Go Live' },
  { accelerator: 'F6', channel: IPC.HOTKEY_PREV, description: 'Previous Cue' },
  { accelerator: 'F7', channel: IPC.HOTKEY_NEXT, description: 'Next Cue' },
  { accelerator: 'F8', channel: IPC.HOTKEY_FREEZE, description: 'Freeze / Unfreeze' },
  { accelerator: 'F9', channel: IPC.HOTKEY_BLACKOUT, description: 'Blackout / Restore' },
];

/**
 * Register all global shortcuts
 */
export function registerGlobalHotkeys(targetWindow?: BrowserWindow | null): boolean {
  // Always clean up previous registrations first
  unregisterGlobalHotkeys();

  let allSuccess = true;

  for (const def of SHORTCUT_DEFINITIONS) {
    try {
      const registered = globalShortcut.register(def.accelerator, () => {
        const win = getOperatorWindow() || (targetWindow && !targetWindow.isDestroyed() ? targetWindow : null);
        if (win && !win.isDestroyed()) {
          win.webContents.send(def.channel);
        }
      });

      if (!registered) {
        console.warn(`Failed to register global shortcut: ${def.accelerator} (${def.description})`);
        allSuccess = false;
      }
    } catch (err) {
      console.error(`Error registering shortcut ${def.accelerator}:`, err);
      allSuccess = false;
    }
  }

  areHotkeysRegistered = allSuccess;
  return allSuccess;
}

/**
 * Unregister all registered global shortcuts
 */
export function unregisterGlobalHotkeys(): void {
  try {
    globalShortcut.unregisterAll();
  } catch (err) {
    console.error('Error unregistering shortcuts:', err);
  }
  areHotkeysRegistered = false;
}

/**
 * Check if global shortcuts are currently registered
 */
export function areHotkeysActive(): boolean {
  return areHotkeysRegistered;
}
