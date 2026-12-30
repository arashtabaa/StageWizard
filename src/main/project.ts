// src/main/project.ts — Project file management (.stagecue JSON), save/load/autosave/recovery and settings
import { app } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { ProjectFile, ProjectSettings, Cue, DEFAULT_SETTINGS, PROJECT_EXTENSION, LEGACY_PROJECT_EXTENSION, sanitizeSettings } from '../shared/types';

import * as os from 'os';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const RECENT_PROJECTS_LIMIT = 10;
let currentProjectPath: string | null = null;
let autoSaveTimer: NodeJS.Timeout | null = null;
let cachedSettings: ProjectSettings = { ...DEFAULT_SETTINGS };

/**
 * Path to store user preferences
 */
function getSettingsFilePath(): string {
  const currentPath = path.join(app.getPath('userData'), 'stagewizard-settings.json');
  const legacyPath = path.join(app.getPath('userData'), 'stagecue-settings.json');
  if (!fs.existsSync(currentPath) && fs.existsSync(legacyPath)) {
    try {
      fs.copyFileSync(legacyPath, currentPath);
    } catch {
      // ignore
    }
  }
  return currentPath;
}

/**
 * Path to store recent projects history
 */
function getRecentProjectsFilePath(): string {
  const currentPath = path.join(app.getPath('userData'), 'stagewizard-recent.json');
  const legacyPath = path.join(app.getPath('userData'), 'stagecue-recent.json');
  if (!fs.existsSync(currentPath) && fs.existsSync(legacyPath)) {
    try {
      fs.copyFileSync(legacyPath, currentPath);
    } catch {
      // ignore
    }
  }
  return currentPath;
}

/**
 * Path to recovery file for emergency crash recovery
 */
function getRecoveryFilePath(): string {
  return path.join(app.getPath('userData'), `recovery${PROJECT_EXTENSION}`);
}

/**
 * Get current project path
 */
export function getCurrentProjectPath(): string | null {
  return currentProjectPath;
}

/**
 * Set current project path
 */
export function setCurrentProjectPath(filePath: string | null): void {
  currentProjectPath = filePath;
}

/**
 * Validate project data structure
 */
export function validateProjectData(data: unknown): data is ProjectFile {
  if (!data || typeof data !== 'object') return false;
  const p = data as Partial<ProjectFile>;
  return (
    typeof p.version === 'string' &&
    typeof p.name === 'string' &&
    Array.isArray(p.cues) &&
    Array.isArray(p.bgmTracks) &&
    typeof p.settings === 'object' &&
    p.settings !== null &&
    p.cues.every((c) => !!c && typeof c === 'object' && typeof (c as Cue).id === 'string')
  );
}

/**
 * Load user settings from app data
 */
export async function loadSettings(): Promise<ProjectSettings> {
  try {
    const filePath = getSettingsFilePath();
    if (fs.existsSync(filePath)) {
      const content = await fs.promises.readFile(filePath, 'utf-8');
      // Corrupt JSON throws into the catch below (defaults); valid JSON with
      // junk values is sanitized key by key.
      const parsed: unknown = JSON.parse(content);
      cachedSettings = { ...DEFAULT_SETTINGS, ...sanitizeSettings(parsed) };
    } else {
      cachedSettings = { ...DEFAULT_SETTINGS };
      await saveSettings(cachedSettings);
    }
  } catch (err) {
    console.error('Failed to load settings, using defaults:', err);
    cachedSettings = { ...DEFAULT_SETTINGS };
  }
  return cachedSettings;
}

/**
 * Synchronous getter for cached settings
 */
export function getSettingsSync(): ProjectSettings {
  return cachedSettings;
}

/**
 * Save user settings to app data
 */
export async function saveSettings(settings: Partial<ProjectSettings>): Promise<ProjectSettings> {
  try {
    cachedSettings = { ...cachedSettings, ...sanitizeSettings(settings) };
    const filePath = getSettingsFilePath();
    await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
    // Atomic replace so a crash mid-write cannot corrupt the settings file.
    const tmpPath = `${filePath}.tmp`;
    await fs.promises.writeFile(tmpPath, JSON.stringify(cachedSettings, null, 2), 'utf-8');
    await fs.promises.rename(tmpPath, filePath);
  } catch (err) {
    console.error('Failed to save settings:', err);
  }
  return cachedSettings;
}

