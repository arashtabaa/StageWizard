import { describe, it, expect, beforeEach } from 'vitest';
import { useStore } from './useStore';

describe('Stage Wizard Store (Stage Core)', () => {
  beforeEach(() => {
    useStore.getState().newProject();
  });

  describe('GO LIVE Safety & Navigation', () => {
    it('commits selected cue to Live without advancing', () => {
      const store = useStore.getState();
      store.addCue('image', 'Slide 1', 'C:/slide1.png');
      store.addCue('image', 'Slide 2', 'C:/slide2.png');
      store.addCue('image', 'Slide 3', 'C:/slide3.png');

      const cues = useStore.getState().cues;
      expect(cues.length).toBe(3);

      // Select first cue
      useStore.getState().selectCue(cues[0].id);
      expect(useStore.getState().selectedCueId).toBe(cues[0].id);

      // Trigger Go Live
      useStore.getState().goLive();

      // LIVE should be cues[0]
      expect(useStore.getState().liveCueId).toBe(cues[0].id);
      // SELECTED must NOT have changed/advanced
      expect(useStore.getState().selectedCueId).toBe(cues[0].id);

      // Repeated Go Live MUST NOT advance
      useStore.getState().goLive();
      expect(useStore.getState().liveCueId).toBe(cues[0].id);
      expect(useStore.getState().selectedCueId).toBe(cues[0].id);
    });

    it('navigates cues independently with prevCue and nextCue', () => {
      const store = useStore.getState();
      store.addCue('image', 'Slide 1');
      store.addCue('image', 'Slide 2');
      store.addCue('image', 'Slide 3');

      const cues = useStore.getState().cues;
      useStore.getState().selectCue(cues[0].id);

      useStore.getState().nextCue();
      expect(useStore.getState().selectedCueId).toBe(cues[1].id);

      useStore.getState().nextCue();
      expect(useStore.getState().selectedCueId).toBe(cues[2].id);

      // Boundary: nextCue at the end does not overflow
      useStore.getState().nextCue();
      expect(useStore.getState().selectedCueId).toBe(cues[2].id);

      useStore.getState().prevCue();
      expect(useStore.getState().selectedCueId).toBe(cues[1].id);
    });

    it('decouples preview/focus click from multi-selection allowing 0 selected cues', () => {
      const store = useStore.getState();
      store.addCue('image', 'Cue 1');
      store.addCue('image', 'Cue 2');
      const cues = useStore.getState().cues;

      // Normal selectCue sets preview & selectedCueId, but leaves selectedCueIds empty
      useStore.getState().selectCue(cues[0].id);
      expect(useStore.getState().selectedCueId).toBe(cues[0].id);
      expect(useStore.getState().previewCueId).toBe(cues[0].id);
      expect(useStore.getState().selectedCueIds.length).toBe(0);

      // Explicit multi-select adds to selectedCueIds
      useStore.getState().toggleCueSelection(cues[0].id, true);
      expect(useStore.getState().selectedCueIds).toEqual([cues[0].id]);

      // Clear selection clears selectedCueIds while preserving preview
      useStore.getState().clearCueSelection();
      expect(useStore.getState().selectedCueIds.length).toBe(0);
      expect(useStore.getState().previewCueId).toBe(cues[0].id);
    });
  });

  describe('Collapsible Cue Groups', () => {
    it('creates, collapses, and assigns cues to groups', () => {
      const store = useStore.getState();
      store.addCue('image', 'Act 1 Scene 1');
      store.addCue('image', 'Act 1 Scene 2');
      const cueIds = useStore.getState().cues.map((c) => c.id);

      useStore.getState().addGroup('Act 1', '#10b981');
      const groups = useStore.getState().groups;
      expect(groups.length).toBe(1);
      expect(groups[0].name).toBe('Act 1');
      expect(groups[0].collapsed).toBe(false);

      // Assign cues to group
      useStore.getState().assignCuesToGroup(cueIds, groups[0].id);
      const updatedCues = useStore.getState().cues;
      expect(updatedCues[0].groupId).toBe(groups[0].id);
      expect(updatedCues[1].groupId).toBe(groups[0].id);

      // Toggle collapse
      useStore.getState().toggleGroupCollapse(groups[0].id);
      expect(useStore.getState().groups[0].collapsed).toBe(true);

      // Remove group ungroups assigned cues safely
      useStore.getState().removeGroup(groups[0].id, false);
      expect(useStore.getState().groups.length).toBe(0);
      expect(useStore.getState().cues[0].groupId).toBeUndefined();
    });

    it('creates new group directly from selected cues preserving relative order', () => {
      const store = useStore.getState();
      store.addCue('image', 'Scene A');
      store.addCue('image', 'Scene B');
      store.addCue('image', 'Scene C');
      const cueIds = useStore.getState().cues.map((c) => c.id);

      // Create group from cues A and C
      useStore.getState().createGroupFromSelection('Scenes AC', [cueIds[0], cueIds[2]], '#10b981');
      const groups = useStore.getState().groups;
      expect(groups.length).toBe(1);
      expect(groups[0].name).toBe('Scenes AC');

      const cues = useStore.getState().cues;
      expect(cues[0].groupId).toBe(groups[0].id);
      expect(cues[1].groupId).toBeUndefined();
      expect(cues[2].groupId).toBe(groups[0].id);
    });

    it('supports deleting group and contained cues atomically', () => {
      const store = useStore.getState();
      store.addCue('image', 'Preserved 1');
      store.addCue('image', 'Grouped 1');
      store.addCue('image', 'Grouped 2');
      store.addCue('image', 'Preserved 2');
      const allCues = useStore.getState().cues;

      useStore.getState().addGroup('Temporary Act');
      const groupId = useStore.getState().groups[0].id;
      useStore.getState().assignCuesToGroup([allCues[1].id, allCues[2].id], groupId);

      // Delete group and contained cues
      useStore.getState().removeGroup(groupId, true);
      expect(useStore.getState().groups.length).toBe(0);

      const remaining = useStore.getState().cues;
      expect(remaining.length).toBe(2);
      expect(remaining[0].title).toBe('Preserved 1');
      expect(remaining[1].title).toBe('Preserved 2');
    });

    it('supports shift-click range selection', () => {
      const store = useStore.getState();
      store.addCue('image', 'Cue 1');
      store.addCue('image', 'Cue 2');
      store.addCue('image', 'Cue 3');
      store.addCue('image', 'Cue 4');
      const ids = useStore.getState().cues.map((c) => c.id);

      // Select Cue 1 as anchor
      useStore.getState().toggleCueSelection(ids[0], false);
      expect(useStore.getState().selectedCueIds).toEqual([ids[0]]);

      // Shift-click Cue 3 -> range [ids[0], ids[1], ids[2]]
      useStore.getState().selectCueRange(ids[2]);
      expect(useStore.getState().selectedCueIds).toContain(ids[0]);
      expect(useStore.getState().selectedCueIds).toContain(ids[1]);
      expect(useStore.getState().selectedCueIds).toContain(ids[2]);
      expect(useStore.getState().selectedCueIds).not.toContain(ids[3]);
    });
  });

  describe('Batch Operations', () => {
    it('performs batch sequential numbering rename', () => {
      const store = useStore.getState();
      store.addCue('image', 'Old A');
      store.addCue('image', 'Old B');
      store.addCue('image', 'Old C');

      const cueIds = useStore.getState().cues.map((c) => c.id);
      useStore.getState().batchRename(cueIds, {
        mode: 'number',
        text: 'Keynote',
        startNumber: 1,
      });

      const renamed = useStore.getState().cues;
      expect(renamed[0].title).toBe('Keynote 1');
      expect(renamed[1].title).toBe('Keynote 2');
      expect(renamed[2].title).toBe('Keynote 3');
    });

    it('performs batch prefix and suffix rename', () => {
      const store = useStore.getState();
      store.addCue('image', 'Opening');
      const id = useStore.getState().cues[0].id;

      useStore.getState().batchRename([id], {
        mode: 'prefix',
        text: '[Final] ',
      });
      expect(useStore.getState().cues[0].title).toBe('[Final] Opening');

      useStore.getState().batchRename([id], {
        mode: 'suffix',
        text: ' v2',
      });
      expect(useStore.getState().cues[0].title).toBe('[Final] Opening v2');
    });
  });

  describe('Auto-Sequence Runtime Engine', () => {
    it('manages play, tick, and skip cycle', () => {
      const store = useStore.getState();
      store.addCue('image', 'Cue 1');
      store.addCue('image', 'Cue 2');
      const cueIds = useStore.getState().cues.map((c) => c.id);

      useStore.getState().startAutoSequence(cueIds, 10);
      let asState = useStore.getState().autoSequence;
      expect(asState.running).toBe(true);
      expect(asState.currentCueId).toBe(cueIds[0]);
      expect(asState.remainingSeconds).toBe(10);
      expect(useStore.getState().liveCueId).toBe(cueIds[0]);

      // Tick 1 second
      useStore.getState().tickAutoSequence();
      asState = useStore.getState().autoSequence;
      expect(asState.remainingSeconds).toBe(9);

      // Skip to next
      useStore.getState().skipAutoSequence();
      asState = useStore.getState().autoSequence;
      expect(asState.currentCueId).toBe(cueIds[1]);
      expect(useStore.getState().liveCueId).toBe(cueIds[1]);

      // Stop
      useStore.getState().stopAutoSequence();
      expect(useStore.getState().autoSequence.running).toBe(false);
    });
  });

  describe('Dirty Protection State', () => {
    it('marks modified and sets unsaved changes dialog state', () => {
      const store = useStore.getState();
      expect(store.modified).toBe(false);

      store.addCue('image', 'New Slide');
      expect(useStore.getState().modified).toBe(true);

      useStore.getState().setUnsavedChangesDialogOpen(true, 'new');
      expect(useStore.getState().unsavedChangesDialogOpen).toBe(true);
      expect(useStore.getState().pendingDirtyAction).toBe('new');

      useStore.getState().setUnsavedChangesDialogOpen(false, null);
      expect(useStore.getState().unsavedChangesDialogOpen).toBe(false);
      expect(useStore.getState().pendingDirtyAction).toBeNull();
    });
  });

  describe('Bug fixes: dangling references and BGM index', () => {
    it('deleting the staged/live cue clears references and GO still works', () => {
      const st = useStore.getState();
      st.addCue('image', 'A', 'C:/a.png');
      st.addCue('image', 'B', 'C:/b.png');
      const [a, b] = useStore.getState().cues;
      useStore.getState().goLive(a.id);
      useStore.getState().stageCue(b.id);
      useStore.getState().removeCue(b.id);
      expect(useStore.getState().stagedCueId).toBeNull();
      useStore.getState().removeCue(a.id);
      expect(useStore.getState().liveCueId).toBeNull();
      expect(useStore.getState().programVisualCueId).toBeNull();
      expect(useStore.getState().cues.length).toBe(0);
    });

    it('newProject resets staged/visual/auto-sequence', () => {
      const st = useStore.getState();
      st.addCue('image', 'A', 'C:/a.png');
      const id = useStore.getState().cues[0].id;
      useStore.getState().goLive(id);
      useStore.getState().stageCue(id);
      useStore.getState().startAutoSequence([id], 10);
      useStore.getState().newProject();
      const after = useStore.getState();
      expect(after.stagedCueId).toBeNull();
      expect(after.programVisualCueId).toBeNull();
      expect(after.autoSequence.running).toBe(false);
    });

    it('removing/reordering BGM tracks keeps current track identity', () => {
      const st = useStore.getState();
      st.setBGMTracks([
        { id: 't1', title: '1', path: 'C:/1.mp3', duration: 10 },
        { id: 't2', title: '2', path: 'C:/2.mp3', duration: 10 },
        { id: 't3', title: '3', path: 'C:/3.mp3', duration: 10 },
      ]);
      useStore.getState().setBGMState({ currentIndex: 2, playing: true });
      useStore.getState().removeBGMTrack('t1');
      expect(useStore.getState().bgm.currentIndex).toBe(1);
      expect(useStore.getState().bgm.tracks[1].id).toBe('t3');
      useStore.getState().reorderBGMTracks(1, 0);
      expect(useStore.getState().bgm.currentIndex).toBe(0);
      useStore.getState().removeBGMTrack('t3');
      expect(useStore.getState().bgm.playing).toBe(false);
      expect(useStore.getState().bgm.currentIndex).toBe(0);
    });

    it('invalid reorder indices are no-ops', () => {
      const st = useStore.getState();
      st.addCue('image', 'A');
      st.addCue('image', 'B');
      useStore.getState().reorderCues(5, 0);
      useStore.getState().reorderCues(0, -1);
      expect(useStore.getState().cues.map((c) => c.title)).toEqual(['A', 'B']);
      useStore.getState().setBGMTracks([{ id: 't1', title: '1', path: 'C:/1.mp3', duration: 1 }]);
      useStore.getState().reorderBGMTracks(9, 0);
      expect(useStore.getState().bgm.tracks.length).toBe(1);
      expect(useStore.getState().bgm.tracks[0].id).toBe('t1');
    });

    it('audio cue without mediaPath does not start previous BGM', () => {
      const st = useStore.getState();
      st.setBGMTracks([{ id: 't1', title: '1', path: 'C:/1.mp3', duration: 10 }]);
      useStore.getState().setBGMState({ currentIndex: 0, playing: false });
      st.addCue('audio', 'Empty audio');
      const cueId = useStore.getState().cues[0].id;
      useStore.getState().goLive(cueId);
      expect(useStore.getState().bgm.playing).toBe(false);
      expect(useStore.getState().liveCueId).toBeNull();
    });

    it('blackout holds the auto-sequence countdown', () => {
      const st = useStore.getState();
      st.addCue('image', 'Slide 1');
      st.addCue('image', 'Slide 2');
      const ids = useStore.getState().cues.map((c) => c.id);
      st.startAutoSequence(ids, 5);
      useStore.getState().toggleBlackout();
      const before = useStore.getState().autoSequence;
      useStore.getState().tickAutoSequence();
      expect(useStore.getState().autoSequence.remainingSeconds).toBe(before.remainingSeconds);
      expect(useStore.getState().liveCueId).toBe(ids[0]);
      useStore.getState().toggleBlackout();
      useStore.getState().tickAutoSequence();
      expect(useStore.getState().autoSequence.remainingSeconds).toBe(before.remainingSeconds - 1);
    });

    it('opening a project does not clobber global language/theme', () => {
      const st = useStore.getState();
      st.setSettings({ language: 'en', theme: 'light' }, { persistGlobal: false, markModified: false });
      st.loadProject({
        version: '1.0.0',
        name: 'Show',
        cues: [],
        bgmTracks: [],
        settings: {
          ...useStore.getState().settings,
          language: 'fa',
          theme: 'dark',
          defaultTransition: 'fade',
        },
        createdAt: new Date().toISOString(),
        modifiedAt: new Date().toISOString(),
      });
      const settings = useStore.getState().settings;
      expect(settings.language).toBe('en');
      expect(settings.theme).toBe('light');
      expect(settings.defaultTransition).toBe('fade');
    });

    it('group deletion renumbers remaining cues', () => {
      const st = useStore.getState();
      st.addCue('image', 'Keep 1');
      st.addCue('image', 'Grouped');
      st.addCue('image', 'Keep 2');
      const cues = useStore.getState().cues;
      st.addGroup('G');
      const gid = useStore.getState().groups[0].id;
      useStore.getState().assignCuesToGroup([cues[1].id], gid);
      useStore.getState().removeGroup(gid, true);
      expect(useStore.getState().cues.map((c) => c.number)).toEqual([1, 2]);
    });
  });
});
