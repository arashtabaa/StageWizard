// src/renderer/src/store/useStore.ts — Main application state (Zustand)
import { create } from 'zustand';
import { v4 as uuid } from 'uuid';
import { DEFAULT_SETTINGS, mergeProjectSettings, sanitizeSettings } from '@shared/types';
import type {
  Cue,
  CueType,
  BGMTrack,
  BGMState,
  DisplayInfo,
  ProjectFile,
  ProjectSettings,
  PreflightReport,
  MediaCheckReport,
  ImageFitMode,
  TransitionType,
  VideoEndBehavior,
  CueGroup,
  FollowAction,
} from '@shared/types';

const defaultSettings: ProjectSettings = { ...DEFAULT_SETTINGS };

export interface AutoSequenceRuntime {
  running: boolean;
  paused: boolean;
  currentCueId: string | null;
  remainingSeconds: number;
  intervalSeconds: number;
  queue: string[];
}

export interface AppState {
  // Project
  projectPath: string | null;
  projectName: string;
  projectCreatedAt: string | null;
  modified: boolean;
  groups: CueGroup[];
  cues: Cue[];
  settings: ProjectSettings;

  // Selection & Live
  selectedCueId: string | null;
  selectedCueIds: string[];
  previewCueId: string | null;
  liveCueId: string | null;
  programVisualCueId: string | null;
  stagedCueId: string | null;
  frozen: boolean;
  blackout: boolean;

  // Auto-Sequence Runtime
  autoSequence: AutoSequenceRuntime;

  // Dirty Project Protection Dialog
  unsavedChangesDialogOpen: boolean;
  pendingDirtyAction: 'new' | 'open' | 'exit' | 'update' | null;

  // Output
  outputOpen: boolean;
  displays: DisplayInfo[];
  selectedDisplayId: number | null;

  // BGM
  bgm: BGMState;

  // UI
  sidebarVisible: boolean;
  previewVisible: boolean;
  activeDialog: string | null;
  activeTestPanel: string | null;

  // Preflight
  preflightReport: PreflightReport | null;
  mediaCheckReport: MediaCheckReport | null;

  // Clock
  eventStopwatch: number;
  eventStopwatchRunning: boolean;

  // Cue Actions
  setCues(cues: Cue[]): void;
  addCue(type: CueType, title?: string, mediaPath?: string, groupId?: string): void;
  removeCue(id: string): void;
  duplicateCue(id: string): void;
  updateCue(id: string, updates: Partial<Cue>): void;
  moveCue(id: string, direction: 'up' | 'down'): void;
  reorderCues(fromIndex: number, toIndex: number): void;
  selectCue(id: string | null): void;
  toggleCueSelection(id: string, multi?: boolean): void;
  selectCueRange(targetCueId: string): void;
  selectAllCues(): void;
  clearCueSelection(): void;
  previewCue(id: string | null): void;

  // Group Actions
  addGroup(name: string, color?: string): void;
  updateGroup(id: string, updates: Partial<CueGroup>): void;
  removeGroup(id: string, deleteContainedCues?: boolean): void;
  toggleGroupCollapse(id: string): void;
  assignCuesToGroup(cueIds: string[], groupId: string | null): void;
  createGroupFromSelection(name: string, cueIds: string[], color?: string): void;

  // Batch Operations
  batchRename(
    cueIds: string[],
    options: {
      mode: 'prefix' | 'suffix' | 'replace' | 'number';
      text: string;
      findText?: string;
      startNumber?: number;
    }
  ): void;
  setCuesAutoSequence(cueIds: string[], enabled: boolean, intervalSeconds?: number): void;
  setCuesFollowAction(
    cueIds: string[],
    action: FollowAction,
    targetCueId?: string,
    delayMs?: number
  ): void;

  // Auto Sequence Runtime Engine
  startAutoSequence(cueIds?: string[], intervalSeconds?: number): void;
  pauseAutoSequence(): void;
  resumeAutoSequence(): void;
  stopAutoSequence(): void;
  skipAutoSequence(): void;
  tickAutoSequence(): void;

  // Live Commands
  goLive(cueId?: string): void;
  stageCue(cueId: string | null): void;
  prevCue(): void;
  nextCue(): void;
  toggleFreeze(): void;
  toggleBlackout(): void;

  // Output
  setOutputOpen(open: boolean): void;
  setDisplays(displays: DisplayInfo[]): void;
  setSelectedDisplay(id: number | null): void;

