// src/renderer/src/components/CueRenderer.tsx — Unified media renderer for Preview, Live & Output
import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { Cue, CueType, ImageFitMode, TextConfig, MediaDiagnosticResult } from '@shared/types';
import { resolveMediaSource, mapImageFitToCss } from '@shared/mediaUrl';
import { decideMonitorSync } from '@shared/videoSync';
import {
  IconEye,
  IconWarning,
  IconError,
  IconImage,
  IconVideo,
  IconAudio,
  IconMusic,
  IconText,
  IconBlackScreen,
  IconPlay,
  IconPause,
  IconStop,
  IconRestart,
  IconVolume2,
  IconVolumeX,
  IconChevronDown,
} from './Icons';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';
import type { BGMTrack } from '@shared/types';

export interface CueRendererProps {
  cue?: Cue | null;
  mode: 'preview' | 'live' | 'output';
  fitMode?: ImageFitMode;
  videoRef?: React.RefObject<HTMLVideoElement>;
  videoPlaying?: boolean;
  videoMuted?: boolean;
  videoControls?: boolean;
  videoLoop?: boolean;
  className?: string;
  style?: React.CSSProperties;
  /**
   * PROGRAM VISUAL monitor only: mirror the audience output video (muted),
   * synced to its reported position and play state. Never set this for the
   * staged/next monitor, which must stay a static preview.
   */
  syncToLiveOutput?: boolean;
  onMediaError?: (error: string) => void;
  onMediaLoaded?: () => void;
  onVideoEnded?: () => void;
}

