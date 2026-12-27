// src/renderer/App.tsx — Root Operator application component
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { TitleBar } from './src/components/TitleBar';
import { MenuBar } from './src/components/MenuBar';
import { Toolbar } from './src/components/Toolbar';
import { CueList } from './src/components/CueList';
import { PreviewPanel } from './src/components/PreviewPanel';
import { LivePanel } from './src/components/LivePanel';
import { BGMusicDeck } from './src/components/BGMusicDeck';
import { StatusBar } from './src/components/StatusBar';
import { AutoSequenceControls } from './src/components/AutoSequenceControls';
import { UnsavedChangesDialog } from './src/components/UnsavedChangesDialog';
import { CueEditorDialog } from './src/components/CueEditorDialog';
import { SettingsDialog } from './src/components/SettingsDialog';
import { AboutDialog } from './src/components/AboutDialog';
import { TestCenterDialog } from './src/components/TestCenterDialog';
import { DisplaySelectorDialog } from './src/components/DisplaySelectorDialog';
import { useLocale } from './src/hooks/useLocale';
import { useStore } from './src/store/useStore';
import { Cue } from '@shared/types';

export const App: React.FC = () => {
  const { t, setLocale } = useLocale();
  const projectName = useStore((s) => s.projectName);
  const modified = useStore((s) => s.modified);
  const cues = useStore((s) => s.cues);
  const addCue = useStore((s) => s.addCue);
  const liveCueId = useStore((s) => s.liveCueId);
  const programVisualCueId = useStore((s) => s.programVisualCueId);
  const frozen = useStore((s) => s.frozen);
  const settings = useStore((s) => s.settings);
  const blackout = useStore((s) => s.blackout);
  const outputOpen = useStore((s) => s.outputOpen);
  const setOutputOpen = useStore((s) => s.setOutputOpen);
  const setDisplays = useStore((s) => s.setDisplays);
  const selectedDisplayId = useStore((s) => s.selectedDisplayId);
  const getProjectData = useStore((s) => s.getProjectData);
  const loadProject = useStore((s) => s.loadProject);
  const newProject = useStore((s) => s.newProject);
  const setModified = useStore((s) => s.setModified);
  const goLive = useStore((s) => s.goLive);
  const prevCue = useStore((s) => s.prevCue);
  const nextCue = useStore((s) => s.nextCue);
  const toggleFreeze = useStore((s) => s.toggleFreeze);
  const toggleBlackout = useStore((s) => s.toggleBlackout);
  const unsavedChangesDialogOpen = useStore((s) => s.unsavedChangesDialogOpen);
  const pendingDirtyAction = useStore((s) => s.pendingDirtyAction);
  const setUnsavedChangesDialogOpen = useStore((s) => s.setUnsavedChangesDialogOpen);

  // Dialog State
  const [editingCue, setEditingCue] = useState<Cue | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showTestCenter, setShowTestCenter] = useState(false);
  const [showDisplayPicker, setShowDisplayPicker] = useState(false);

  // Resizable Sidebar State (persisted in localStorage, default 340px)
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('stagewizard_sidebar_width');
      if (saved) {
        const val = parseInt(saved, 10);
        if (!isNaN(val) && val >= 260 && val <= 600) return val;
      }
    } catch {}
    return 340;
  });
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);

  const handleSidebarResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizingSidebar(true);
    const startX = e.clientX;
    const startW = sidebarWidth;
    const isRtl = document.documentElement.dir === 'rtl';

    const onMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      const newWidth = isRtl ? startW - delta : startW + delta;
      const clamped = Math.min(600, Math.max(260, newWidth));
      setSidebarWidth(clamped);
      try {
        localStorage.setItem('stagewizard_sidebar_width', String(clamped));
      } catch {}
    };

    const onMouseUp = () => {
      setIsResizingSidebar(false);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }, [sidebarWidth]);

  const handleResetSidebarWidth = useCallback(() => {
    setSidebarWidth(340);
    try {
      localStorage.setItem('stagewizard_sidebar_width', '340');
    } catch {}
  }, []);

  // Sync displays and output status on mount
  useEffect(() => {
    window.api?.getDisplays().then(setDisplays).catch(() => {});
    window.api?.onDisplayChanged(() => {
      window.api?.getDisplays().then(setDisplays).catch(() => {});
    });

    window.api?.onOutputStatus((open) => {
      setOutputOpen(open);
    });

    // Initial settings & locale
    window.api
      ?.getSettings()
      .then((st) => {
        if (st.language) {
          setLocale(st.language);
        }
        if (st.theme || st.accentColor) {
          useStore.getState().setSettings(st);
        }
        if (st.outputDisplayId !== undefined && st.outputDisplayId !== null) {
          useStore.getState().setSelectedDisplay(st.outputDisplayId);
        }
      })
      .catch(() => {});

    // Listen for display changes forwarded by main menu
    const unbindSetDisplay = window.api?.onSetOutputDisplay?.((id: number) => {
      useStore.getState().setSelectedDisplay(id);
    });

    // Expose store and setters on window during development for automated QA
    if (typeof window !== 'undefined') {
      (window as any).__stageWizardStore = useStore;
      (window as any).__stageWizardSetLocale = setLocale;
      (window as any).__stageWizardSetShowAbout = setShowAbout;
    }

    // Listen to global shortcuts forwarded by main process
    const unbindLive = window.api?.onGoLive(() => {
      const state = useStore.getState();
      const targetId = state.previewCueId || state.selectedCueId || (state.cues.length > 0 ? state.cues[0].id : undefined);
      state.goLive(targetId);
    });
    const unbindPrev = window.api?.onPrevCue(() => {
      useStore.getState().prevCue();
    });
    const unbindNext = window.api?.onNextCue(() => {
      useStore.getState().nextCue();
    });
    const unbindFreeze = window.api?.onFreeze(() => {
      useStore.getState().toggleFreeze();
    });
    const unbindBlackout = window.api?.onBlackout(() => {
      useStore.getState().toggleBlackout();
    });

    // Video ended callback from output window
    const unbindVideoEnded = window.api?.onVideoEnded(() => {
      const state = useStore.getState();
      const current = state.cues.find((c) => c.id === state.liveCueId);
      if (!current) return;

      if (current.videoEndBehavior === 'advance') {
        state.nextCue();
      } else if (current.videoEndBehavior === 'return-default') {
        const defImg = state.settings.defaultReturnImagePath;
        if (defImg) {
          window.api?.showImage(defImg, state.settings.defaultImageFit || 'fit');
        } else {
          window.api?.showBlack();
        }
      } else if (current.videoEndBehavior === 'follow-action') {
        if (current.followAction?.action === 'next') {
          state.nextCue();
        } else if (current.followAction?.action === 'cue' && current.followAction.targetCueId) {
          state.goLive(current.followAction.targetCueId);
        } else if (current.followAction?.action === 'black') {
          window.api?.showBlack();
        }
      }

      // Handle configurable BGM behavior on video end
      const bgmEndBehavior = state.settings.bgmVideoEndBehavior;
      if (bgmEndBehavior && bgmEndBehavior !== 'none') {
        const bgm = state.bgm;
        if (bgmEndBehavior === 'restore-volume') {
          state.setBGMState({ volume: state.settings.defaultBGMVolume ?? 0.5 });
        } else if (bgmEndBehavior === 'resume') {
          state.setBGMState({ playing: true });
        } else if (bgmEndBehavior === 'start-track' && bgm.tracks.length > 0) {
          state.setBGMState({ currentIndex: 0, playing: true });
        } else if (bgmEndBehavior === 'start-playlist' && bgm.tracks.length > 0) {
          state.setBGMState({ currentIndex: 0, playing: true });
        }
      }
    });

    return () => {
      unbindLive?.();
      unbindPrev?.();
      unbindNext?.();
      unbindFreeze?.();
      unbindBlackout?.();
      unbindVideoEnded?.();
    };
  }, []);

  // Sync theme and accent color to document root
  const currentTheme = useStore((s) => s.settings.theme) || 'dark';
  const currentAccent = useStore((s) => s.settings.accentColor) || 'blue';

  useEffect(() => {
    document.documentElement.classList.remove(
      'theme-dark',
      'theme-midnight',
      'theme-graphite',
      'theme-light',
      'theme-system'
    );
    document.documentElement.classList.add(`theme-${currentTheme}`);

    document.documentElement.classList.remove(
      'accent-blue',
      'accent-red',
      'accent-green',
      'accent-amber',
      'accent-purple'
    );
    document.documentElement.classList.add(`accent-${currentAccent}`);
  }, [currentTheme, currentAccent]);

  // Ref to track last sent visual output key and avoid restarting playing video/media on state updates
  const lastSentVisualKeyRef = useRef<string | null>(null);

  // Sync Live Cue changes to Output Window
  useEffect(() => {
    if (!outputOpen) return;

    if (blackout) {
      window.api.blackout();
      return;
    } else {
      window.api.restore();
    }

    if (frozen) {
      window.api.freeze();
      return;
    } else {
      window.api.unfreeze();
    }

    // Dual-bus Visual Output: visual content comes from programVisualCueId, or liveCueId if it's visual
    const visualId = programVisualCueId || (liveCueId && cues.find((c) => c.id === liveCueId)?.type !== 'audio' && cues.find((c) => c.id === liveCueId)?.type !== 'bgm' ? liveCueId : null);
    const currentLive = visualId ? cues.find((c) => c.id === visualId) : null;
    if (!currentLive) {
      lastSentVisualKeyRef.current = null;
      if (settings.defaultReturnImagePath) {
        window.api.showImage(settings.defaultReturnImagePath, settings.defaultImageFit || 'fit');
      } else {
        window.api.showBlack();
      }
      return;
    }

    switch (currentLive.type) {
      case 'image': {
        const imageKey = `image:${currentLive.id}:${currentLive.mediaPath}:${currentLive.imageFit || 'fit'}`;
        if (lastSentVisualKeyRef.current !== imageKey) {
          lastSentVisualKeyRef.current = imageKey;
          window.api.showImage(currentLive.mediaPath, currentLive.imageFit || 'fit');
        }
        break;
      }
      case 'video': {
        const videoKey = `video:${currentLive.id}:${currentLive.mediaPath}`;
        if (lastSentVisualKeyRef.current !== videoKey) {
          lastSentVisualKeyRef.current = videoKey;
          // Handle configurable BGM behavior on video start
          if (settings.bgmVideoBehavior && settings.bgmVideoBehavior !== 'none') {
            const bgm = useStore.getState().bgm;
            if (bgm.playing) {
              if (settings.bgmVideoBehavior === 'duck') {
                useStore.getState().setBGMState({ volume: (bgm.volume || 0.8) * 0.3 });
              } else if (settings.bgmVideoBehavior === 'pause') {
                useStore.getState().setBGMState({ playing: false });
              } else if (settings.bgmVideoBehavior === 'fade-out' || settings.bgmVideoBehavior === 'stop') {
                useStore.getState().setBGMState({ playing: false, elapsed: 0 });
              }
            }
          }
          window.api.showVideo(currentLive.mediaPath, {
            volume: currentLive.volume,
            loop: currentLive.loop,
            endBehavior: currentLive.videoEndBehavior,
          });
        }
        break;
      }
      case 'text': {
        const textKey = `text:${currentLive.id}:${JSON.stringify(currentLive.textConfig || currentLive.title)}`;
        if (lastSentVisualKeyRef.current !== textKey) {
          lastSentVisualKeyRef.current = textKey;
          if (currentLive.textConfig) {
            window.api.showText(currentLive.textConfig);
          } else {
            window.api.showText({
              title: currentLive.title,
              subtitle: '',
              body: '',
              alignment: 'center',
              fontSize: 48,
              textColor: '#ffffff',
              backgroundColor: '#000000',
            });
          }
        }
        break;
      }
      case 'black':
      case 'blank': {
        lastSentVisualKeyRef.current = 'black';
        window.api.showBlack();
        break;
      }
      default:
        break;
    }
  }, [liveCueId, programVisualCueId, frozen, blackout, outputOpen, cues, settings]);

  // Project Handlers
  const executeNewProject = useCallback(() => {
    newProject();
  }, [newProject]);

  const executeOpenProject = useCallback(async () => {
    try {
      const proj = await window.api.openProject();
      if (proj) {
        loadProject(proj);
      }
    } catch (err) {
      console.error(err);
    }
  }, [loadProject]);

  const handleSaveProject = useCallback(async (): Promise<boolean> => {
    try {
      const data = getProjectData();
      const saved = await window.api.saveProject(data);
      if (saved) {
        setModified(false);
        return true;
      }
      return false;
    } catch (err) {
      console.error(err);
      return false;
    }
  }, [getProjectData, setModified]);

  const handleNewProject = useCallback(() => {
    if (useStore.getState().modified) {
      setUnsavedChangesDialogOpen(true, 'new');
    } else {
      executeNewProject();
    }
  }, [executeNewProject, setUnsavedChangesDialogOpen]);

  const handleOpenProject = useCallback(() => {
    if (useStore.getState().modified) {
      setUnsavedChangesDialogOpen(true, 'open');
    } else {
      executeOpenProject();
    }
  }, [executeOpenProject, setUnsavedChangesDialogOpen]);

  const handleExit = useCallback(() => {
    if (useStore.getState().modified) {
      setUnsavedChangesDialogOpen(true, 'exit');
    } else {
      window.api?.close();
    }
  }, [setUnsavedChangesDialogOpen]);

  // Unsaved changes confirmation handlers
  const handleConfirmSave = useCallback(async () => {
    const success = await handleSaveProject();
    if (!success) return; // user cancelled save dialog

    const action = useStore.getState().pendingDirtyAction;
    setUnsavedChangesDialogOpen(false, null);

    if (action === 'new') {
      executeNewProject();
    } else if (action === 'open') {
      executeOpenProject();
    } else if (action === 'exit') {
      window.api?.forceClose();
    }
  }, [handleSaveProject, setUnsavedChangesDialogOpen, executeNewProject, executeOpenProject]);

  const handleConfirmDiscard = useCallback(() => {
    const action = useStore.getState().pendingDirtyAction;
    setUnsavedChangesDialogOpen(false, null);

    if (action === 'new') {
      executeNewProject();
    } else if (action === 'open') {
      executeOpenProject();
    } else if (action === 'exit') {
      window.api?.forceClose();
    }
  }, [setUnsavedChangesDialogOpen, executeNewProject, executeOpenProject]);

  const handleCancelDirty = useCallback(() => {
    setUnsavedChangesDialogOpen(false, null);
  }, [setUnsavedChangesDialogOpen]);

  const handleAddCue = useCallback(() => {
    addCue('image', `Cue ${cues.length + 1}`);
  }, [addCue, cues.length]);

  const handleImportMedia = useCallback(async () => {
    try {
      const files = await window.api.importMedia();
      if (files && files.length > 0) {
        files.forEach((file) => {
          const parts = file.split(/[/\\]/);
          const name = parts[parts.length - 1];
          const ext = name.split('.').pop()?.toLowerCase();
          let type: 'image' | 'video' | 'audio' = 'image';
          if (ext === 'mp4' || ext === 'webm') type = 'video';
          else if (ext === 'mp3' || ext === 'wav' || ext === 'm4a') type = 'audio';

          addCue(type, name, file);
        });
      }
    } catch (err) {
      console.error(err);
    }
  }, [addCue]);

  const handleExportPortable = useCallback(async () => {
    try {
      const data = getProjectData();
      await window.api.exportPortableProject(data);
    } catch (err) {
      console.error('Portable export failed:', err);
    }
  }, [getProjectData]);

  const handleImportPortable = useCallback(async () => {
    try {
      const res = await window.api.importPortableProject();
      if (res && res.project) {
        loadProject(res.project);
      }
    } catch (err) {
      console.error('Portable import failed:', err);
    }
  }, [loadProject]);

  // Menu Action Dispatcher
  const handleMenuAction = useCallback(
    (action: string) => {
      switch (action) {
        case 'new-project':
          handleNewProject();
          break;
        case 'open-project':
          handleOpenProject();
          break;
        case 'save-project':
          handleSaveProject();
          break;
        case 'save-project-as':
          window.api.saveProjectAs(getProjectData());
          break;
        case 'export-portable':
          handleExportPortable();
          break;
        case 'import-portable':
          handleImportPortable();
          break;
        case 'import-media':
          handleImportMedia();
          break;
        case 'exit':
          handleExit();
          break;
        case 'add-cue':
          handleAddCue();
          break;
        case 'go-live':
          goLive();
          break;
        case 'prev-cue':
          prevCue();
          break;
        case 'next-cue':
          nextCue();
          break;
        case 'select-display':
          setShowDisplayPicker(true);
          break;
        case 'open-output':
          window.api.openOutput(selectedDisplayId || undefined);
          break;
        case 'close-output':
          window.api.closeOutput();
          break;
        case 'identify-displays':
          window.api.identifyDisplays();
          break;
        case 'refresh-displays':
          window.api.refreshDisplays().then(setDisplays);
          break;
        case 'projector-test':
          setShowTestCenter(true);
          break;
        case 'freeze':
          toggleFreeze();
          break;
        case 'blackout':
          toggleBlackout();
          break;
        case 'emergency-output':
          window.api.openMovableOutput();
          break;
        case 'test-center':
        case 'preflight-check':
        case 'media-check':
        case 'audio-test':
        case 'video-test':
          setShowTestCenter(true);
          break;
        case 'settings':
          setShowSettings(true);
          break;
        case 'about':
          setShowAbout(true);
          break;
        case 'theme-dark':
        case 'theme-midnight':
        case 'theme-graphite':
        case 'theme-light':
        case 'theme-system': {
          const selectedTheme = action.replace('theme-', '') as any;
          useStore.getState().setSettings({ theme: selectedTheme });
          window.api?.setSettings({ ...useStore.getState().settings, theme: selectedTheme });
          break;
        }
        default:
          break;
      }
    },
    [
      handleNewProject,
      handleOpenProject,
      handleSaveProject,
      handleExportPortable,
      handleImportPortable,
      handleExit,
      getProjectData,
      handleImportMedia,
      handleAddCue,
      goLive,
      prevCue,
      nextCue,
      selectedDisplayId,
      setDisplays,
      toggleFreeze,
      toggleBlackout,
    ]
  );

  return (
    <div className="app-layout">
      {/* 1. Custom Frameless Titlebar */}
      <TitleBar />

      {/* 2. Application Menu */}
      <MenuBar onAction={handleMenuAction} />

      {/* 3. Primary Action Toolbar */}
      <Toolbar
        onNewProject={handleNewProject}
        onOpenProject={handleOpenProject}
        onSaveProject={handleSaveProject}
        onAddCue={handleAddCue}
        onImportMedia={handleImportMedia}
        onTestOutput={() => setShowTestCenter(true)}
        onOpenSettings={() => setShowSettings(true)}
      />

      {/* 4. Auto Sequence Active Bar (when running) */}
      <AutoSequenceControls />

      {/* 5. Main Production Workspace */}
      <div className="app-main">
        {/* Left: Cue List / Rundown */}
        <CueList
          sidebarWidth={sidebarWidth}
          onEditCue={(c) => setEditingCue(c)}
        />

        {/* Resizable Splitter */}
        <div
          className={`panel-splitter ${isResizingSidebar ? 'panel-splitter--active' : ''}`}
          onMouseDown={handleSidebarResizeStart}
          onDoubleClick={handleResetSidebarWidth}
          title={t('common.doubleClickReset') || 'Double-click to reset width (340px)'}
        />

        {/* Center: Private Preview & Media Monitor */}
        <div className="content-area">
          <div className="content-panels">
            <PreviewPanel />
          </div>

          {/* Docked Center Media Transport Deck */}
          <div className="content-area__deck-dock">
            <BGMusicDeck />
          </div>
        </div>

        {/* Right: Live / Next / Output Controller */}
        <LivePanel />
      </div>

      {/* 6. System Status Bar & Clock */}
      <StatusBar
        onOpenTestCenter={() => setShowTestCenter(true)}
        onOpenDisplayPicker={() => setShowDisplayPicker(true)}
      />

      {/* Modal Dialogs */}
      {unsavedChangesDialogOpen && (
        <UnsavedChangesDialog
          projectName={projectName}
          onSave={handleConfirmSave}
          onDiscard={handleConfirmDiscard}
          onCancel={handleCancelDirty}
        />
      )}

      {editingCue && <CueEditorDialog cue={editingCue} onClose={() => setEditingCue(null)} />}
      {showSettings && <SettingsDialog onClose={() => setShowSettings(false)} />}
      {showAbout && <AboutDialog onClose={() => setShowAbout(false)} />}
      {showTestCenter && <TestCenterDialog onClose={() => setShowTestCenter(false)} />}
      {showDisplayPicker && <DisplaySelectorDialog onClose={() => setShowDisplayPicker(false)} />}
    </div>
  );
};

export default App;
