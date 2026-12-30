// src/renderer/src/components/VideoTransport.tsx — Custom live-event video transport controls
import React, { useState, useEffect, useRef } from 'react';
import {
  IconPlay,
  IconPause,
  IconStop,
  IconRestart,
  IconRepeat,
  IconVolume2,
  IconVolume1,
  IconVolumeX,
  IconChevronDown,
} from './Icons';
import { Cue, VideoEndBehavior } from '@shared/types';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';

export interface VideoTransportProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  cue: Cue;
  isLive?: boolean;
}

export const VideoTransport: React.FC<VideoTransportProps> = ({ videoRef, cue, isLive = false }) => {
  const { t } = useLocale();
  const updateCue = useStore((s) => s.updateCue);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedTime, setBufferedTime] = useState(0);
  const [playbackState, setPlaybackState] = useState<'READY' | 'LOADING' | 'PLAYING' | 'PAUSED' | 'ENDED' | 'ERROR'>('READY');
  const [volume, setVolume] = useState(0.9);
  const [isMuted, setIsMuted] = useState(isLive ? false : true); // Preview is muted by default for safety
  const [isLoop, setIsLoop] = useState(cue.loop ?? false);

  // Hover preview for scrubber
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPosition, setHoverPosition] = useState<number>(0);
  const progressBarRef = useRef<HTMLDivElement>(null);

  // End Behavior dropdown popover state
  const [isEndBehaviorOpen, setIsEndBehaviorOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Scrubber scrubbing state
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubTime, setScrubTime] = useState(0);
  const isDraggingRef = useRef(false);

  // Sync with HTMLVideoElement
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Initial sync
    setCurrentTime(video.currentTime);
    setDuration(video.duration || 0);
    setIsPlaying(!video.paused);
    setIsMuted(video.muted);
    setVolume(video.volume);
    setPlaybackState(video.paused ? (video.currentTime > 0 ? 'PAUSED' : 'READY') : 'PLAYING');

    const handleTimeUpdate = () => {
      if (isDraggingRef.current) return;
      setCurrentTime(video.currentTime);
      if (video.buffered.length > 0) {
        setBufferedTime(video.buffered.end(video.buffered.length - 1));
      }
    };

    const handleLoadedMetadata = () => {
      setDuration(video.duration || 0);
      setPlaybackState('READY');
    };

    const handleWaiting = () => setPlaybackState('LOADING');
    const handlePlaying = () => {
      setIsPlaying(true);
      setPlaybackState('PLAYING');
    };
    const handlePause = () => {
      setIsPlaying(false);
      if (video.currentTime >= (video.duration || 0) && video.duration > 0) {
        setPlaybackState('ENDED');
      } else {
        setPlaybackState('PAUSED');
      }
    };
    const handleEnded = () => {
      setIsPlaying(false);
      setPlaybackState('ENDED');
    };
    const handleError = () => setPlaybackState('ERROR');
    const handleSeeked = () => {
      setCurrentTime(video.currentTime);
      if (video.buffered.length > 0) {
        setBufferedTime(video.buffered.end(video.buffered.length - 1));
      }
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('waiting', handleWaiting);
    video.addEventListener('playing', handlePlaying);
    video.addEventListener('pause', handlePause);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);
    video.addEventListener('seeked', handleSeeked);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('waiting', handleWaiting);
      video.removeEventListener('playing', handlePlaying);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
      video.removeEventListener('seeked', handleSeeked);
    };
  }, [videoRef, cue.id]);

  // Popover states for cue settings
  const [isTransitionOpen, setIsTransitionOpen] = useState(false);
  const transitionRef = useRef<HTMLDivElement>(null);
  const [isFollowActionOpen, setIsFollowActionOpen] = useState(false);
  const followActionRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsEndBehaviorOpen(false);
      }
      if (transitionRef.current && !transitionRef.current.contains(e.target as Node)) {
        setIsTransitionOpen(false);
      }
      if (followActionRef.current && !followActionRef.current.contains(e.target as Node)) {
        setIsFollowActionOpen(false);
      }
    };
    if (isEndBehaviorOpen || isTransitionOpen || isFollowActionOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isEndBehaviorOpen, isTransitionOpen, isFollowActionOpen]);

  // Keyboard controls when panel is focused or active
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in an input/textarea
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button' || (e.target as HTMLElement)?.isContentEditable) {
        return;
      }
      if (e.repeat) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekRelative(-5);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekRelative(5);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying, duration]);

  const togglePlayPause = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      video.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const handleStop = () => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.currentTime = 0;
    setIsPlaying(false);
    setPlaybackState('READY');
  };

  const handleRestart = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    video.play().then(() => setIsPlaying(true)).catch(() => {});
  };

  const seekRelative = (deltaSeconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    const newTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + deltaSeconds));
    video.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const getVideoDuration = (): number => {
    if (duration > 0 && Number.isFinite(duration)) return duration;
    const v = videoRef.current;
    if (v && Number.isFinite(v.duration) && v.duration > 0) return v.duration;
    if (cue.duration && Number.isFinite(cue.duration) && cue.duration > 0) return cue.duration;
    return 0;
  };

  const calculateTimeFromClientX = (clientX: number): number => {
    const totalDur = getVideoDuration();
    if (!progressBarRef.current || totalDur <= 0) return 0;
    const rect = progressBarRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return pos * totalDur;
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const totalDur = getVideoDuration();
    if (totalDur <= 0) return;
    const target = calculateTimeFromClientX(e.clientX);
    if (videoRef.current) {
      try {
        videoRef.current.currentTime = target;
      } catch (err) {
        console.warn('Video click seek error:', err);
      }
    }
    setCurrentTime(target);
    setScrubTime(target);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (getVideoDuration() <= 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (_) {
      // Graceful fallback for synthetic or unsupported pointers
    }
    isDraggingRef.current = true;
    setIsScrubbing(true);
    const target = calculateTimeFromClientX(e.clientX);
    setScrubTime(target);
    if (videoRef.current) {
      try {
        videoRef.current.currentTime = target;
      } catch (err) {
        console.warn('Video seek set error:', err);
      }
    }
    setCurrentTime(target);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const totalDur = getVideoDuration();
    if (!progressBarRef.current || totalDur === 0) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPosition(pos * 100);
    setHoverTime(pos * totalDur);

    if (isDraggingRef.current) {
      const target = pos * totalDur;
      setScrubTime(target);
      if (videoRef.current) {
        try {
          videoRef.current.currentTime = target;
        } catch (err) {
          console.warn('Video scrub seek error:', err);
        }
      }
      setCurrentTime(target);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingRef.current) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch (_) {}
      const target = calculateTimeFromClientX(e.clientX);
      if (videoRef.current) {
        try {
          videoRef.current.currentTime = target;
        } catch (err) {
          console.warn('Video seek final error:', err);
        }
      }
      setCurrentTime(target);
      setScrubTime(target);
      isDraggingRef.current = false;
      setIsScrubbing(false);
    }
  };

  const handleMouseLeave = () => {
    setHoverTime(null);
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setVolume(val);
    const video = videoRef.current;
    if (video) {
      video.volume = val;
      if (val > 0 && isMuted) {
        video.muted = false;
        setIsMuted(false);
      }
    }
  };

  const toggleLoop = () => {
    const next = !isLoop;
    setIsLoop(next);
    if (videoRef.current) {
      videoRef.current.loop = next;
    }
    updateCue(cue.id, { loop: next });
  };

  const setEndBehavior = (behavior: VideoEndBehavior) => {
    updateCue(cue.id, { videoEndBehavior: behavior });
    setIsEndBehaviorOpen(false);
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) seconds = 0;
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const effectiveTime = isScrubbing ? scrubTime : currentTime;
  const progressPercent = duration > 0 ? (effectiveTime / duration) * 100 : 0;
  const bufferPercent = duration > 0 ? (bufferedTime / duration) * 100 : 0;
  const remainingTime = Math.max(0, duration - effectiveTime);

  const endBehaviorLabels: Record<VideoEndBehavior, string> = {
    hold: t('video.holdLastFrame') || 'Hold Last Frame',
    'return-default': t('video.returnDefault') || 'Return to Default Image',
    black: t('video.goBlack') || 'Go Black',
    advance: t('video.advanceNext') || 'Next Cue',
    specific: t('video.specificCue') || 'Specific Cue',
    'follow-action': t('video.followAction') || 'Follow Action',
  };

  const currentEndBehavior = cue.videoEndBehavior || 'hold';

  // Badge styles
  const badgeColors: Record<string, { bg: string; text: string }> = {
    READY: { bg: 'rgba(59, 130, 246, 0.15)', text: '#60a5fa' },
    LOADING: { bg: 'rgba(234, 179, 8, 0.15)', text: '#facc15' },
    PLAYING: { bg: 'rgba(34, 197, 94, 0.2)', text: '#4ade80' },
    PAUSED: { bg: 'rgba(249, 115, 22, 0.15)', text: '#fb923c' },
    ENDED: { bg: 'rgba(148, 163, 184, 0.2)', text: '#cbd5e1' },
    ERROR: { bg: 'rgba(239, 68, 68, 0.2)', text: '#f87171' },
  };

  return (
    <div className="video-transport" role="region" aria-label="Video Transport">
      {/* 1. Header: Filename, Status Badge, End Behavior */}
      <div className="video-transport__header">
        <div className="video-transport__title-row">
          <span
            className="video-transport__badge"
            style={{
              backgroundColor: badgeColors[playbackState]?.bg,
              color: badgeColors[playbackState]?.text,
            }}
          >
            ● {playbackState}
          </span>
          <span className="video-transport__title" title={cue.mediaPath}>
            {cue.title || cue.mediaPath?.split(/[/\\]/).pop()}
          </span>
        </div>

        {/* End Behavior Selector */}
        <div className="video-transport__end-behavior" ref={popoverRef}>
          <span className="video-transport__end-label">{t('video.onEnd') || 'On End'}:</span>
          <button
            type="button"
            className="video-transport__end-btn"
            onClick={() => setIsEndBehaviorOpen(!isEndBehaviorOpen)}
            aria-haspopup="true"
            aria-expanded={isEndBehaviorOpen}
          >
            <span>{endBehaviorLabels[currentEndBehavior]}</span>
            <IconChevronDown size={14} />
          </button>

          {isEndBehaviorOpen && (
            <div className="video-transport__popover">
              {(Object.keys(endBehaviorLabels) as VideoEndBehavior[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`video-transport__popover-item ${currentEndBehavior === key ? 'active' : ''}`}
                  onClick={() => setEndBehavior(key)}
                >
                  {endBehaviorLabels[key]}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 2. Timeline / Scrubber */}
      <div className="video-transport__timeline">
        <div
          ref={progressBarRef}
          className="video-transport__progress-track"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onClick={handleClick}
          onMouseLeave={handleMouseLeave}
          style={{ touchAction: 'none' }}
        >
          {/* Buffer Bar */}
          <div
            className="video-transport__buffer-bar"
            style={{ width: `${Math.min(100, bufferPercent)}%` }}
          />
          {/* Played Progress Bar */}
          <div
            className="video-transport__progress-fill"
            style={{ width: `${Math.min(100, progressPercent)}%` }}
          />
          {/* Drag Thumb Handle */}
          <div
            className="video-transport__progress-handle"
            style={{ left: `${Math.min(100, progressPercent)}%` }}
          />

          {/* Hover Time Tooltip */}
          {(hoverTime !== null || isScrubbing) && (
            <div
              className="video-transport__hover-tooltip"
              style={{ left: `${isScrubbing ? (effectiveTime / duration) * 100 : hoverPosition}%` }}
            >
              {formatTime(isScrubbing ? scrubTime : hoverTime!)}
            </div>
          )}
        </div>

        {/* Technical Timestamps */}
        <div className="video-transport__time-labels" dir="ltr">
          <span className="video-transport__time-current">{formatTime(effectiveTime)}</span>
          <span className="video-transport__time-split">/</span>
          <span className="video-transport__time-total">{formatTime(duration)}</span>
          <span className="video-transport__time-remaining">(-{formatTime(remainingTime)})</span>
        </div>
      </div>

      {/* 3. Transport Controls & Volume */}
      <div className="video-transport__controls">
        <div className="video-transport__buttons">
          {/* Restart Button */}
          <button
            type="button"
            className="btn btn--icon video-transport__btn"
            onClick={handleRestart}
            title={t('video.restart') || 'Restart from beginning'}
          >
            <IconRestart size={17} />
          </button>

          {/* Stop Button */}
          <button
            type="button"
            className="btn btn--icon video-transport__btn"
            onClick={handleStop}
            title={t('common.stop') || 'Stop'}
          >
            <IconStop size={17} />
          </button>

          {/* Large Primary Play / Pause Button */}
          <button
            type="button"
            className={`btn video-transport__btn--play ${isPlaying ? 'playing' : ''}`}
            onClick={togglePlayPause}
            title={isPlaying ? t('common.pause') || 'Pause (Space)' : t('common.play') || 'Play (Space)'}
          >
            {isPlaying ? <IconPause size={22} /> : <IconPlay size={22} />}
          </button>

          {/* Loop Toggle */}
          <button
            type="button"
            className={`btn btn--icon video-transport__btn ${isLoop ? 'active' : ''}`}
            onClick={toggleLoop}
            title={t('video.loop') || 'Loop Video'}
          >
            <IconRepeat size={16} />
          </button>
        </div>

        {/* Volume & Mute */}
        <div className="video-transport__volume-section">
          <button
            type="button"
            className="btn btn--icon video-transport__btn"
            onClick={toggleMute}
            title={isMuted ? t('common.unmute') || 'Unmute' : t('common.mute') || 'Mute'}
          >
            {isMuted || volume === 0 ? (
              <IconVolumeX size={17} color="var(--error, #ef4444)" />
            ) : volume < 0.5 ? (
              <IconVolume1 size={17} />
            ) : (
              <IconVolume2 size={17} />
            )}
          </button>

          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={isMuted ? 0 : volume}
            onChange={handleVolumeChange}
            className="video-transport__volume-slider"
            aria-label="Video Volume"
          />

          <span className="video-transport__volume-percent" dir="ltr">
            {isMuted ? '0%' : `${Math.round(volume * 100)}%`}
          </span>
        </div>
      </div>

      {/* 4. Cue Settings Toolbar (Preview Mode Only) */}
      {!isLive && (
        <div
          style={{
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: 8,
            marginTop: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
            fontSize: 11,
          }}
        >
          {/* Transition Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }} ref={transitionRef}>
            <span style={{ color: 'var(--text-muted)' }}>Transition:</span>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => setIsTransitionOpen(!isTransitionOpen)}
              style={{ padding: '2px 8px', height: 24, fontSize: 11, display: 'flex', alignItems: 'center', gap: 4 }}
            >
              <span>{cue.transition ? cue.transition.toUpperCase() : 'CUT'}</span>
              <IconChevronDown size={11} />
            </button>

            {isTransitionOpen && (
              <div
                style={{
                  position: 'absolute',
                  bottom: '100%',
                  left: 0,
                  marginBottom: 4,
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  boxShadow: 'var(--shadow-lg)',
                  padding: '4px 0',
                  zIndex: 200,
                  minWidth: 120,
                }}
              >
                {(['cut', 'fade', 'crossfade', 'slide', 'push', 'wipe', 'zoom'] as const).map((tr) => (
                  <div
                    key={tr}
                    onClick={() => {
                      updateCue(cue.id, { transition: tr });
                      setIsTransitionOpen(false);
                    }}
                    className="menu-item-hover"
                    style={{
                      padding: '4px 12px',
                      cursor: 'pointer',
                      fontSize: 11,
                      fontWeight: (cue.transition || 'cut') === tr ? 700 : 400,
                      color: (cue.transition || 'cut') === tr ? 'var(--accent)' : 'var(--text-primary)',
                    }}
                  >
                    {tr.toUpperCase()}
                  </div>
                ))}
              </div>
            )}

            {/* Transition Duration (if not Cut) */}
            {cue.transition && cue.transition !== 'cut' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {[300, 500, 1000, 2000].map((ms) => (
                  <button
                    key={ms}
                    type="button"
                    className="btn btn--sm"
                    onClick={() => updateCue(cue.id, { transitionDuration: ms })}
                    style={{
                      padding: '2px 5px',
                      height: 22,
                      fontSize: 10,
                      backgroundColor: (cue.transitionDuration || 300) === ms ? 'var(--accent)' : 'var(--bg-surface)',
                      color: (cue.transitionDuration || 300) === ms ? '#ffffff' : 'var(--text-secondary)',
                      border: '1px solid var(--border)',
                      borderRadius: 3,
                    }}
                  >
                    {ms >= 1000 ? `${ms / 1000}s` : `${ms}ms`}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Follow Action Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }} ref={followActionRef}>
            <span style={{ color: 'var(--text-muted)' }}>Follow Action:</span>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => setIsFollowActionOpen(!isFollowActionOpen)}
              style={{
                padding: '2px 8px',
                height: 24,
                fontSize: 11,
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                backgroundColor: cue.followAction?.action && cue.followAction.action !== 'none' ? 'rgba(168, 85, 247, 0.15)' : 'var(--bg-surface)',
                color: cue.followAction?.action && cue.followAction.action !== 'none' ? '#c084fc' : 'var(--text-primary)',
              }}
            >
              <span>{cue.followAction?.action ? cue.followAction.action : 'None'}</span>
              <IconChevronDown size={11} />
            </button>

            {isFollowActionOpen && (
              <div
                style={{
                  position: 'absolute',
                  bottom: '100%',
                  right: 0,
                  marginBottom: 4,
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  boxShadow: 'var(--shadow-lg)',
                  padding: '4px 0',
                  zIndex: 200,
                  minWidth: 140,
                }}
              >
                {(['none', 'next', 'black', 'default-image'] as const).map((act) => (
                  <div
                    key={act}
                    onClick={() => {
                      updateCue(cue.id, {
                        followAction: act === 'none' ? undefined : { action: act, delayMs: 0 },
                      });
                      setIsFollowActionOpen(false);
                    }}
                    className="menu-item-hover"
                    style={{
                      padding: '4px 12px',
                      cursor: 'pointer',
                      fontSize: 11,
                      fontWeight: (cue.followAction?.action || 'none') === act ? 700 : 400,
                      color: (cue.followAction?.action || 'none') === act ? 'var(--accent)' : 'var(--text-primary)',
                    }}
                  >
                    {act === 'none' ? 'None' : act === 'next' ? 'Next Cue' : act === 'black' ? 'Go Black' : 'Default Image'}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default VideoTransport;