export const CueRenderer: React.FC<CueRendererProps> = ({
  cue,
  mode,
  fitMode,
  videoRef,
  videoPlaying = true,
  videoMuted = false,
  videoControls,
  videoLoop = false,
  className = '',
  style,
  onMediaError,
  onMediaLoaded,
  onVideoEnded,
  syncToLiveOutput = false,
}) => {
  const { t } = useLocale();
  const [imageLoaded, setImageLoaded] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [diagnostic, setDiagnostic] = useState<MediaDiagnosticResult | null>(null);

  // Reset loading and error state when cue or media path changes
  useEffect(() => {
    setImageLoaded(false);
    setMediaError(null);
    setDiagnostic(null);
  }, [cue?.id, cue?.mediaPath]);

  const handleMediaError = useCallback(
    async (rawPath: string, cueType: CueType) => {
      setMediaError(rawPath);
      if (window.api?.diagnoseMedia) {
        try {
          const res = await window.api.diagnoseMedia(rawPath, cueType);
          setDiagnostic(res);
        } catch {
          setDiagnostic({
            code: 'MEDIA_DECODE_FAILED',
            message: 'Media decode failed',
            path: rawPath,
          });
        }
      }
      onMediaError?.(rawPath);
    },
    [onMediaError]
  );

  const getErrorTitle = () => {
    if (diagnostic) {
      switch (diagnostic.code) {
        case 'FILE_NOT_FOUND':
          return t('common.fileNotFound');
        case 'FILE_NOT_READABLE':
          return t('common.fileNotReadable');
        case 'UNSUPPORTED_FORMAT':
          return t('common.unsupportedFormat');
        case 'URL_RESOLUTION_FAILED':
          return t('common.urlResolutionFailed');
        case 'MEDIA_DECODE_FAILED':
          return t('common.mediaDecodeFailed');
      }
    }
    return t('common.mediaError');
  };

  const internalVideoRef = useRef<HTMLVideoElement | null>(null);
  const monitorVideoRef = videoRef ?? internalVideoRef;
  const isSyncedVideo = syncToLiveOutput && cue?.type === 'video';

  // Mirror the output window's video: it reports position + play state over
  // IPC (throttled while playing, immediately on play/pause/seek/end). The
  // monitor element stays muted, so there is never double audio. When the
  // output window is closed no reports arrive and the monitor simply holds
  // its last frame instead of playing on its own and drifting.
  useEffect(() => {
    if (!isSyncedVideo) return;
    const unsub = window.api?.onVideoTime((currentTime, duration, playing) => {
      const el = monitorVideoRef.current;
      if (!el) return;
      el.muted = true;
      const action = decideMonitorSync(el.currentTime, currentTime, playing, duration);
      if (action.seekTo !== undefined && Math.abs(el.currentTime - action.seekTo) > 0.05) {
        try {
          el.currentTime = action.seekTo;
        } catch {
          // Metadata not loaded yet; the next report will retry the seek.
        }
      }
      if (action.playing && (el.paused || action.seekTo !== undefined)) {
        el.play().catch(() => {});
      } else if (!action.playing && !el.paused) {
        el.pause();
      }
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
    // monitorVideoRef is stable (prop ref or internal ref)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSyncedVideo, cue?.id, cue?.mediaPath]);

  // 1. EMPTY / NO CUE
  if (!cue) {
    if (mode === 'preview') {
      return (
        <div className={`cue-renderer cue-renderer--empty ${className}`} style={style}>
          <IconEye size={36} />
          <div style={{ marginTop: 8 }}>{t('live.nothingNext')}</div>
        </div>
      );
    }
    if (mode === 'live') {
      return (
        <div className={`cue-renderer cue-renderer--empty-compact ${className}`} style={style}>
          <span>{t('live.nothingLive')}</span>
        </div>
      );
    }
    // Output mode is always pitch black
    return <div className={`cue-renderer cue-renderer--black ${className}`} style={style} />;
  }

  // 2. BLACK / BLANK CUE
  if (cue.type === 'black' || cue.type === 'blank') {
    return (
      <div
        className={`cue-renderer cue-renderer--black ${className}`}
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: '#000000',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-muted, #71717a)',
          ...style,
        }}
      >
        {mode !== 'output' && (
          <span style={{ fontSize: mode === 'live' ? 10 : 12, opacity: 0.65, letterSpacing: '0.05em' }}>
            [{t('cueTypes.black')}]
          </span>
        )}
      </div>
    );
  }

  // 3. IMAGE CUE
  if (cue.type === 'image') {
    const formattedUrl = resolveMediaSource(cue.mediaPath);
    const objectFit = mapImageFitToCss(cue.imageFit || fitMode || 'fit');

    // Operator error fallback UI
    if (mediaError && mode !== 'output') {
      return (
        <div
          className={`cue-renderer-error ${className}`}
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#000000',
            color: 'var(--danger, #ef4444)',
            padding: mode === 'live' ? 8 : 20,
            textAlign: 'center',
            ...style,
          }}
        >
          <IconError size={mode === 'live' ? 20 : 32} color="var(--danger, #ef4444)" />
          <div style={{ fontWeight: 600, marginTop: 6, fontSize: mode === 'live' ? 11 : 13 }}>
            {getErrorTitle()}
          </div>
          {mode === 'preview' && (
            <>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-muted, #94a3b8)',
                  marginTop: 4,
                  wordBreak: 'break-all',
                  maxWidth: '90%',
                  fontFamily: 'var(--font-mono, monospace)',
                }}
              >
                {diagnostic?.detail || cue.mediaPath}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary, #cbd5e1)', marginTop: 8 }}>
                {t('common.checkFileExists')}
              </div>
            </>
          )}
        </div>
      );
    }

    return (
      <div
        className={`cue-renderer cue-renderer--image ${className}`}
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: '#000000',
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          ...style,
        }}
      >
        <img
          src={formattedUrl}
          alt={cue.title}
          style={{
            width: '100%',
            height: '100%',
            objectFit,
            opacity: imageLoaded ? 1 : 0,
            transition: 'opacity 0.15s ease-in',
            display: 'block',
          }}
          onLoad={() => {
            setImageLoaded(true);
            setMediaError(null);
            setDiagnostic(null);
            onMediaLoaded?.();
          }}
          onError={() => {
            handleMediaError(cue.mediaPath, 'image');
          }}
          draggable={false}
        />
      </div>
    );
  }

  // 4. VIDEO CUE
  if (cue.type === 'video') {
    const formattedUrl = resolveMediaSource(cue.mediaPath);

    if (mediaError && mode !== 'output') {
      return (
        <div
          className={`cue-renderer-error ${className}`}
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#000000',
            color: 'var(--danger, #ef4444)',
            padding: mode === 'live' ? 8 : 16,
            textAlign: 'center',
            ...style,
          }}
        >
          <IconError size={mode === 'live' ? 20 : 32} color="var(--danger, #ef4444)" />
          <div style={{ fontWeight: 600, marginTop: 6, fontSize: mode === 'live' ? 11 : 13 }}>
            {getErrorTitle()}
          </div>
          {mode === 'preview' && (
            <>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-muted, #94a3b8)',
                  marginTop: 4,
                  wordBreak: 'break-all',
                  maxWidth: '90%',
                  fontFamily: 'var(--font-mono, monospace)',
                }}
              >
                {diagnostic?.detail || cue.mediaPath}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary, #cbd5e1)', marginTop: 8 }}>
                {t('common.checkFileExists')}
              </div>
            </>
          )}
        </div>
      );
    }

    return (
      <div
        className={`cue-renderer cue-renderer--video ${className}`}
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: '#000000',
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          ...style,
        }}
      >
        <video
          ref={monitorVideoRef}
          src={formattedUrl}
          controls={false}
          muted={mode === 'preview' || mode === 'live' || syncToLiveOutput ? true : videoMuted}
          autoPlay={mode === 'output' ? videoPlaying : false}
          loop={cue.loop ?? videoLoop}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            backgroundColor: '#000000',
          }}
          onEnded={onVideoEnded}
          onError={() => {
            handleMediaError(cue.mediaPath, 'video');
          }}
        />
      </div>
    );
  }

  // 5. TEXT / TITLE CARD CUE
  if (cue.type === 'text') {
    const cfg: TextConfig = cue.textConfig || {
      title: cue.title,
      subtitle: '',
      body: '',
      alignment: 'center',
      fontSize: 48,
      textColor: '#ffffff',
      backgroundColor: '#000000',
    };

    // Responsive font scaling according to display mode
    let scale = 1;
    if (mode === 'preview') scale = 0.65;
    if (mode === 'live') scale = 0.28;

    const computedTitleSize = Math.max(11, Math.round(cfg.fontSize * scale));
    const computedSubtitleSize = Math.max(9, Math.round(computedTitleSize * 0.7));
    const computedBodySize = Math.max(8, Math.round(computedTitleSize * 0.5));

    return (
      <div
        className={`cue-renderer cue-renderer--text ${className}`}
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems:
            cfg.alignment === 'center'
              ? 'center'
              : cfg.alignment === 'right'
              ? 'flex-end'
              : 'flex-start',
          textAlign: cfg.alignment,
          backgroundColor: cfg.backgroundColor || '#000000',
          color: cfg.textColor || '#ffffff',
          padding: mode === 'live' ? 8 : mode === 'preview' ? 24 : 48,
          overflow: 'hidden',
          ...style,
        }}
      >
        {cfg.title && (
          <h1
            style={{
              fontSize: computedTitleSize,
              margin: '0 0 8px 0',
              fontWeight: 700,
              lineHeight: 1.25,
            }}
          >
            {cfg.title}
          </h1>
        )}
        {cfg.subtitle && (
          <h2
            style={{
              fontSize: computedSubtitleSize,
              opacity: 0.85,
              margin: '0 0 8px 0',
              fontWeight: 500,
              lineHeight: 1.3,
            }}
          >
            {cfg.subtitle}
          </h2>
        )}
        {cfg.body && mode !== 'live' && (
          <p
            style={{
              fontSize: computedBodySize,
              opacity: 0.75,
              whiteSpace: 'pre-wrap',
              margin: 0,
              lineHeight: 1.4,
            }}
          >
            {cfg.body}
          </p>
        )}
      </div>
    );
  }

  // 6. AUDIO / BGM CUE
  if (cue.type === 'audio' || cue.type === 'bgm') {
    const formattedUrl = resolveMediaSource(cue.mediaPath);

    if (mode === 'output') {
      return <div className={`cue-renderer cue-renderer--black ${className}`} style={style} />;
    }

    if (mode === 'live') {
      return (
        <div
          className={`cue-renderer cue-renderer--audio-compact ${className}`}
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#000000',
            color: 'var(--text-muted, #94a3b8)',
            fontSize: 11,
            padding: 8,
            ...style,
          }}
        >
          <IconMusic size={20} color="var(--accent, #3b82f6)" />
          <div style={{ marginTop: 4, fontWeight: 500 }}>{cue.title}</div>
        </div>
      );
    }

    return (
      <div
        className={`cue-renderer cue-renderer--audio ${className}`}
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#000000',
          color: 'var(--text-primary, #ffffff)',
          padding: 24,
          ...style,
        }}
      >
        <IconMusic size={40} color="var(--accent, #3b82f6)" />
        <div style={{ marginTop: 12, fontSize: 16, fontWeight: 600 }}>{cue.title}</div>
        <div style={{ marginTop: 4, fontSize: 12, color: 'var(--text-muted, #94a3b8)' }}>
          {cue.mediaPath}
        </div>
        {mode === 'preview' ? (
          <AudioPreviewWidget src={formattedUrl} cue={cue} />
        ) : (
          <audio
            src={formattedUrl}
            controls={false}
            autoPlay={mode === 'output'}
            onError={() => {
              handleMediaError(cue.mediaPath, 'audio');
            }}
          />
        )}
      </div>
    );
  }

  return null;
};