/**
 * Get recent projects list
 */
export async function getRecentProjects(): Promise<string[]> {
  try {
    const filePath = getRecentProjectsFilePath();
    if (!fs.existsSync(filePath)) {
      return [];
    }
    const content = await fs.promises.readFile(filePath, 'utf-8');
    const list = JSON.parse(content);
    if (Array.isArray(list)) {
      // Filter out non-existent project files
      const existing = list.filter((p) => typeof p === 'string' && fs.existsSync(p));
      return existing;
    }
  } catch (err) {
    console.error('Failed to read recent projects:', err);
  }
  return [];
}

/**
 * Add a project file path to recent projects list
 */
export async function addRecentProject(projectPath: string): Promise<void> {
  try {
    const recent = await getRecentProjects();
    const updated = [projectPath, ...recent.filter((p) => p !== projectPath)].slice(0, RECENT_PROJECTS_LIMIT);
    const filePath = getRecentProjectsFilePath();
    await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
    await fs.promises.writeFile(filePath, JSON.stringify(updated, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to update recent projects:', err);
  }
}

/**
 * Load a project file (.stagecue JSON)
 */
export async function loadProjectFile(filePath: string): Promise<ProjectFile> {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Project file does not exist: ${filePath}`);
  }

  const content = await fs.promises.readFile(filePath, 'utf-8');
  const parsed = JSON.parse(content);

  if (!validateProjectData(parsed)) {
    throw new Error('Invalid StageCue project file format');
  }

  currentProjectPath = filePath;
  await addRecentProject(filePath);
  return parsed;
}

/**
 * Save a project file (.stagecue JSON)
 */
export async function saveProjectFile(filePath: string, data: ProjectFile): Promise<string> {
  let targetPath = filePath;
  const lower = targetPath.toLowerCase();
  if (!lower.endsWith(PROJECT_EXTENSION) && !lower.endsWith(LEGACY_PROJECT_EXTENSION)) {
    targetPath += PROJECT_EXTENSION;
  }

  const updated: ProjectFile = {
    ...data,
    modifiedAt: new Date().toISOString(),
  };

  const jsonContent = JSON.stringify(updated, null, 2);
  const tempPath = `${targetPath}.tmp`;

  // Write to temporary file first then rename for atomic safe save
  await fs.promises.writeFile(tempPath, jsonContent, 'utf-8');
  await fs.promises.rename(tempPath, targetPath);

  currentProjectPath = targetPath;
  await addRecentProject(targetPath);

  // Clear recovery file after successful save
  await clearRecoveryFile();
  return targetPath;
}

/**
 * Save recovery snapshot
 */
export async function saveRecoveryFile(data: ProjectFile): Promise<void> {
  try {
    const recoveryPath = getRecoveryFilePath();
    await fs.promises.mkdir(path.dirname(recoveryPath), { recursive: true });
    const jsonContent = JSON.stringify(data, null, 2);
    await fs.promises.writeFile(recoveryPath, jsonContent, 'utf-8');
  } catch (err) {
    console.error('Failed to save recovery file:', err);
  }
}

/**
 * Check if a recovery file exists from a previous session/crash
 */
export async function checkRecoveryFile(): Promise<ProjectFile | null> {
  try {
    const recoveryPath = getRecoveryFilePath();
    if (!fs.existsSync(recoveryPath)) {
      return null;
    }
    const content = await fs.promises.readFile(recoveryPath, 'utf-8');
    const parsed = JSON.parse(content);
    if (validateProjectData(parsed)) {
      return parsed;
    }
  } catch (err) {
    console.error('Failed to read recovery file:', err);
  }
  return null;
}

/**
 * Delete recovery file
 */
export async function clearRecoveryFile(): Promise<void> {
  try {
    const recoveryPath = getRecoveryFilePath();
    if (fs.existsSync(recoveryPath)) {
      await fs.promises.unlink(recoveryPath);
    }
  } catch {
    // ignore
  }
}

/**
 * Start background autosave timer
 */
export function startAutoSave(
  getProjectData: () => ProjectFile | null,
  onAutoSaved?: (path: string | null) => void,
  intervalSeconds?: number
): void {
  stopAutoSave();

  const interval = (intervalSeconds || cachedSettings.autoSaveInterval || 60) * 1000;

  autoSaveTimer = setInterval(async () => {
    try {
      const data = getProjectData();
      if (!data) return;

      // Always save to recovery file
      await saveRecoveryFile(data);

      // If project has an existing saved file path, also save directly
      if (currentProjectPath && fs.existsSync(currentProjectPath)) {
        await saveProjectFile(currentProjectPath, data);
        if (onAutoSaved) onAutoSaved(currentProjectPath);
      } else {
        if (onAutoSaved) onAutoSaved(null);
      }
    } catch (err) {
      console.error('Autosave failed:', err);
    }
  }, Math.max(10000, interval)); // minimum 10 seconds
}

/**
 * Stop background autosave
 */
export function stopAutoSave(): void {
  if (autoSaveTimer) {
    clearInterval(autoSaveTimer);
    autoSaveTimer = null;
  }
}

/**
 * Export project and referenced assets into a portable bundle (.stagewizard.zip)
 */
export async function exportPortableProject(
  projectData: ProjectFile,
  targetZipPath: string,
  options?: { organizeByGroups?: boolean }
): Promise<boolean> {
  const organizeByGroups = options?.organizeByGroups ?? true;
  const tempDir = path.join(os.tmpdir(), `stagewizard-export-${Date.now()}`);
  const mediaDir = path.join(tempDir, 'Media');
  await fs.promises.mkdir(mediaDir, { recursive: true });

  const bundledProject: ProjectFile = JSON.parse(JSON.stringify(projectData));
  bundledProject.exportedAt = new Date().toISOString();

  // Create a map from group ID to safe group folder name
  const groupFolderMap = new Map<string, string>();
  if (bundledProject.groups && Array.isArray(bundledProject.groups)) {
    bundledProject.groups.forEach((g) => {
      const safeGroupName = (g.name || 'Group').replace(/[^a-zA-Z0-9_\-\u0600-\u06FF\s]/g, '_').trim() || 'Group';
      groupFolderMap.set(g.id, safeGroupName);
    });
  }

  // Copy cue media
  for (let i = 0; i < bundledProject.cues.length; i++) {
    const cue = bundledProject.cues[i];
    if (cue.mediaPath && fs.existsSync(cue.mediaPath)) {
      const origBase = path.basename(cue.mediaPath).replace(/[^a-zA-Z0-9._\-\u0600-\u06FF]/g, '_');
      const safeBase = `cue_${i + 1}_${origBase}`;

      let targetSubdir = mediaDir;
      let relativePrefix = 'Media';

      if (organizeByGroups) {
        const groupFolder = cue.groupId && groupFolderMap.has(cue.groupId)
          ? groupFolderMap.get(cue.groupId)!
          : 'Ungrouped';
        targetSubdir = path.join(mediaDir, groupFolder);
        relativePrefix = path.join('Media', groupFolder);
        await fs.promises.mkdir(targetSubdir, { recursive: true });
      }

      const destMedia = path.join(targetSubdir, safeBase);
      try {
        await fs.promises.copyFile(cue.mediaPath, destMedia);
        cue.mediaPath = path.join(relativePrefix, safeBase);
      } catch (err) {
        console.error(`Failed to copy cue media ${cue.mediaPath}:`, err);
      }
    }
  }

  // Copy BGM tracks
  const bgmSubdir = organizeByGroups ? path.join(mediaDir, 'BGM') : mediaDir;
  const bgmPrefix = organizeByGroups ? path.join('Media', 'BGM') : 'Media';
  if (organizeByGroups) {
    await fs.promises.mkdir(bgmSubdir, { recursive: true });
  }

  for (let i = 0; i < bundledProject.bgmTracks.length; i++) {
    const track = bundledProject.bgmTracks[i];
    if (track.path && fs.existsSync(track.path)) {
      const origBase = path.basename(track.path).replace(/[^a-zA-Z0-9._\-\u0600-\u06FF]/g, '_');
      const safeBase = `bgm_${i + 1}_${origBase}`;
      const destMedia = path.join(bgmSubdir, safeBase);
      try {
        await fs.promises.copyFile(track.path, destMedia);
        track.path = path.join(bgmPrefix, safeBase);
      } catch (err) {
        console.error(`Failed to copy bgm media ${track.path}:`, err);
      }
    }
  }

  // Write project.json
  const projectJsonPath = path.join(tempDir, 'project.json');
  await fs.promises.writeFile(projectJsonPath, JSON.stringify(bundledProject, null, 2), 'utf-8');

  // Zip to a temp file first so a failed export never destroys a previous one
  await fs.promises.mkdir(path.dirname(targetZipPath), { recursive: true });
  const tempZipPath = `${targetZipPath}.tmp-${Date.now()}.zip`;
  const psQuote = (v: string) => `'${v.replace(/'/g, "''")}'`;
  try {
    try {
      await execFileAsync('tar', ['-a', '-cf', tempZipPath, 'project.json', 'Media'], {
        cwd: tempDir,
      });
    } catch (tarErr) {
      console.warn('tar failed, attempting powershell fallback:', tarErr);
      const psCmd = `Compress-Archive -Path ${psQuote(`${tempDir}\\*`)} -DestinationPath ${psQuote(tempZipPath)} -Force`;
      await execFileAsync('powershell', ['-NoProfile', '-Command', psCmd]);
    }
    await fs.promises.rename(tempZipPath, targetZipPath);
  } finally {
    await fs.promises.rm(tempZipPath, { force: true }).catch(() => {});
    await fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }

  return true;
}

