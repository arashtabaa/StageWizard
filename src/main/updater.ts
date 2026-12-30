// src/main/updater.ts — In-app update check + install via GitHub Releases.
// No electron-updater: the shipped artifact is a portable exe, so checking,
// verified download, and replacement are implemented directly. The renderer
// never supplies a download URL; it only asks main to check / install, and
// main uses the asset from its own last check after re-validating the URL.
import { app, ipcMain } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';
import * as crypto from 'crypto';
import { spawn } from 'child_process';
import { IPC } from '../shared/types';
import {
  UPDATE_API_URL,
  InstallKind,
  UpdateCheckResult,
  UpdateInfo,
  UpdateInstallResult,
  UpdateProgress,
  evaluateRelease,
  isTrustedDownloadUrl,
  GitHubRelease,
} from '../shared/update';
import { getOperatorWindow } from './windows';
import { getSettingsSync } from './project';

const CHECK_TIMEOUT_MS = 10_000;
const AUTO_CHECK_DELAY_MS = 5_000;

let lastAvailable: UpdateInfo | null = null;
let downloadAbort: AbortController | null = null;
let installInProgress = false;

export function getInstallKind(): InstallKind {
  if (!app.isPackaged) return 'dev';
  return process.env.PORTABLE_EXECUTABLE_FILE ? 'portable' : 'nsis';
}

function userAgent(): string {
  return `StageWizard/${app.getVersion()} (+https://github.com/arashtabaa/StageWizard)`;
}

function fetchJson(url: string, timeoutMs: number): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': userAgent(),
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`GitHub API responded ${res.statusCode}`));
          return;
        }
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
          } catch (err) {
            reject(err);
          }
        });
        res.on('error', reject);
      }
    );
    req.setTimeout(timeoutMs, () => req.destroy(new Error('Update check timed out')));
    req.on('error', reject);
  });
}

export async function checkForUpdates(): Promise<UpdateCheckResult> {
  const currentVersion = app.getVersion();
  try {
    const release = (await fetchJson(UPDATE_API_URL, CHECK_TIMEOUT_MS)) as GitHubRelease;
    const result = evaluateRelease(release, currentVersion, getInstallKind());
    lastAvailable = result.status === 'available' ? result.info : null;
    return result;
  } catch (err) {
    // Offline at a venue is normal: callers decide whether to surface this.
    return {
      status: 'error',
      currentVersion,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function sendProgress(progress: UpdateProgress): void {
  const win = getOperatorWindow();
  if (win && !win.isDestroyed()) {
    win.webContents.send(IPC.UPDATE_EVENT, { type: 'progress', progress });
  }
}

/** Download with redirect following; every hop must stay on a trusted host. */
function downloadFile(
  url: string,
  destPath: string,
  totalBytes: number,
  signal: AbortSignal,
  redirectsLeft = 5
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!isTrustedDownloadUrl(url)) {
      reject(new Error('Untrusted download URL'));
      return;
    }
    const req = https.get(url, { headers: { 'User-Agent': userAgent() } }, (res) => {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400 && res.headers.location) {
        res.resume();
        if (redirectsLeft <= 0) {
          reject(new Error('Too many redirects'));
          return;
        }
        downloadFile(res.headers.location, destPath, totalBytes, signal, redirectsLeft - 1).then(
          resolve,
          reject
        );
        return;
      }
      if (status !== 200) {
        res.resume();
        reject(new Error(`Download responded ${status}`));
        return;
      }
      const out = fs.createWriteStream(destPath);
      let downloaded = 0;
      let lastSent = 0;
      const onAbort = () => {
        req.destroy(new Error('cancelled'));
        out.destroy();
      };
      signal.addEventListener('abort', onAbort, { once: true });
      res.on('data', (chunk: Buffer) => {
        downloaded += chunk.length;
        const now = Date.now();
        if (now - lastSent >= 150 || downloaded === totalBytes) {
          lastSent = now;
          sendProgress({
            downloadedBytes: downloaded,
            totalBytes,
            percent: totalBytes > 0 ? Math.min(100, Math.round((downloaded / totalBytes) * 100)) : 0,
          });
        }
      });
      res.pipe(out);
      out.on('finish', () => {
        signal.removeEventListener('abort', onAbort);
        out.close(() => resolve());
      });
      out.on('error', (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      });
      res.on('error', reject);
    });
    req.on('error', reject);
  });
}

async function verifyDownload(filePath: string, info: UpdateInfo): Promise<void> {
  const asset = info.asset!;
  const stat = await fs.promises.stat(filePath);
  if (stat.size !== asset.size) {
    throw new Error(`Downloaded size ${stat.size} does not match expected ${asset.size}`);
  }
  if (asset.sha256) {
    const hash = crypto.createHash('sha256');
    await new Promise<void>((resolve, reject) => {
      const stream = fs.createReadStream(filePath);
      stream.on('data', (c) => hash.update(c));
      stream.on('end', resolve);
      stream.on('error', reject);
    });
    if (hash.digest('hex') !== asset.sha256) {
      throw new Error('Downloaded file failed SHA-256 verification');
    }
  }
}

function psQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

/**
 * Portable self-replace: a detached PowerShell helper waits for this process
 * to exit, swaps the exe (keeping a backup until the new file is in place),
 * relaunches it, and cleans up. Retries cover the portable launcher still
 * holding the file briefly after the app exits.
 */