const AudioPreviewWidget: React.FC<{ src: string; cue: Cue }> = ({ src, cue }) => {
  const { t } = useLocale();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMetadataLoaded, setIsMetadataLoaded] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(true); // Preview audio is muted by default for venue safety
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPosition, setHoverPosition] = useState<number>(0);

  const addBGMTrack = useStore((s) => s.addBGMTrack);
  const setBGMState = useStore((s) => s.setBGMState);
  const updateCue = useStore((s) => s.updateCue);
  const bgm = useStore((s) => s.bgm);

  const [isVisualBehaviorOpen, setIsVisualBehaviorOpen] = useState(false);
  const [isFollowActionOpen, setIsFollowActionOpen] = useState(false);

  const isDraggingRef = useRef(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setIsMetadataLoaded(false);
    setCurrentTime(0);
    setIsPlaying(false);

    const handleTimeUpdate = () => {
      if (isDraggingRef.current) return;
      if (Number.isFinite(audio.currentTime)) {
        setCurrentTime(audio.currentTime);
      }
    };
    const handleLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
        setIsMetadataLoaded(true);
      } else {
        setDuration(0);
        setIsMetadataLoaded(false);
      }
    };
    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [src]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleStop = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleRestart = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    audio.play().then(() => setIsPlaying(true)).catch(() => {});
  };

  const applySeekFromClientX = (clientX: number) => {
    if (!progressBarRef.current || !audioRef.current || duration <= 0) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const targetTime = pos * duration;
    try {
      audioRef.current.currentTime = targetTime;
    } catch (err) {
      console.warn('Audio seek set error:', err);
    }
    setCurrentTime(targetTime);
  };

  const handleSeekMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isMetadataLoaded || duration <= 0) return;
    isDraggingRef.current = true;
    applySeekFromClientX(e.clientX);

    const handleWindowMouseMove = (moveEvent: MouseEvent) => {
      if (isDraggingRef.current) {
        applySeekFromClientX(moveEvent.clientX);
      }
    };

    const handleWindowMouseUp = (upEvent: MouseEvent) => {
      if (isDraggingRef.current) {
        applySeekFromClientX(upEvent.clientX);
        isDraggingRef.current = false;
      }
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressBarRef.current || !isMetadataLoaded || duration <= 0) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPosition(pos * 100);
    setHoverTime(pos * duration);
  };

  const handleMouseLeave = () => setHoverTime(null);

  const formatSecs = (sec: number) => {
    if (!Number.isFinite(sec) || isNaN(sec) || sec < 0) return '--:--';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleSendToBGM = () => {
    const existingIndex = bgm.tracks.findIndex((t: BGMTrack) => t.path === cue.mediaPath);
    if (existingIndex >= 0) {
      setBGMState({ currentIndex: existingIndex, playing: true });
    } else {
      const newTrack = {
        id: `cue-track-${cue.id}-${Date.now()}`,
        title: cue.title,
        path: cue.mediaPath,
        duration: cue.duration || duration || 0,
      };
      addBGMTrack(newTrack);
      setBGMState({ currentIndex: bgm.tracks.length, playing: true });
    }
  };

  const progressPercent = isMetadataLoaded && duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div
      style={{
        marginTop: 20,
        width: '90%',
        maxWidth: 480,
        backgroundColor: 'var(--bg-surface, #1e293b)',
        border: '1px solid var(--border, #334155)',
        borderRadius: 'var(--radius, 8px)',
        padding: '16px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.3)',
      }}
    >
      <audio
        ref={audioRef}
        src={src}
        controls={false}
        muted={muted}
        onVolumeChange={() => {
          if (audioRef.current) {
            setVolume(audioRef.current.volume);
            setMuted(audioRef.current.muted);
          }
        }}
      />

      {/* Top Header: Safe Monitoring Badge & Route to BGM button */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.06em',
              padding: '2px 6px',
              borderRadius: 3,
              backgroundColor: muted ? 'rgba(239, 68, 68, 0.15)' : 'rgba(34, 197, 94, 0.15)',
              color: muted ? '#f87171' : '#4ade80',
            }}
          >
            {muted ? '● PREVIEW MUTED (VENUE SAFE)' : '● PREVIEW MONITOR ACTIVE'}
          </span>
        </div>

        <button
          type="button"
          className="btn btn--sm"
          onClick={handleSendToBGM}
          style={{ fontSize: 11, padding: '3px 10px', fontWeight: 600 }}
          title="Send track into Program Background Music Deck"
        >
          <IconMusic size={13} />
          <span>Send to BGM Deck</span>
        </button>
      </div>

      {/* Custom Scrubber Track */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div
          ref={progressBarRef}
          onMouseDown={handleSeekMouseDown}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          style={{
            position: 'relative',
            width: '100%',
            height: 7,
            backgroundColor: 'var(--bg-secondary, #0f172a)',
            border: '1px solid var(--border, #334155)',
            borderRadius: 4,
            cursor: isMetadataLoaded ? 'pointer' : 'not-allowed',
            overflow: 'visible',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              height: '100%',
              width: `${Math.min(100, Math.max(0, progressPercent))}%`,
              backgroundColor: 'var(--accent, #3b82f6)',
              borderRadius: 3,
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: `${Math.min(100, Math.max(0, progressPercent))}%`,
              transform: 'translate(-50%, -50%)',
              width: 12,
              height: 12,
              borderRadius: '50%',
              backgroundColor: '#ffffff',
              border: '2px solid var(--accent, #3b82f6)',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.4)',
              pointerEvents: 'none',
            }}
          />
          {hoverTime !== null && (
            <div
              style={{
                position: 'absolute',
                bottom: 'calc(100% + 6px)',
                left: `${hoverPosition}%`,
                transform: 'translateX(-50%)',
                backgroundColor: 'var(--bg-tertiary, #0f172a)',
                color: 'var(--text-primary, #ffffff)',
                border: '1px solid var(--border, #334155)',
                fontSize: 10,
                fontFamily: 'monospace',
                padding: '2px 5px',
                borderRadius: 3,
                pointerEvents: 'none',
                whiteSpace: 'nowrap',
                zIndex: 10,
              }}
            >
              {formatSecs(hoverTime)}
            </div>
          )}
        </div>

        {/* Time labels: current vs total */}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontFamily: 'monospace', color: 'var(--text-secondary, #94a3b8)' }}>
          <span>{formatSecs(currentTime)}</span>
          <span>{isMetadataLoaded ? formatSecs(duration) : '--:--'}</span>
        </div>
      </div>

      {/* Control Surface matching VideoTransport standard */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="btn btn--icon"
            onClick={handleRestart}
            style={{
              width: 32,
              height: 32,
              borderRadius: 'var(--radius-sm, 6px)',
              backgroundColor: 'var(--bg-secondary, #0f172a)',
              border: '1px solid var(--border, #334155)',
              color: 'var(--text-secondary, #cbd5e1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            title="Restart from beginning"
          >
            <IconRestart size={15} />
          </button>
          <button
            type="button"
            className="btn btn--icon"
            onClick={togglePlay}
            style={{
              width: 40,
              height: 34,
              borderRadius: 'var(--radius, 6px)',
              backgroundColor: 'var(--accent, #3b82f6)',
              border: 'none',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              boxShadow: '0 2px 6px rgba(59, 130, 246, 0.35)',
            }}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <IconPause size={17} /> : <IconPlay size={17} />}
          </button>
          <button
            type="button"
            className="btn btn--icon"
            onClick={handleStop}
            style={{
              width: 32,
              height: 32,
              borderRadius: 'var(--radius-sm, 6px)',
              backgroundColor: 'var(--bg-secondary, #0f172a)',
              border: '1px solid var(--border, #334155)',
              color: 'var(--text-secondary, #cbd5e1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            title="Stop"
          >
            <IconStop size={15} />
          </button>
        </div>

        {/* Private Preview Volume controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn btn--icon"
            onClick={() => {
              if (audioRef.current) {
                audioRef.current.muted = !muted;
                setMuted(!muted);
              }
            }}
            style={{
              background: 'none',
              border: 'none',
              color: muted ? '#f87171' : 'var(--text-muted, #94a3b8)',
              cursor: 'pointer',
              padding: 4,
            }}
            title={muted ? 'Unmute Preview Monitor' : 'Mute Preview Monitor'}
          >
            {muted ? <IconVolumeX size={16} /> : <IconVolume2 size={16} />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => {
              const val = Number(e.target.value);
              setVolume(val);
              setMuted(false);
              if (audioRef.current) {
                audioRef.current.volume = val;
                audioRef.current.muted = false;
              }
            }}
            style={{ width: 75, height: 4, cursor: 'pointer', accentColor: 'var(--accent, #3b82f6)' }}
            title="Preview Volume"
          />
          <span style={{ fontSize: 10, fontFamily: 'monospace', color: 'var(--text-muted, #94a3b8)', width: 28 }}>
            {muted ? '0%' : `${Math.round(volume * 100)}%`}
          </span>
        </div>
      </div>

      {/* Audio Visual Behavior & Follow Action Settings Toolbar */}
      <div
        style={{
          borderTop: '1px solid var(--border, #334155)',
          paddingTop: 10,
          marginTop: 4,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
          fontSize: 11,
        }}
      >
        {/* Visual Behavior Popover */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }}>
          <span style={{ color: 'var(--text-muted, #94a3b8)', fontSize: 11 }}>Output Visual:</span>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => setIsVisualBehaviorOpen(!isVisualBehaviorOpen)}
            style={{
              padding: '2px 8px',
              height: 24,
              fontSize: 11,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              backgroundColor: 'var(--bg-secondary, #0f172a)',
              border: '1px solid var(--border, #334155)',
              color: 'var(--text-primary, #ffffff)',
            }}
          >
            <span>
              {cue.audioVisualBehavior === 'black'
                ? 'Black'
                : cue.audioVisualBehavior === 'return-default'
                ? 'Default Image'
                : 'Keep Visual (Default)'}
            </span>
            <IconChevronDown size={11} />
          </button>

          {isVisualBehaviorOpen && (
            <div
              style={{
                position: 'absolute',
                bottom: '100%',
                left: 0,
                marginBottom: 4,
                backgroundColor: 'var(--bg-secondary, #0f172a)',
                border: '1px solid var(--border, #334155)',
                borderRadius: 'var(--radius, 6px)',
                boxShadow: 'var(--shadow-lg, 0 10px 15px -3px rgba(0,0,0,0.5))',
                padding: '4px 0',
                zIndex: 200,
                minWidth: 160,
              }}
            >
              {[
                { id: 'keep', label: 'Keep Current Visual' },
                { id: 'return-default', label: 'Default Image' },
                { id: 'black', label: 'Black Screen' },
              ].map((opt) => (
                <div
                  key={opt.id}
                  onClick={() => {
                    updateCue(cue.id, { audioVisualBehavior: opt.id as any });
                    setIsVisualBehaviorOpen(false);
                  }}
                  className="menu-item-hover"
                  style={{
                    padding: '6px 12px',
                    cursor: 'pointer',
                    fontSize: 11,
                    fontWeight: (cue.audioVisualBehavior || 'keep') === opt.id ? 700 : 400,
                    color: (cue.audioVisualBehavior || 'keep') === opt.id ? 'var(--accent, #3b82f6)' : 'var(--text-primary, #ffffff)',
                  }}
                >
                  {opt.label}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Audio Follow Action Popover */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }}>
          <span style={{ color: 'var(--text-muted, #94a3b8)', fontSize: 11 }}>Follow Action:</span>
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
              backgroundColor: cue.followAction?.action && cue.followAction.action !== 'none' ? 'rgba(168, 85, 247, 0.15)' : 'var(--bg-secondary, #0f172a)',
              color: cue.followAction?.action && cue.followAction.action !== 'none' ? '#c084fc' : 'var(--text-primary, #ffffff)',
              border: '1px solid var(--border, #334155)',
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
                backgroundColor: 'var(--bg-secondary, #0f172a)',
                border: '1px solid var(--border, #334155)',
                borderRadius: 'var(--radius, 6px)',
                boxShadow: 'var(--shadow-lg, 0 10px 15px -3px rgba(0,0,0,0.5))',
                padding: '4px 0',
                zIndex: 200,
                minWidth: 140,
              }}
            >
              {(['none', 'next', 'black', 'default-image', 'resume-bgm'] as const).map((act) => (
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
                    padding: '6px 12px',
                    cursor: 'pointer',
                    fontSize: 11,
                    fontWeight: (cue.followAction?.action || 'none') === act ? 700 : 400,
                    color: (cue.followAction?.action || 'none') === act ? 'var(--accent, #3b82f6)' : 'var(--text-primary, #ffffff)',
                  }}
                >
                  {act === 'none' ? 'None' : act === 'next' ? 'Next Cue' : act === 'black' ? 'Go Black' : act === 'default-image' ? 'Default Image' : 'Resume BGM'}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CueRenderer;
