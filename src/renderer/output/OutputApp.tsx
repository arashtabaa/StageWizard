import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ImageFitMode,
  TextConfig,
  TestPatternType,
  TransitionType,
} from '@shared/types';
import { VideoOptions } from './env';
import ImageDisplay from './components/ImageDisplay';
import VideoDisplay, { VideoDisplayHandle } from './components/VideoDisplay';
import TextDisplay from './components/TextDisplay';
import TestPattern from './components/TestPattern';
import IdentifyOverlay from './components/IdentifyOverlay';
import TransitionLayer from './components/TransitionLayer';

type ActiveContentType = 'black' | 'image' | 'video' | 'text' | 'pattern';

interface OutputContentState {
  type: ActiveContentType;
  image?: { path: string; fitMode: ImageFitMode };
  video?: { path: string; options?: VideoOptions };
  text?: TextConfig;
  pattern?: TestPatternType;
  key: string;
}

export const OutputApp: React.FC = () => {
  // Master display state
  const [contentState, setContentState] = useState<OutputContentState>({
    type: 'black',
    key: 'initial-black',
  });

  // Transitions
  const [transition, setTransition] = useState<TransitionType>('cut');
  const [transitionDuration, setTransitionDuration] = useState<number>(300);

  // Overrides: Blackout and Freeze
  const [isBlackout, setIsBlackout] = useState(false);
  const [isFrozen, setIsFrozen] = useState(false);
  const frozenRef = useRef(false);
  const blackoutRef = useRef(false);
  const pendingStateRef = useRef<OutputContentState | null>(null);

  // Identify overlay
  const [identifyNumber, setIdentifyNumber] = useState<number | null>(null);

  // Video handle
  const videoHandleRef = useRef<VideoDisplayHandle | null>(null);
  const videoWasPlayingBeforeFreezeRef = useRef(false);
  const videoWasPlayingBeforeBlackoutRef = useRef(false);

  // Keep frozenRef in sync
  useEffect(() => {
    frozenRef.current = isFrozen;
  }, [isFrozen]);

  // Set content helper respecting Freeze
  const applyOrQueueContent = useCallback(
    (
      newState: OutputContentState,
      trans: TransitionType = 'cut',
      duration: number = 300
    ) => {
      setTransition(trans);
      setTransitionDuration(duration);

      if (frozenRef.current) {
        // Output is frozen: queue the change until unfreeze
        pendingStateRef.current = newState;
      } else {
        setContentState(newState);
      }
    },
    []
  );

  // Mouse inactivity cursor hiding (3 seconds)
  useEffect(() => {
    let inactivityTimer: NodeJS.Timeout | null = null;

    const showCursor = () => {
      document.body.classList.remove('cursor-hidden');
      if (inactivityTimer) {
        clearTimeout(inactivityTimer);
      }
      inactivityTimer = setTimeout(() => {
        document.body.classList.add('cursor-hidden');
      }, 3000);
    };

    // Initial timeout
    inactivityTimer = setTimeout(() => {
      document.body.classList.add('cursor-hidden');
    }, 3000);

    window.addEventListener('mousemove', showCursor);
    window.addEventListener('mousedown', showCursor);
    window.addEventListener('keydown', showCursor);

    return () => {
      if (inactivityTimer) clearTimeout(inactivityTimer);
      window.removeEventListener('mousemove', showCursor);
      window.removeEventListener('mousedown', showCursor);
      window.removeEventListener('keydown', showCursor);
    };
  }, []);

  // Listen for IPC commands
  useEffect(() => {
    const api = window.outputApi;
    if (!api) {
      console.warn('[StageCue Output] window.outputApi is not defined.');
      return;
    }

    const unsubs: Array<(() => void) | undefined> = [];

    // 1. Show Image
    if (api.onShowImage) {
      unsubs.push(
        api.onShowImage((path, fitMode, trans = 'cut', dur = 300) => {
          applyOrQueueContent(
            {
              type: 'image',
              image: { path, fitMode },
              key: `img-${path}-${Date.now()}`,
            },
            trans,
            dur
          );
        })
      );
    }

    // 2. Show Video
    if (api.onShowVideo) {
      unsubs.push(
        api.onShowVideo((path, options) => {
          const trans = options?.transition ?? 'cut';
          const dur = options?.transitionDuration ?? 300;
          setContentState((prev) => {
            if (prev.type === 'video' && prev.video?.path === path) {
              // Same video already loaded, preserve instance and update options if any
              return {
                ...prev,
                video: { path, options },
              };
            }
            const nextState: OutputContentState = {
              type: 'video',
              video: { path, options },
              key: `vid-${path}-${Date.now()}`,
            };
            if (frozenRef.current) {
              pendingStateRef.current = nextState;
              return prev;
            }
            return nextState;
          });
          setTransition(trans);
          setTransitionDuration(dur);
        })
      );
    }

    // 3. Show Text
    if (api.onShowText) {
      unsubs.push(
        api.onShowText((textConfig, trans = 'cut', dur = 300) => {
          applyOrQueueContent(
            {
              type: 'text',
              text: textConfig,
              key: `text-${Date.now()}`,
            },
            trans,
            dur
          );
        })
      );
    }

    // 4. Show Black
    if (api.onShowBlack) {
      unsubs.push(
        api.onShowBlack((trans = 'cut', dur = 300) => {
          applyOrQueueContent(
            {
              type: 'black',
              key: `black-${Date.now()}`,
            },
            trans,
            dur
          );
        })
      );
    }

    // 5. Freeze
    if (api.onFreeze) {
      unsubs.push(
        api.onFreeze(() => {
          frozenRef.current = true;
          setIsFrozen(true);
          if (videoHandleRef.current) {
            videoWasPlayingBeforeFreezeRef.current = videoHandleRef.current.isPlaying();
            videoHandleRef.current.pause();
          }
        })
      );
    }

    // 6. Unfreeze
    if (api.onUnfreeze) {
      unsubs.push(
        api.onUnfreeze(() => {
          frozenRef.current = false;
          setIsFrozen(false);
          const wasPlaying = videoWasPlayingBeforeFreezeRef.current;
          videoWasPlayingBeforeFreezeRef.current = false;
          if (pendingStateRef.current) {
            setContentState(pendingStateRef.current);
            pendingStateRef.current = null;
          } else if (wasPlaying && blackoutRef.current) {
            // Still blacked out: hand the resume duty to blackout restore.
            videoWasPlayingBeforeBlackoutRef.current = true;
          } else if (wasPlaying && videoHandleRef.current) {
            videoHandleRef.current.play();
          }
        })
      );
    }

    // 7. Blackout: not just a black overlay. The live video (and its audio)
    // pauses, so it cannot end or fire follow-actions unseen. Background
    // music lives in the operator window and deliberately keeps playing.
    if (api.onBlackout) {
      unsubs.push(
        api.onBlackout(() => {
          if (!blackoutRef.current && videoHandleRef.current) {
            videoWasPlayingBeforeBlackoutRef.current = videoHandleRef.current.isPlaying();
            videoHandleRef.current.pause();
          }
          blackoutRef.current = true;
          setIsBlackout(true);
        })
      );
    }

    // 8. Restore (un-blackout): resume only if it was playing before, and
    // never into a freeze hold.
    if (api.onRestore) {
      unsubs.push(
        api.onRestore(() => {
          blackoutRef.current = false;
          setIsBlackout(false);
          const wasPlaying = videoWasPlayingBeforeBlackoutRef.current;
          videoWasPlayingBeforeBlackoutRef.current = false;
          if (wasPlaying && frozenRef.current) {
            // Still held: hand the resume duty to unfreeze.
            videoWasPlayingBeforeFreezeRef.current = true;
          } else if (wasPlaying && videoHandleRef.current) {
            videoHandleRef.current.play();
          }
        })
      );
    }

    // 9. Show Test Pattern
    if (api.onShowTestPattern) {
      unsubs.push(
        api.onShowTestPattern((patternType) => {
          applyOrQueueContent(
            {
              type: 'pattern',
              pattern: patternType,
              key: `pattern-${patternType}-${Date.now()}`,
            },
            'cut',
            0
          );
        })
      );
    }

    // 10. Show Identify
    if (api.onShowIdentify) {
      unsubs.push(
        api.onShowIdentify((displayNumber) => {
          setIdentifyNumber(displayNumber);
        })
      );
    }

    // 11. Video Control
    if (api.onVideoControl) {
      unsubs.push(
        api.onVideoControl((action, value) => {
          if (!videoHandleRef.current) return;
          if (frozenRef.current && action !== 'pause') return;
          if (
            blackoutRef.current &&
            action !== 'pause' &&
            action !== 'volume' &&
            action !== 'mute' &&
            action !== 'unmute'
          ) {
            return;
          }
          switch (action) {
            case 'play':
              videoHandleRef.current.play();
              break;
            case 'pause':
              videoHandleRef.current.pause();
              break;
            case 'stop':
              videoHandleRef.current.stop();
              break;
            case 'restart':
              videoHandleRef.current.restart();
              break;
            case 'seek':
              if (typeof value === 'number') {
                videoHandleRef.current.seek(value);
              }
              break;
            case 'volume':
              if (typeof value === 'number') {
                videoHandleRef.current.setVolume(value);
              }
              break;
            case 'mute':
              videoHandleRef.current.mute();
              break;
            case 'unmute':
              videoHandleRef.current.unmute();
              break;
            case 'loop':
              videoHandleRef.current.setLoop(value !== 0);
              break;
          }
        })
      );
    }

    // 12. Set Transition
    if (api.onSetTransition) {
      unsubs.push(
        api.onSetTransition((type, duration = 300) => {
          setTransition(type);
          setTransitionDuration(duration);
        })
      );
    }

    // Signal main process that output renderer is ready
    if (api.sendReady) {
      api.sendReady();
    }

    return () => {
      unsubs.forEach((unsub) => {
        if (typeof unsub === 'function') {
          unsub();
        }
      });
    };
  }, [applyOrQueueContent]);

  useEffect(() => {
    if (!isBlackout) return;
    const handle = videoHandleRef.current;
    if (handle && handle.isPlaying()) {
      videoWasPlayingBeforeBlackoutRef.current = true;
      handle.pause();
    }
  }, [isBlackout, contentState.key]);

  // Render the inner content element for a given state
  const renderContent = (state: OutputContentState) => {
    switch (state.type) {
      case 'image':
        if (!state.image) return null;
        return (
          <ImageDisplay
            path={state.image.path}
            fitMode={state.image.fitMode}
          />
        );

      case 'video':
        if (!state.video) return null;
        return (
          <VideoDisplay
            ref={videoHandleRef}
            path={state.video.path}
            options={state.video.options}
          />
        );

      case 'text':
        if (!state.text) return null;
        return <TextDisplay config={state.text} />;

      case 'pattern':
        if (!state.pattern) return null;
        return <TestPattern type={state.pattern} displayNumber={identifyNumber ?? 1} />;

      case 'black':
      default:
        return <div className="output-layer" />;
    }
  };

  return (
    <div className="stagecue-output-root">
      {/* Visual content layer with cut / fade transition support */}
      <TransitionLayer
        contentKey={contentState.key}
        content={renderContent(contentState)}
        transition={transition}
        duration={transitionDuration}
      />

      {/* Blackout overlay (instant pure black on top of everything) */}
      {isBlackout && <div className="blackout-layer" />}

      {/* Identify display overlay */}
      {identifyNumber !== null && (
        <IdentifyOverlay
          displayNumber={identifyNumber}
          onDismiss={() => setIdentifyNumber(null)}
        />
      )}
    </div>
  );
};

export default OutputApp;
