// src/main/menu.ts — Complete application menu with i18n support and dynamic rebuilding
import { Menu, MenuItemConstructorOptions, app, shell, BrowserWindow } from 'electron';
import enLocale from '../shared/locales/en.json';
import faLocale from '../shared/locales/fa.json';
import { IPC, APP_NAME, APP_VERSION } from '../shared/types';
import { getOperatorWindow } from './windows';
import { getAllDisplayInfos } from './displays';
import { getRecentProjects } from './project';

let currentLocale: 'en' | 'fa' = 'fa';

function getStrings(locale: 'en' | 'fa') {
  return locale === 'fa' ? faLocale.menu : enLocale.menu;
}

function sendMenuAction(action: string): void {
  const win = getOperatorWindow();
  if (win && !win.isDestroyed()) {
    win.webContents.send(IPC.MENU_ACTION, action);
  }
}

/**
 * Build and set the application menu
 */
export async function buildAppMenu(locale: 'en' | 'fa' = currentLocale): Promise<Menu> {
  currentLocale = locale;
  const t = getStrings(locale);
  const recentProjects = await getRecentProjects();
  const displays = getAllDisplayInfos();

  // Submenu for Recent Projects
  const recentSubmenu: MenuItemConstructorOptions[] =
    recentProjects.length > 0
      ? recentProjects.map((filePath) => ({
          label: filePath.replace(/&/g, '&&'),
          click: () => sendMenuAction(`open-recent:${filePath}`),
        }))
      : [{ label: locale === 'fa' ? '(هیچ)' : '(Empty)', enabled: false }];

  // Submenu for Display Selection
  const displaySubmenu: MenuItemConstructorOptions[] = displays.map((disp, idx) => ({
    label: disp.label,
    click: () => {
      const win = getOperatorWindow();
      if (win && !win.isDestroyed()) {
        win.webContents.send(IPC.SET_OUTPUT_DISPLAY, disp.id);
      }
    },
  }));

  const template: MenuItemConstructorOptions[] = [
    // 1. FILE
    {
      label: t.file,
      submenu: [
        {
          label: t.newProject,
          accelerator: 'CmdOrCtrl+N',
          click: () => sendMenuAction('new-project'),
        },
        {
          label: t.openProject,
          accelerator: 'CmdOrCtrl+O',
          click: () => sendMenuAction('open-project'),
        },
        { type: 'separator' },
        {
          label: t.save,
          accelerator: 'CmdOrCtrl+S',
          click: () => sendMenuAction('save-project'),
        },
        {
          label: t.saveAs,
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => sendMenuAction('save-project-as'),
        },
        { type: 'separator' },
        {
          label: t.importMedia,
          accelerator: 'CmdOrCtrl+I',
          click: () => sendMenuAction('import-media'),
        },
        {
          label: t.recentProjects,
          submenu: recentSubmenu,
        },
        { type: 'separator' },
        {
          label: t.exit,
          accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Alt+F4',
          click: () => sendMenuAction('exit'),
        },
      ],
    },

    // 2. EDIT
    {
      label: t.edit,
      submenu: [
        { label: t.undo, role: 'undo' },
        { label: t.redo, role: 'redo' },
        { type: 'separator' },
        { label: t.cut, role: 'cut' },
        { label: t.copy, role: 'copy' },
        { label: t.paste, role: 'paste' },
        { label: t.delete, role: 'delete' },
        { type: 'separator' },
        { label: t.selectAll, role: 'selectAll' },
      ],
    },

    // 3. CUE
    {
      label: t.cue,
      submenu: [
        {
          label: t.addCue,
          accelerator: 'CmdOrCtrl+Shift+A',
          click: () => sendMenuAction('add-cue'),
        },
        {
          label: t.duplicateCue,
          accelerator: 'CmdOrCtrl+D',
          click: () => sendMenuAction('duplicate-cue'),
        },
        {
          label: t.removeCue,
          click: () => sendMenuAction('remove-cue'),
        },
        { type: 'separator' },
        {
          label: t.moveUp,
          accelerator: 'Alt+Up',
          click: () => sendMenuAction('move-cue-up'),
        },
        {
          label: t.moveDown,
          accelerator: 'Alt+Down',
          click: () => sendMenuAction('move-cue-down'),
        },
      ],
    },

    // 4. PLAYBACK
    {
      label: t.playback,
      submenu: [
        {
          label: t.goLive,
          accelerator: 'F5',
          registerAccelerator: false,
          click: () => sendMenuAction('go-live'),
        },
        {
          label: t.previousCue,
          accelerator: 'F6',
          registerAccelerator: false,
          click: () => sendMenuAction('prev-cue'),
        },
        {
          label: t.nextCue,
          accelerator: 'F7',
          registerAccelerator: false,
          click: () => sendMenuAction('next-cue'),
        },
        { type: 'separator' },
        {
          label: t.playPause,
          click: () => sendMenuAction('play-pause'),
        },
        {
          label: t.stop,
          click: () => sendMenuAction('stop-playback'),
        },
        {
          label: t.restart,
          click: () => sendMenuAction('restart-playback'),
        },
        { type: 'separator' },
        {
          label: t.fadeInMusic,
          click: () => sendMenuAction('fade-in-music'),
        },
        {
          label: t.fadeOutMusic,
          click: () => sendMenuAction('fade-out-music'),
        },
      ],
    },

    // 5. OUTPUT
    {
      label: t.output,
      submenu: [
        {
          label: t.selectOutputDisplay || `${t.selectDisplay}...`,
          accelerator: 'F11',
          click: () => sendMenuAction('select-display'),
        },
        {
          label: t.openOutput,
          accelerator: 'F10',
          click: () => sendMenuAction('open-output'),
        },
        {
          label: t.closeOutput,
          accelerator: 'Shift+F10',
          click: () => sendMenuAction('close-output'),
        },
        {
          label: t.identifyDisplays,
          accelerator: 'F12',
          click: () => sendMenuAction('identify-displays'),
        },
        {
          label: t.refreshDisplays,
          click: () => sendMenuAction('refresh-displays'),
        },
        {
          label: t.projectorTest,
          click: () => sendMenuAction('projector-test'),
        },
        {
          label: t.freeze,
          accelerator: 'F8',
          registerAccelerator: false,
          click: () => sendMenuAction('freeze'),
        },
        {
          label: t.blackout,
          accelerator: 'F9',
          registerAccelerator: false,
          click: () => sendMenuAction('blackout'),
        },
        {
          label: t.emergencyOutput,
          click: () => sendMenuAction('emergency-output'),
        },
      ],
    },

    // 6. TOOLS
    {
      label: t.tools,
      submenu: [
        {
          label: t.testCenter,
          click: () => sendMenuAction('open-test-center'),
        },
        {
          label: t.preflightCheck,
          click: () => sendMenuAction('preflight-check'),
        },
        {
          label: t.mediaCheck,
          click: () => sendMenuAction('media-check'),
        },
        {
          label: t.audioTest,
          click: () => sendMenuAction('audio-test'),
        },
        {
          label: t.videoTest,
          click: () => sendMenuAction('video-test'),
        },
        { type: 'separator' },
        {
          label: t.keyboardShortcuts,
          click: () => sendMenuAction('keyboard-shortcuts'),
        },
        {
          label: t.settings,
          accelerator: 'CmdOrCtrl+,',
          click: () => sendMenuAction('settings'),
        },
      ],
    },

    // 7. VIEW
    {
      label: t.view,
      submenu: [
        {
          label: t.toggleSidebar,
          accelerator: 'CmdOrCtrl+B',
          click: () => sendMenuAction('toggle-sidebar'),
        },
        {
          label: t.togglePreview,
          accelerator: 'CmdOrCtrl+P',
          click: () => sendMenuAction('toggle-preview'),
        },
        {
          label: t.resetLayout,
          click: () => sendMenuAction('reset-layout'),
        },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
      ],
    },

    // 8. HELP
    {
      label: t.help,
      submenu: [
        {
          label: t.documentation,
          click: () => shell.openExternal('https://github.com/arashtabaa/StageWizard'),
        },
        {
          label: t.checkForUpdates,
          click: () => sendMenuAction('check-updates'),
        },
        {
          label: t.about,
          click: () => sendMenuAction('about'),
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
  return menu;
}

/**
 * Update the menu locale and rebuild
 */
export async function updateMenuLocale(locale: 'en' | 'fa'): Promise<void> {
  currentLocale = locale;
  await buildAppMenu(locale);
}
