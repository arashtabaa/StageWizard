// test-runner-e2e.ts — Headless/Automated QA visual inspector for Stage Wizard in Electron
import { app, BrowserWindow } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

app.whenReady().then(async () => {
  // Wait for dev server if running, or launch locally
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, '../out/preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
  });

  const url = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
  await win.loadURL(url);

  console.log('LOADED URL:', url);
  // Allow React to mount
  await new Promise((r) => setTimeout(r, 2000));

  // Run comprehensive evaluation script in DOM
  const results = await win.webContents.executeJavaScript(`(${function () {
    const report: Record<string, any> = {};

    // 1. Check sidebar container and sizing
    const sidebar = document.querySelector('.sidebar') as HTMLElement;
    report.sidebarFound = !!sidebar;
    if (sidebar) {
      const rect = sidebar.getBoundingClientRect();
      report.sidebarWidth = rect.width;
      report.sidebarHeight = rect.height;
      report.sidebarNoHorizontalScroll = sidebar.scrollWidth <= sidebar.clientWidth;
    }

    // 2. Check panel splitter
    const splitter = document.querySelector('.panel-splitter') as HTMLElement;
    report.splitterFound = !!splitter;

    // 3. Check Stage Core title
    const headerTitle = document.querySelector('.sidebar__header span');
    report.headerTitleText = headerTitle?.textContent || '';

    // 4. Test Add Sample Cues via store if available or UI
    const store = (window as any).useStore ? (window as any).useStore.getState() : null;
    report.storeExposed = !!store;

    return report;
  }.toString()})()`);

  console.log('TEST RESULTS:', JSON.stringify(results, null, 2));

  // Capture screenshot
  const image = await win.webContents.capturePage();
  const screenshotPath = path.join(process.cwd(), 'qa-screenshot-initial.png');
  fs.writeFileSync(screenshotPath, image.toPNG());
  console.log('SCREENSHOT SAVED TO:', screenshotPath);

  app.quit();
});