function launchPortableSwap(newExePath: string, targetExePath: string): void {
  const helperPath = path.join(app.getPath('temp'), `stagewizard-update-${Date.now()}.ps1`);
  const backupPath = `${targetExePath}.bak`;
  const script = [
    `$pidToWait = ${process.pid}`,
    `$newExe = ${psQuote(newExePath)}`,
    `$target = ${psQuote(targetExePath)}`,
    `$backup = ${psQuote(backupPath)}`,
    `try { Wait-Process -Id $pidToWait -Timeout 120 -ErrorAction SilentlyContinue } catch {}`,
    `$swapped = $false`,
    `for ($i = 0; $i -lt 60 -and -not $swapped; $i++) {`,
    `  try {`,
    `    if (Test-Path $backup) { Remove-Item $backup -Force -ErrorAction Stop }`,
    `    Move-Item $target $backup -Force -ErrorAction Stop`,
    `    try {`,
    `      Move-Item $newExe $target -Force -ErrorAction Stop`,
    `      $swapped = $true`,
    `    } catch {`,
    `      Move-Item $backup $target -Force -ErrorAction SilentlyContinue`,
    `      throw`,
    `    }`,
    `  } catch { Start-Sleep -Milliseconds 500 }`,
    `}`,
    `if ($swapped) {`,
    `  Remove-Item $backup -Force -ErrorAction SilentlyContinue`,
    `  Start-Process $target`,
    `} else {`,
    `  # Swap failed: keep the downloaded build and open its folder via the exe itself.`,
    `  Start-Process $newExe`,
    `}`,
    `Remove-Item $MyInvocation.MyCommand.Path -Force -ErrorAction SilentlyContinue`,
  ].join('\r\n');
  fs.writeFileSync(helperPath, script, 'utf8');
  const child = spawn(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', helperPath],
    { detached: true, stdio: 'ignore', windowsHide: true }
  );
  child.unref();
}

async function isWritable(filePath: string): Promise<boolean> {
  try {
    await fs.promises.access(path.dirname(filePath), fs.constants.W_OK);
    await fs.promises.access(filePath, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

async function downloadAndInstall(): Promise<UpdateInstallResult> {
  if (installInProgress) return { status: 'error', error: 'Update already in progress' };
  const kind = getInstallKind();
  if (kind === 'dev') return { status: 'dev-mode' };

  if (!lastAvailable) {
    const check = await checkForUpdates();
    if (check.status !== 'available') {
      return {
        status: 'error',
        error: check.status === 'error' ? check.error : 'No update available',
      };
    }
  }
  const info = lastAvailable!;
  if (!info.asset || !isTrustedDownloadUrl(info.asset.downloadUrl)) {
    return { status: 'error', error: 'Release has no downloadable build for this install type' };
  }

  installInProgress = true;
  downloadAbort = new AbortController();
  const tempPath = path.join(app.getPath('temp'), info.asset.name);
  const partPath = `${tempPath}.part`;
  try {
    sendProgress({ downloadedBytes: 0, totalBytes: info.asset.size, percent: 0 });
    await downloadFile(info.asset.downloadUrl, partPath, info.asset.size, downloadAbort.signal);
    await verifyDownload(partPath, info);
    await fs.promises.rename(partPath, tempPath);

    if (kind === 'portable') {
      const target = process.env.PORTABLE_EXECUTABLE_FILE!;
      if (!(await isWritable(target))) {
        // Read-only location (e.g. Program Files / locked USB): save the new
        // build to Downloads and tell the user instead of failing silently.
        const fallback = path.join(app.getPath('downloads'), info.asset.name);
        await fs.promises.copyFile(tempPath, fallback);
        await fs.promises.unlink(tempPath).catch(() => {});
        return { status: 'saved-fallback', path: fallback };
      }
      launchPortableSwap(tempPath, target);
      setTimeout(() => app.quit(), 300);
      return { status: 'installing' };
    }

    // NSIS installed build: hand over to the installer, then quit so it can
    // replace the running files.
    const child = spawn(tempPath, [], { detached: true, stdio: 'ignore' });
    child.unref();
    setTimeout(() => app.quit(), 300);
    return { status: 'installing' };
  } catch (err) {
    await fs.promises.unlink(partPath).catch(() => {});
    if (downloadAbort.signal.aborted) return { status: 'cancelled' };
    return { status: 'error', error: err instanceof Error ? err.message : String(err) };
  } finally {
    installInProgress = false;
    downloadAbort = null;
  }
}

export function registerUpdateHandlers(): void {
  ipcMain.handle(IPC.UPDATE_CHECK, async (): Promise<UpdateCheckResult> => checkForUpdates());
  ipcMain.handle(
    IPC.UPDATE_DOWNLOAD_INSTALL,
    async (): Promise<UpdateInstallResult> => downloadAndInstall()
  );
  ipcMain.on(IPC.UPDATE_CANCEL_DOWNLOAD, () => {
    downloadAbort?.abort();
  });
}

/**
 * Silent automatic check shortly after startup. Never blocks startup, never
 * surfaces errors; only an available update reaches the renderer.
 */
export function scheduleAutoUpdateCheck(): void {
  setTimeout(() => {
    try {
      if (getSettingsSync().autoCheckUpdates === false) return;
    } catch {
      return;
    }
    checkForUpdates()
      .then((result) => {
        if (result.status !== 'available') return;
        const win = getOperatorWindow();
        if (win && !win.isDestroyed()) {
          win.webContents.send(IPC.UPDATE_EVENT, { type: 'available', info: result.info });
        }
      })
      .catch(() => {});
  }, AUTO_CHECK_DELAY_MS);
}