/**
 * Import a portable project bundle (.stagewizard.zip), extracting it to target directory
 */
export async function importPortableProject(
  zipPath: string,
  targetExtractDir?: string
): Promise<{ project: ProjectFile; projectPath: string } | null> {
  if (!fs.existsSync(zipPath)) {
    throw new Error(`File does not exist: ${zipPath}`);
  }

  const baseName = path.basename(zipPath, path.extname(zipPath)).replace(/\.stagewizard$/, '');
  const extractDir =
    targetExtractDir ||
    path.join(app.getPath('documents'), 'StageWizard', 'Projects', `${baseName}_${Date.now()}`);
  await fs.promises.mkdir(extractDir, { recursive: true });

  // Extract using built-in tar
  try {
    await execFileAsync('tar', ['-xf', zipPath, '-C', extractDir]);
  } catch (tarErr) {
    console.warn('tar extraction failed, attempting powershell fallback:', tarErr);
    const psQuote = (v: string) => `'${v.replace(/'/g, "''")}'`;
    const psCmd = `Expand-Archive -Path ${psQuote(zipPath)} -DestinationPath ${psQuote(extractDir)} -Force`;
    await execFileAsync('powershell', ['-NoProfile', '-Command', psCmd]);
  }

  const projectJsonPath = path.join(extractDir, 'project.json');
  if (!fs.existsSync(projectJsonPath)) {
    throw new Error('Invalid Stage Wizard portable project: project.json missing');
  }

  const content = await fs.promises.readFile(projectJsonPath, 'utf-8');
  const parsed = JSON.parse(content);
  if (!validateProjectData(parsed)) {
    throw new Error('Invalid Stage Wizard portable project: malformed project.json');
  }
  const project: ProjectFile = parsed;

  // Normalize relative media paths to absolute in extractDir (case-insensitive for 'media' / 'Media')
  project.cues.forEach((cue) => {
    if (cue.mediaPath && /^[Mm]edia[/\\]/.test(cue.mediaPath)) {
      cue.mediaPath = path.resolve(extractDir, cue.mediaPath);
    }
  });

  project.bgmTracks.forEach((track) => {
    if (track.path && /^[Mm]edia[/\\]/.test(track.path)) {
      track.path = path.resolve(extractDir, track.path);
    }
  });

  // Save as normal project file inside extractDir
  const safeName = (project.name || 'Project').replace(/[\\/:*?"<>|]/g, '_').trim() || 'Project';
  const normalizedProjPath = path.join(extractDir, `${safeName}${PROJECT_EXTENSION}`);
  await saveProjectFile(normalizedProjPath, project);

  return { project, projectPath: normalizedProjPath };
}