  // BGM
  setBGMTracks(tracks: BGMTrack[]): void;
  addBGMTrack(track: BGMTrack): void;
  removeBGMTrack(id: string): void;
  reorderBGMTracks(startIndex: number, endIndex: number): void;
  clearBGMTracks(): void;
  setBGMState(state: Partial<BGMState>): void;

  // Project Actions
  setProjectPath(path: string | null): void;
  setProjectName(name: string): void;
  setModified(modified: boolean): void;
  setSettings(
    settings: Partial<ProjectSettings>,
    options?: { persistGlobal?: boolean; markModified?: boolean }
  ): void;
  loadProject(project: ProjectFile): void;
  getProjectData(): ProjectFile;
  newProject(): void;
  setUnsavedChangesDialogOpen(open: boolean, action?: 'new' | 'open' | 'exit' | 'update' | null): void;

  // UI Toggles
  toggleSidebar(): void;
  togglePreview(): void;
  setActiveDialog(dialog: string | null): void;
  setActiveTestPanel(panel: string | null): void;

  // Preflight
  setPreflightReport(report: PreflightReport | null): void;
  setMediaCheckReport(report: MediaCheckReport | null): void;

  // Stopwatch
  setEventStopwatch(time: number): void;
  toggleStopwatch(): void;
  resetStopwatch(): void;
}

function getNextCueId(cues: Cue[], currentId: string | null): string | null {
  if (!currentId) return cues.length > 0 ? cues[0].id : null;
  const idx = cues.findIndex((c) => c.id === currentId);
  if (idx < 0 || idx >= cues.length - 1) return null;
  return cues[idx + 1].id;
}

function getPrevCueId(cues: Cue[], currentId: string | null): string | null {
  if (!currentId) return null;
  const idx = cues.findIndex((c) => c.id === currentId);
  if (idx <= 0) return null;
  return cues[idx - 1].id;
}

const renumber = (cues: Cue[]): Cue[] => cues.map((c, i) => (c.number === i + 1 ? c : { ...c, number: i + 1 }));
const validId = (cues: Cue[], id: string | null): string | null =>
  id && cues.some((c) => c.id === id) ? id : null;
const emptyAutoSequence = (): AutoSequenceRuntime => ({
  running: false, paused: false, currentCueId: null, remainingSeconds: 0, intervalSeconds: 15, queue: [],
});

export const useStore = create<AppState>((set, get) => ({
  // Initial state
  projectPath: null,
  projectName: 'Untitled',
  projectCreatedAt: null,
  modified: false,
  groups: [],
  cues: [],
  settings: { ...defaultSettings },
  selectedCueId: null,
  selectedCueIds: [],
  previewCueId: null,
  liveCueId: null,
  programVisualCueId: null,
  stagedCueId: null,
  frozen: false,
  blackout: false,

  autoSequence: {
    running: false,
    paused: false,
    currentCueId: null,
    remainingSeconds: 0,
    intervalSeconds: 15,
    queue: [],
  },

  unsavedChangesDialogOpen: false,
  pendingDirtyAction: null,

  outputOpen: false,
  displays: [],
  selectedDisplayId: null,
  bgm: {
    tracks: [],
    currentIndex: -1,
    playing: false,
    volume: 0.5,
    muted: false,
    loopTrack: false,
    loopPlaylist: false,
    shuffle: false,
    elapsed: 0,
    remaining: 0,
  },
  sidebarVisible: true,
  previewVisible: true,
  activeDialog: null,
  activeTestPanel: null,
  preflightReport: null,
  mediaCheckReport: null,
  eventStopwatch: 0,
  eventStopwatchRunning: false,

  // Cue actions
  setCues: (input) => {
    const cues = renumber(input);
    const st = get();
    const autoQueue = st.autoSequence.queue.filter((id) => validId(cues, id));
    const autoCurrent = validId(cues, st.autoSequence.currentCueId);
    set({
      cues,
      selectedCueId: validId(cues, st.selectedCueId),
      selectedCueIds: st.selectedCueIds.filter((id) => validId(cues, id)),
      previewCueId: validId(cues, st.previewCueId),
      liveCueId: validId(cues, st.liveCueId),
      programVisualCueId: validId(cues, st.programVisualCueId),
      stagedCueId: validId(cues, st.stagedCueId),
      autoSequence: autoCurrent ? { ...st.autoSequence, currentCueId: autoCurrent, queue: autoQueue } : emptyAutoSequence(),
      modified: true,
    });
  },

  addCue: (type, title, mediaPath, groupId) => {
    const { cues, settings } = get();
    const num = cues.length + 1;
    const newCue: Cue = {
      id: uuid(),
      number: num,
      title: title || `Cue ${num}`,
      type,
      mediaPath: mediaPath || '',
      notes: '',
      status: mediaPath
        ? 'not-tested'
        : type === 'black' || type === 'blank' || type === 'text'
        ? 'ready'
        : 'not-tested',
      duration: 0,
      transition: settings.defaultTransition,
      transitionDuration: settings.defaultTransitionDuration,
      loop: false,
      autoAdvance: false,
      imageFit: settings.defaultImageFit,
      videoEndBehavior: settings.defaultVideoEndBehavior,
      volume: type === 'video' ? settings.defaultVideoVolume : 1,
      groupId: groupId || undefined,
      textConfig:
        type === 'text'
          ? {
              title: title || '',
              subtitle: '',
              body: '',
              alignment: 'center',
              fontSize: 48,
              textColor: '#ffffff',
              backgroundColor: '#000000',
            }
          : undefined,
    };
    set({ cues: [...cues, newCue], modified: true });
  },

  removeCue: (id) => {
    const st = get();
    if (!st.cues.some((c) => c.id === id)) return;
    const cues = renumber(st.cues.filter((c) => c.id !== id).map((c) => ({
      ...c,
      followAction: c.followAction?.targetCueId === id ? { ...c.followAction, targetCueId: undefined } : c.followAction,
      audioVisualTargetId: c.audioVisualTargetId === id ? undefined : c.audioVisualTargetId,
    })));
    const autoCurrent = validId(cues, st.autoSequence.currentCueId);
    set({
      cues,
      selectedCueId: validId(cues, st.selectedCueId),
      selectedCueIds: st.selectedCueIds.filter((cid) => cid !== id),
      previewCueId: validId(cues, st.previewCueId),
      liveCueId: validId(cues, st.liveCueId),
      programVisualCueId: validId(cues, st.programVisualCueId),
      stagedCueId: validId(cues, st.stagedCueId),
      autoSequence: autoCurrent
        ? { ...st.autoSequence, queue: st.autoSequence.queue.filter((qid) => qid !== id) }
        : emptyAutoSequence(),
      modified: true,
    });
  },

  duplicateCue: (id) => {
    const { cues } = get();
    const idx = cues.findIndex((c) => c.id === id);
    if (idx < 0) return;
    const original = cues[idx];
    const dup: Cue = {
      ...original,
      id: uuid(),
      number: idx + 2,
      title: `${original.title} (copy)`,
      textConfig: original.textConfig ? { ...original.textConfig } : undefined,
      autoSequence: original.autoSequence ? { ...original.autoSequence } : undefined,
      followAction: original.followAction ? { ...original.followAction } : undefined,
    };
    const newCues = [...cues];
    newCues.splice(idx + 1, 0, dup);
    set({ cues: renumber(newCues), modified: true });
  },

  updateCue: (id, updates) => {
    const { cues } = get();
    if (!cues.some((c) => c.id === id)) return;
    const { id: _ignoredId, ...safeUpdates } = updates;
    set({
      cues: cues.map((c) => (c.id === id ? { ...c, ...safeUpdates } : c)),
      modified: true,
    });
  },

  moveCue: (id, direction) => {
    const { cues } = get();
    const idx = cues.findIndex((c) => c.id === id);
    if (idx < 0) return;
    const newIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (newIdx < 0 || newIdx >= cues.length) return;
    const newCues = [...cues];
    [newCues[idx], newCues[newIdx]] = [newCues[newIdx], newCues[idx]];
    set({ cues: renumber(newCues), modified: true });
  },

  reorderCues: (fromIndex, toIndex) => {
    const { cues } = get();
    if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) return;
    if (fromIndex < 0 || fromIndex >= cues.length || toIndex < 0 || toIndex >= cues.length) return;
    if (fromIndex === toIndex) return;
    const newCues = [...cues];
    const [moved] = newCues.splice(fromIndex, 1);
    newCues.splice(toIndex, 0, moved);
    set({ cues: renumber(newCues), modified: true });
  },

  selectCue: (id) => {
    const valid = id === null ? null : validId(get().cues, id);
    if (id !== null && !valid) return;
    set({ selectedCueId: valid, previewCueId: valid });
  },

  toggleCueSelection: (id, multi) => {
    const { cues, selectedCueIds } = get();
    if (!validId(cues, id)) return;
    if (!multi) {
      set({ selectedCueIds: [id], selectedCueId: id, previewCueId: id });
      return;
    }
    const alreadySelected = selectedCueIds.includes(id);
    const updated = alreadySelected
      ? selectedCueIds.filter((cid) => cid !== id)
      : [...selectedCueIds, id];
    set({ selectedCueIds: updated, selectedCueId: id, previewCueId: id });
  },

  selectCueRange: (targetCueId: string) => {
    const { cues, selectedCueId, selectedCueIds } = get();
    const anchorId = selectedCueId || (selectedCueIds.length > 0 ? selectedCueIds[0] : null);
    if (!anchorId) {
      set({
        selectedCueIds: [targetCueId],
        selectedCueId: targetCueId,
        previewCueId: targetCueId,
      });
      return;
    }

    const anchorIndex = cues.findIndex((c) => c.id === anchorId);
    const targetIndex = cues.findIndex((c) => c.id === targetCueId);

    if (anchorIndex === -1 || targetIndex === -1) {
      set({
        selectedCueIds: [targetCueId],
        selectedCueId: targetCueId,
        previewCueId: targetCueId,
      });
      return;
    }

    const start = Math.min(anchorIndex, targetIndex);
    const end = Math.max(anchorIndex, targetIndex);
    const rangeIds = cues.slice(start, end + 1).map((c) => c.id);

    set({
      selectedCueIds: rangeIds,
      selectedCueId: anchorId,
      previewCueId: targetCueId,
    });
  },

  selectAllCues: () => {
    const { cues } = get();
    set({ selectedCueIds: cues.map((c) => c.id) });
  },

  clearCueSelection: () => {
    set({
      selectedCueIds: [],
    });
  },

  previewCue: (id) => set({ previewCueId: id === null ? null : validId(get().cues, id) }),

  // Group actions
  addGroup: (name, color) => {
    const { groups } = get();
    const newGroup: CueGroup = {
      id: uuid(),
      name,
      color: color || '#3b82f6',
      collapsed: false,
    };
    set({ groups: [...groups, newGroup], modified: true });
  },

  updateGroup: (id, updates) => {
    const { groups } = get();
    if (!groups.some((g) => g.id === id)) return;
    const { id: _ignoredId, ...safeUpdates } = updates;
    set({
      groups: groups.map((g) => (g.id === id ? { ...g, ...safeUpdates } : g)),
      modified: true,
    });
  },

  removeGroup: (id, deleteContainedCues = false) => {
    const st = get();
    if (!st.groups.some((g) => g.id === id)) return;
    if (deleteContainedCues) {
      const cues = renumber(st.cues.filter((c) => c.groupId !== id));
      const autoCurrent = validId(cues, st.autoSequence.currentCueId);
      set({
        groups: st.groups.filter((g) => g.id !== id),
        cues,
        liveCueId: validId(cues, st.liveCueId),
        programVisualCueId: validId(cues, st.programVisualCueId),
        stagedCueId: validId(cues, st.stagedCueId),
        previewCueId: validId(cues, st.previewCueId),
        selectedCueId: validId(cues, st.selectedCueId),
        selectedCueIds: st.selectedCueIds.filter((cid) => validId(cues, cid)),
        autoSequence: autoCurrent
          ? { ...st.autoSequence, queue: st.autoSequence.queue.filter((qid) => validId(cues, qid)) }
          : emptyAutoSequence(),
        modified: true,
      });
    } else {
      const updatedCues = st.cues.map((c) => (c.groupId === id ? { ...c, groupId: undefined } : c));
      set({ groups: st.groups.filter((g) => g.id !== id), cues: updatedCues, modified: true });
    }
  },

  toggleGroupCollapse: (id) => {
    const { groups } = get();
    set({
      groups: groups.map((g) => (g.id === id ? { ...g, collapsed: !g.collapsed } : g)),
      modified: groups.some((g) => g.id === id) ? true : get().modified,
    });
  },

  assignCuesToGroup: (cueIds, groupId) => {
    const { cues, groups } = get();
    if (groupId !== null && !groups.some((g) => g.id === groupId)) return;
    set({
      cues: cues.map((c) =>
        cueIds.includes(c.id) ? { ...c, groupId: groupId || undefined } : c
      ),
      modified: true,
    });
  },

  createGroupFromSelection: (name, cueIds, color) => {
    const { groups, cues } = get();
    const newGroup: CueGroup = {
      id: uuid(),
      name,
      color: color || '#3b82f6',
      collapsed: false,
    };
    const updatedCues = cues.map((c) =>
      cueIds.includes(c.id) ? { ...c, groupId: newGroup.id } : c
    );
    set({
      groups: [...groups, newGroup],
      cues: updatedCues,
      modified: true,
    });
  },

  // Batch actions
  batchRename: (cueIds, options) => {
    const { cues } = get();
    let num = options.startNumber ?? 1;
    const updated = cues.map((c) => {
      if (!cueIds.includes(c.id)) return c;
      let newTitle = c.title;
      switch (options.mode) {
        case 'prefix':
          newTitle = `${options.text}${c.title}`;
          break;
        case 'suffix':
          newTitle = `${c.title}${options.text}`;
          break;
        case 'number':
          newTitle = `${options.text || 'Cue'} ${num++}`;
          break;
        case 'replace':
          if (options.findText) {
            newTitle = c.title.split(options.findText).join(options.text);
          }
          break;
      }
      return { ...c, title: newTitle };
    });
    set({ cues: updated, modified: true });
  },

  setCuesAutoSequence: (cueIds, enabled, intervalSeconds = 15) => {
    const { cues } = get();
    const updated = cues.map((c) => {
      if (!cueIds.includes(c.id)) return c;
      return {
        ...c,
        autoSequence: enabled
          ? {
              enabled: true,
              intervalSeconds,
            }
          : undefined,
      };
    });
    set({ cues: updated, modified: true });
  },

  setCuesFollowAction: (cueIds, action, targetCueId, delayMs = 0) => {
    const { cues } = get();
    const updated = cues.map((c) => {
      if (!cueIds.includes(c.id)) return c;
      return {
        ...c,
        followAction:
          action === 'none'
            ? undefined
            : {
                action,
                targetCueId,
                delayMs,
              },
      };
    });
    set({ cues: updated, modified: true });
  },

  // Auto-Sequence runtime engine
  startAutoSequence: (cueIds, intervalSeconds = 15) => {
    const { cues, selectedCueId } = get();
    let sequenceList = (
      cueIds && cueIds.length > 0
        ? cueIds
        : cues.filter((c) => c.autoSequence?.enabled).map((c) => c.id)
    ).filter((id, i, arr) => validId(cues, id) && arr.indexOf(id) === i);

    if (sequenceList.length === 0) {
      sequenceList = cues.map((c) => c.id);
    }
    if (sequenceList.length === 0) return;

    const firstCueId = sequenceList[0];
    const firstCue = cues.find((c) => c.id === firstCueId);
    const cueInterval = firstCue?.autoSequence?.intervalSeconds || intervalSeconds;

    set({
      autoSequence: {
        running: true,
        paused: false,
        currentCueId: firstCueId,
        remainingSeconds: cueInterval,
        intervalSeconds: cueInterval,
        queue: sequenceList.slice(1),
      },
      liveCueId: firstCueId,
      programVisualCueId:
        firstCue && firstCue.type !== 'audio' && firstCue.type !== 'bgm'
          ? firstCueId
          : get().programVisualCueId,
      stagedCueId: null,
      selectedCueId: firstCueId,
      previewCueId: firstCueId,
    });
  },

  pauseAutoSequence: () => {
    const { autoSequence } = get();
    set({ autoSequence: { ...autoSequence, paused: true } });
  },

  resumeAutoSequence: () => {
    const { autoSequence } = get();
    set({ autoSequence: { ...autoSequence, paused: false } });
  },

  stopAutoSequence: () => {
    set({
      autoSequence: {
        running: false,
        paused: false,
        currentCueId: null,
        remainingSeconds: 0,
        intervalSeconds: 15,
        queue: [],
      },
    });
  },

  skipAutoSequence: () => {
    const { autoSequence, cues } = get();
    const queue = autoSequence.queue.filter((id) => validId(cues, id));
    if (!autoSequence.running || queue.length === 0) {
      get().stopAutoSequence();
      return;
    }
    const nextId = queue[0];
    const nextCue = cues.find((c) => c.id === nextId);
    const interval = nextCue?.autoSequence?.intervalSeconds || autoSequence.intervalSeconds;
    set({
      autoSequence: {
        ...autoSequence,
        currentCueId: nextId,
        remainingSeconds: interval,
        intervalSeconds: interval,
        queue: queue.slice(1),
      },
      liveCueId: nextId,
      programVisualCueId:
        nextCue && nextCue.type !== 'audio' && nextCue.type !== 'bgm'
          ? nextId
          : get().programVisualCueId,
      stagedCueId: null,
      selectedCueId: nextId,
      previewCueId: nextId,
    });
  },

  tickAutoSequence: () => {
    const { autoSequence, blackout } = get();
    // Blackout holds the show: the countdown waits instead of advancing
    // cues the audience cannot see.
    if (!autoSequence.running || autoSequence.paused || blackout) return;

    if (autoSequence.remainingSeconds > 1) {
      set({
        autoSequence: {
          ...autoSequence,
          remainingSeconds: autoSequence.remainingSeconds - 1,
        },
      });
    } else {
      get().skipAutoSequence();
    }
  },

  // CRITICAL GO LIVE & AUDIO/VISUAL DUAL PROGRAM BUS
  goLive: (cueId) => {
    const { stagedCueId, previewCueId, selectedCueId, cues, bgm, programVisualCueId } = get();
    const targetId = cueId || stagedCueId || previewCueId || selectedCueId;
    if (!targetId) return;

    const targetCue = cues.find((c) => c.id === targetId);
    if (!targetCue) return;

    // AUDIO CUE BEHAVIOR: Routes audio to Program Audio bus while preserving current Visual Program
    if (targetCue.type === 'audio' || targetCue.type === 'bgm') {
      if (!targetCue.mediaPath) return;
      // 1. Ensure track is in BGM playlist or find existing
      let trackIndex = bgm.tracks.findIndex((t) => t.path === targetCue.mediaPath);
      let nextTracks = [...bgm.tracks];
      if (trackIndex === -1 && targetCue.mediaPath) {
        const newTrack: BGMTrack = {
          id: `cue-audio-${targetCue.id}`,
          title: targetCue.title,
          path: targetCue.mediaPath,
          duration: targetCue.duration || 0,
        };
        nextTracks.push(newTrack);
        trackIndex = nextTracks.length - 1;
      }

      // 2. Determine visual behavior when audio starts
      const visualBehavior = targetCue.audioVisualBehavior || 'keep';
      let nextVisualCueId = programVisualCueId;
      if (visualBehavior === 'black') {
        nextVisualCueId = null;
      } else if (visualBehavior === 'specific' && targetCue.audioVisualTargetId) {
        nextVisualCueId = targetCue.audioVisualTargetId;
      } else if (visualBehavior === 'return-default') {
        nextVisualCueId = null; // Output handler will display default return image
      }

      set({
        liveCueId: targetId,
        programVisualCueId: nextVisualCueId,
        stagedCueId: null,
        selectedCueId: targetId,
        previewCueId: targetId,
        modified: nextTracks.length !== bgm.tracks.length ? true : get().modified,
        selectedCueIds: [], // Clear bulk selection after Live operation
        bgm: {
          ...bgm,
          tracks: nextTracks,
          currentIndex: trackIndex >= 0 ? trackIndex : bgm.currentIndex,
          playing: true,
          elapsed: 0,
        },
        frozen: false,
        blackout: false,
      });
      return;
    }

    // VISUAL CUE BEHAVIOR: Updates visual bus without stopping or interrupting BGM!
    set({
      liveCueId: targetId,
      programVisualCueId: targetId,
      stagedCueId: null,
      selectedCueId: targetId,
      previewCueId: targetId,
      selectedCueIds: [], // Clear bulk selection after Live operation
      frozen: false,
      blackout: false,
    });
  },

  stageCue: (cueId) => {
    set({ stagedCueId: cueId === null ? null : validId(get().cues, cueId) });
  },

  prevCue: () => {
    const { cues, stagedCueId, previewCueId, selectedCueId, programVisualCueId, liveCueId } = get();
    const refId = validId(cues, stagedCueId) || validId(cues, previewCueId) || validId(cues, selectedCueId) || validId(cues, programVisualCueId) || validId(cues, liveCueId);
    const prevId = getPrevCueId(cues, refId);
    if (prevId) {
      set({ stagedCueId: prevId, selectedCueId: prevId, previewCueId: prevId });
    }
  },

  nextCue: () => {
    const { cues, stagedCueId, previewCueId, selectedCueId, programVisualCueId, liveCueId } = get();
    const refId = validId(cues, stagedCueId) || validId(cues, previewCueId) || validId(cues, selectedCueId) || validId(cues, programVisualCueId) || validId(cues, liveCueId);
    const nextId = getNextCueId(cues, refId);
    if (nextId) {
      set({ stagedCueId: nextId, selectedCueId: nextId, previewCueId: nextId });
    }
  },

  toggleFreeze: () => set((s) => ({ frozen: !s.frozen })),
  toggleBlackout: () => set((s) => ({ blackout: !s.blackout })),

  // Output
  setOutputOpen: (open) => set({ outputOpen: open }),
  setDisplays: (displays) => set({ displays }),
  setSelectedDisplay: (id) => {
    set((s) => ({ selectedDisplayId: id, settings: { ...s.settings, outputDisplayId: id } }));
    try {
      if (typeof window !== 'undefined') window.api?.setSettings({ outputDisplayId: id });
    } catch {
      // Non-Electron context (tests).
    }
  },

  // BGM
  setBGMTracks: (tracks) =>
    set((s) => {
      const currentId = s.bgm.tracks[s.bgm.currentIndex]?.id;
      const idx = currentId ? tracks.findIndex((t) => t.id === currentId) : -1;
      return {
        bgm: {
          ...s.bgm,
          tracks,
          currentIndex: idx,
          playing: idx >= 0 ? s.bgm.playing : false,
          elapsed: idx >= 0 ? s.bgm.elapsed : 0,
        },
        modified: true,
      };
    }),
  addBGMTrack: (track) =>
    set((s) => ({
      bgm: { ...s.bgm, tracks: [...s.bgm.tracks, track] },
      modified: true,
    })),
  removeBGMTrack: (id) =>
    set((s) => {
      const removedIndex = s.bgm.tracks.findIndex((t) => t.id === id);
      if (removedIndex < 0) return s;
      const tracks = s.bgm.tracks.filter((t) => t.id !== id);
      let { currentIndex, playing, elapsed } = s.bgm;
      if (removedIndex === currentIndex) {
        playing = false;
        elapsed = 0;
        currentIndex = tracks.length === 0 ? -1 : Math.min(currentIndex, tracks.length - 1);
      } else if (removedIndex < currentIndex) {
        currentIndex -= 1;
      }
      return { bgm: { ...s.bgm, tracks, currentIndex, playing, elapsed }, modified: true };
    }),
  reorderBGMTracks: (startIndex, endIndex) =>
    set((s) => {
      const len = s.bgm.tracks.length;
      if (!Number.isInteger(startIndex) || !Number.isInteger(endIndex)) return s;
      if (startIndex < 0 || startIndex >= len || endIndex < 0 || endIndex >= len || startIndex === endIndex) return s;
      const currentId = s.bgm.tracks[s.bgm.currentIndex]?.id;
      const result = Array.from(s.bgm.tracks);
      const [removed] = result.splice(startIndex, 1);
      result.splice(endIndex, 0, removed);
      return {
        bgm: {
          ...s.bgm,
          tracks: result,
          currentIndex: currentId ? result.findIndex((t) => t.id === currentId) : s.bgm.currentIndex,
        },
        modified: true,
      };
    }),
  clearBGMTracks: () =>
    set((s) => ({
      bgm: { ...s.bgm, tracks: [], currentIndex: -1, playing: false, elapsed: 0, remaining: 0 },
      modified: true,
    })),
  setBGMState: (state) => set((s) => ({ bgm: { ...s.bgm, ...state } })),

  // Project
  setProjectPath: (path) => set({ projectPath: path }),
  setProjectName: (name) => set((s) => ({ projectName: name, modified: s.projectName !== name ? true : s.modified })),
  setModified: (modified) => set({ modified }),
  setSettings: (newSettings, options) => {
    const clean = sanitizeSettings(newSettings);
    set((s) => ({
      settings: { ...s.settings, ...clean },
      modified: options?.markModified === false ? s.modified : true,
    }));
    // Every settings change is persisted globally (userData) so it survives
    // relaunch; it is also embedded in the project file on save. Startup /
    // project-load application passes persistGlobal: false so a project file
    // can never overwrite the operator's global preferences.
    if (options?.persistGlobal !== false && Object.keys(clean).length > 0) {
      try {
        if (typeof window !== 'undefined') window.api?.setSettings(clean);
      } catch {
        // Non-Electron context (tests): global persistence is unavailable.
      }
    }
  },

  loadProject: (project) => {
    // Current store settings hold the operator's global preferences (loaded
    // at startup); project show settings apply on top, global keys win.
    const settings = mergeProjectSettings(get().settings, project.settings);
    const cues = renumber(Array.isArray(project.cues) ? project.cues.map((c) => ({ ...c })) : []);
    set({
      groups: Array.isArray(project.groups) ? project.groups.map((g) => ({ ...g })) : [],
      cues,
      bgm: {
        tracks: Array.isArray(project.bgmTracks) ? project.bgmTracks.map((t) => ({ ...t })) : [],
        currentIndex: -1,
        playing: false,
        volume: settings.defaultBGMVolume ?? 0.5,
        muted: false,
        loopTrack: false,
        loopPlaylist: false,
        shuffle: false,
        elapsed: 0,
        remaining: 0,
      },
      settings,
      selectedDisplayId: settings.outputDisplayId ?? null,
      projectName: project.name,
      projectCreatedAt: project.createdAt || null,
      modified: false,
      liveCueId: null,
      programVisualCueId: null,
      stagedCueId: null,
      autoSequence: emptyAutoSequence(),
      selectedCueId: cues.length > 0 ? cues[0].id : null,
      selectedCueIds: [],
      previewCueId: cues.length > 0 ? cues[0].id : null,
      frozen: false,
      blackout: false,
      preflightReport: null,
      mediaCheckReport: null,
    });
  },

  getProjectData: () => {
    const { cues, groups, bgm, settings, projectName, projectCreatedAt } = get();
    return {
      version: '1.0.0',
      name: projectName,
      groups: groups.map((g) => ({ ...g })),
      cues: cues.map((c) => ({
        ...c,
        textConfig: c.textConfig ? { ...c.textConfig } : undefined,
        autoSequence: c.autoSequence ? { ...c.autoSequence } : undefined,
        followAction: c.followAction ? { ...c.followAction } : undefined,
      })),
      bgmTracks: bgm.tracks.map((t) => ({ ...t })),
      settings: { ...settings },
      createdAt: projectCreatedAt || new Date().toISOString(),
      modifiedAt: new Date().toISOString(),
    };
  },

  newProject: () =>
    set({
      projectPath: null,
      projectName: 'Untitled',
      projectCreatedAt: null,
      modified: false,
      groups: [],
      cues: [],
      selectedCueId: null,
      selectedCueIds: [],
      previewCueId: null,
      liveCueId: null,
      programVisualCueId: null,
      stagedCueId: null,
      autoSequence: emptyAutoSequence(),
      frozen: false,
      blackout: false,
      bgm: {
        tracks: [],
        currentIndex: -1,
        playing: false,
        volume: get().settings.defaultBGMVolume ?? 0.5,
        muted: false,
        loopTrack: false,
        loopPlaylist: false,
        shuffle: false,
        elapsed: 0,
        remaining: 0,
      },
      preflightReport: null,
      mediaCheckReport: null,
    }),

  setUnsavedChangesDialogOpen: (open, action = null) =>
    set({
      unsavedChangesDialogOpen: open,
      pendingDirtyAction: action,
    }),

  // UI
  toggleSidebar: () => set((s) => ({ sidebarVisible: !s.sidebarVisible })),
  togglePreview: () => set((s) => ({ previewVisible: !s.previewVisible })),
  setActiveDialog: (dialog) => set({ activeDialog: dialog }),
  setActiveTestPanel: (panel) => set({ activeTestPanel: panel }),

  // Preflight
  setPreflightReport: (report) => set({ preflightReport: report }),
  setMediaCheckReport: (report) => set({ mediaCheckReport: report }),

  // Stopwatch
  setEventStopwatch: (time) => set({ eventStopwatch: time }),
  toggleStopwatch: () => set((s) => ({ eventStopwatchRunning: !s.eventStopwatchRunning })),
  resetStopwatch: () => set({ eventStopwatch: 0, eventStopwatchRunning: false }),
}));
