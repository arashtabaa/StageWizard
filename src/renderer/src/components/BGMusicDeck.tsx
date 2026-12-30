// src/renderer/src/components/BGMusicDeck.tsx — Professional Live-Event BGM Deck with Playlist Queue
import React, { useRef, useState, useEffect } from 'react';
import {
  IconPlay,
  IconPause,
  IconStop,
  IconRestart,
  IconSkipBack,
  IconSkipForward,
  IconVolume2,
  IconVolume1,
  IconVolumeX,
  IconRepeat,
  IconRepeat1,
  IconShuffle,
  IconListMusic,
  IconMusic,
  IconAddCue,
  IconTrash,
  IconX,
  IconChevronDown,
  IconChevronUp,
  IconArrowUp,
  IconArrowDown,
  IconMoreHorizontal,
} from './Icons';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';
import { BGMTrack } from '@shared/types';
import { resolveMediaSource } from '@shared/mediaUrl';

export const BGMusicDeck: React.FC = () => {
  const { t } = useLocale();
  const bgm = useStore((s) => s.bgm);
  const setBGMState = useStore((s) => s.setBGMState);
  const addBGMTrack = useStore((s) => s.addBGMTrack);
  const removeBGMTrack = useStore((s) => s.removeBGMTrack);
  const reorderBGMTracks = useStore((s) => s.reorderBGMTracks);
  const clearBGMTracks = useStore((s) => s.clearBGMTracks);
  const settings = useStore((s) => s.settings);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  // Fade configuration
  const [fadeDurationMs, setFadeDurationMs] = useState<number>(settings.fadeDuration || 2000);
  const [isFadeMenuOpen, setIsFadeMenuOpen] = useState(false);
  const fadeMenuRef = useRef<HTMLDivElement>(null);
  const [fadeInterval, setFadeInterval] = useState<number | null>(null);
  const [isFading, setIsFading] = useState(false);

  // Playlist drawer / popover state
  const [isPlaylistOpen, setIsPlaylistOpen] = useState(false);
  const playlistDrawerRef = useRef<HTMLDivElement>(null);

  // Scrubber hover state
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPosition, setHoverPosition] = useState<number>(0);

  // Deck container measurement & responsive breakpoint
  const deckRef = useRef<HTMLDivElement>(null);
  const [deckWidth, setDeckWidth] = useState<number>(750);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!deckRef.current) return;
    const update = () => {
      if (deckRef.current) setDeckWidth(deckRef.current.clientWidth);
    };
    update();
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setDeckWidth(entry.contentRect.width);
      }
    });
    ro.observe(deckRef.current);
    return () => ro.disconnect();
  }, []);

  const isCompact = deckWidth < 840;

  // Authoritative track selection:
  // If bgm.currentIndex is valid (0 <= idx < tracks.length), use it.
  // Otherwise if tracks exist, default activeIndex to 0 for display/ready state.
  const hasTracks = bgm.tracks.length > 0;
  const isIndexValid = bgm.currentIndex >= 0 && bgm.currentIndex < bgm.tracks.length;
  const activeIndex = isIndexValid ? bgm.currentIndex : hasTracks ? 0 : -1;
  const currentTrack: BGMTrack | undefined = hasTracks ? bgm.tracks[activeIndex] : undefined;
  const isTrackSelected = hasTracks && currentTrack !== undefined;

  // Initialize and attach audio event listeners
  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    const audio = audioRef.current;

    const onTimeUpdate = () => {
      if (isDraggingRef.current || isScrubbingAudio) return;
      setBGMState({
        elapsed: Math.floor(audio.currentTime),
        remaining: Math.floor(Math.max(0, (audio.duration || 0) - audio.currentTime)),
      });
    };

    const onEnded = () => {
      if (bgm.loopTrack) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      } else if (bgm.shuffle && bgm.tracks.length > 1) {
        let nextIndex = Math.floor(Math.random() * (bgm.tracks.length - 1));
        if (nextIndex >= bgm.currentIndex) nextIndex += 1;
        playTrack(nextIndex);
      } else if (bgm.currentIndex < bgm.tracks.length - 1) {
        playTrack(bgm.currentIndex + 1);
      } else if (bgm.loopPlaylist && bgm.tracks.length > 0) {
        playTrack(0);
      } else {
        setBGMState({ playing: false, elapsed: 0 });
      }
    };

    const onSeeked = () => {
      setBGMState({
        elapsed: Math.floor(audio.currentTime),
        remaining: Math.floor(Math.max(0, (audio.duration || 0) - audio.currentTime)),
      });
    };

    const onError = () => {
      setBGMState({ playing: false, elapsed: 0 });
    };
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('seeked', onSeeked);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('seeked', onSeeked);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [bgm.currentIndex, bgm.tracks, bgm.loopTrack, bgm.loopPlaylist, bgm.shuffle]);

  // Sync playing state between store and HTMLAudioElement
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (bgm.playing) {
      if (audio.paused) {
        audio.play().catch(() => {});
      }
    } else {
      if (!audio.paused) {
        audio.pause();
      }
    }
  }, [bgm.playing, currentTrack]);

  // Sync volume & mute to HTMLAudioElement
  useEffect(() => {
    if (audioRef.current && !isFading) {
      audioRef.current.volume = bgm.muted ? 0 : bgm.volume;
    }
  }, [bgm.volume, bgm.muted, isFading]);

  // Click outside to close menus
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (fadeMenuRef.current && !fadeMenuRef.current.contains(e.target as Node)) {
        setIsFadeMenuOpen(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreMenuOpen(false);
      }
      if (playlistDrawerRef.current && !playlistDrawerRef.current.contains(e.target as Node)) {
        // Only close if not clicking the toggle button
        const target = e.target as HTMLElement;
        if (!target.closest('.bgm-deck__playlist-toggle')) {
          setIsPlaylistOpen(false);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const playTrack = (index: number) => {
    if (index < 0 || index >= bgm.tracks.length) return;
    const track = bgm.tracks[index];
    if (audioRef.current) {
      loadedTrackPathRef.current = track.path;
      audioRef.current.src = resolveMediaSource(track.path);
      audioRef.current.currentTime = 0;
      setBGMState({ currentIndex: index, playing: true, elapsed: 0 });
      audioRef.current.play().catch((err) => {
        console.error('Audio playback error:', err);
        setBGMState({ playing: false });
      });
    }
  };

  const handleTogglePlay = () => {
    if (!audioRef.current) return;
    if (bgm.playing) {
      audioRef.current.pause();
      setBGMState({ playing: false });
    } else {
      if ((bgm.currentIndex === -1 || !currentTrack) && bgm.tracks.length > 0) {
        playTrack(0);
      } else {
        audioRef.current.play().then(() => {
          setBGMState({ playing: true });
        }).catch(() => {});
      }
    }
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setBGMState({ playing: false, elapsed: 0 });
  };

  const handleRestart = () => {
    if (audioRef.current && currentTrack) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().then(() => {
        setBGMState({ playing: true, elapsed: 0 });
      }).catch(() => {});
    } else if (bgm.tracks.length > 0) {
      playTrack(0);
    }
  };

  // Ensure audio element has source loaded for the selected/active track
  const loadedTrackPathRef = useRef<string | null>(null);

  // Ensure audio element has source loaded for the selected/active track
  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    if (currentTrack) {
      if (loadedTrackPathRef.current !== currentTrack.path) {
        loadedTrackPathRef.current = currentTrack.path;
        audioRef.current.src = resolveMediaSource(currentTrack.path);
        if (useStore.getState().bgm.playing) {
          audioRef.current.play().catch(() => setBGMState({ playing: false }));
        }
      }
    } else {
      loadedTrackPathRef.current = null;
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
  }, [currentTrack]);

  const [isDragging, setIsDragging] = useState(false);
  const [isScrubbingAudio, setIsScrubbingAudio] = useState(false);
  const isDraggingRef = useRef(false);

  const getAudioDuration = (): number => {
    if (audioRef.current && Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0) {
      return audioRef.current.duration;
    }
    if (currentTrack?.duration && Number.isFinite(currentTrack.duration) && currentTrack.duration > 0) {
      return currentTrack.duration;
    }
    const sum = bgm.elapsed + bgm.remaining;
    if (Number.isFinite(sum) && sum > 0) {
      return sum;
    }
    return 0;
  };

  const calculateAudioTime = (clientX: number): number => {
    const totalDuration = getAudioDuration();
    if (!progressBarRef.current || !audioRef.current || totalDuration <= 0) return 0;
    const rect = progressBarRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return pos * totalDuration;
  };

  const handleAudioClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const totalDuration = getAudioDuration();
    if (!hasTracks || !audioRef.current || totalDuration <= 0) return;
    const targetTime = calculateAudioTime(e.clientX);
    if (!audioRef.current.src && currentTrack) {
      audioRef.current.src = resolveMediaSource(currentTrack.path);
      loadedTrackPathRef.current = currentTrack.path;
    }
    try {
      audioRef.current.currentTime = targetTime;
    } catch (err) {
      console.warn('Audio click seek error:', err);
    }
    setBGMState({
      elapsed: Math.floor(targetTime),
      remaining: Math.floor(Math.max(0, totalDuration - targetTime)),
    });
  };

  const handleSeekPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const totalDuration = getAudioDuration();
    if (!hasTracks || !audioRef.current || totalDuration <= 0) return;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (_) {}
    isDraggingRef.current = true;
    setIsDragging(true);
    setIsScrubbingAudio(true);

    const targetTime = calculateAudioTime(e.clientX);

    if (!audioRef.current.src && currentTrack) {
      audioRef.current.src = resolveMediaSource(currentTrack.path);
      loadedTrackPathRef.current = currentTrack.path;
    }
    try {
      audioRef.current.currentTime = targetTime;
    } catch (err) {
      console.warn('Audio seek set error:', err);
    }
    setBGMState({
      elapsed: Math.floor(targetTime),
      remaining: Math.floor(Math.max(0, totalDuration - targetTime)),
    });
  };

  const handleSeekPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const totalDuration = getAudioDuration();
    if (!hasTracks || !progressBarRef.current || !audioRef.current || totalDuration <= 0) return;

    const rect = progressBarRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPosition(pos * 100);
    setHoverTime(pos * totalDuration);

    if (isDraggingRef.current) {
      const targetTime = pos * totalDuration;
      try {
        audioRef.current.currentTime = targetTime;
      } catch (err) {
        console.warn('Audio scrub error:', err);
      }
      setBGMState({
        elapsed: Math.floor(targetTime),
        remaining: Math.floor(Math.max(0, totalDuration - targetTime)),
      });
    }
  };

  const handleSeekPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingRef.current) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch (_) {}
      const totalDuration = getAudioDuration();
      const targetTime = calculateAudioTime(e.clientX);
      if (audioRef.current) {
        try {
          audioRef.current.currentTime = targetTime;
        } catch (err) {
          console.warn('Audio final seek error:', err);
        }
      }
      setBGMState({
        elapsed: Math.floor(targetTime),
        remaining: Math.floor(Math.max(0, totalDuration - targetTime)),
      });
      isDraggingRef.current = false;
      setIsDragging(false);
      setIsScrubbingAudio(false);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressBarRef.current || !audioRef.current) return;
    const totalDuration = audioRef.current.duration || (currentTrack?.duration || 0) || (bgm.elapsed + bgm.remaining);
    if (totalDuration <= 0) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPosition(pos * 100);
    setHoverTime(pos * totalDuration);
  };

  const handleMouseLeave = () => setHoverTime(null);

  useEffect(() => {
    return () => {
      if (fadeInterval) clearInterval(fadeInterval);
    };
  }, [fadeInterval]);

  const handleFadeOut = () => {
    if (!audioRef.current || !bgm.playing) return;
    if (fadeInterval) clearInterval(fadeInterval);

    setIsFading(true);
    const stepMs = 50;
    const totalSteps = fadeDurationMs / stepMs;
    const initialVol = bgm.muted ? 0 : bgm.volume;
    const volStep = initialVol / Math.max(1, totalSteps);
    let currentVol = initialVol;

    const interval = window.setInterval(() => {
      currentVol = Math.max(0, currentVol - volStep);
      if (audioRef.current) {
        audioRef.current.volume = currentVol;
      }
      if (currentVol <= 0) {
        clearInterval(interval);
        handleStop();
        if (audioRef.current) {
          audioRef.current.volume = initialVol;
        }
        setIsFading(false);
        setFadeInterval(null);
      }
    }, stepMs);

    setFadeInterval(interval);
  };

  const handleFadeIn = () => {
    if (!audioRef.current || bgm.tracks.length === 0) return;
    if (fadeInterval) clearInterval(fadeInterval);

    // If stopped/paused, start playing
    if (!bgm.playing) {
      if (bgm.currentIndex === -1) {
        playTrack(0);
      } else {
        audioRef.current.play().then(() => setBGMState({ playing: true })).catch(() => {});
      }
    }

    setIsFading(true);
    const targetVol = bgm.muted ? 0 : bgm.volume;
    const stepMs = 50;
    const totalSteps = fadeDurationMs / stepMs;
    const volStep = targetVol / Math.max(1, totalSteps);
    let currentVol = 0;

    if (audioRef.current) {
      audioRef.current.volume = 0;
    }

    const interval = window.setInterval(() => {
      currentVol = Math.min(targetVol, currentVol + volStep);
      if (audioRef.current) {
        audioRef.current.volume = currentVol;
      }
      if (currentVol >= targetVol) {
        clearInterval(interval);
        if (audioRef.current) {
          audioRef.current.volume = targetVol;
        }
        setIsFading(false);
        setFadeInterval(null);
      }
    }, stepMs);

    setFadeInterval(interval);
  };

  const handleAddTrack = async () => {
    try {
      const res = await window.api.showOpenDialog({
        title: 'Add Background Music Tracks',
        filters: [{ name: 'Audio Files', extensions: ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac'] }],
        properties: ['openFile', 'multiSelections'],
      });
      if (res && !res.canceled && res.filePaths) {
        res.filePaths.forEach((filePath) => {
          const parts = filePath.split(/[/\\]/);
          const fileName = parts[parts.length - 1] || 'Music Track';
          addBGMTrack({
            id: `bgm-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
            title: fileName,
            path: filePath,
            duration: 0,
          });
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const [isExpanded, setIsExpanded] = useState<boolean>(() => {
    try {
      return localStorage.getItem('stagewizard_bgm_expanded') === 'true';
    } catch {
      return false;
    }
  });

  const toggleExpanded = () => {
    const next = !isExpanded;
    setIsExpanded(next);
    try {
      localStorage.setItem('stagewizard_bgm_expanded', String(next));
    } catch {}
  };

  const formatTime = (secs: number) => {
    if (!Number.isFinite(secs) || isNaN(secs) || secs < 0) return '--:--';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const audioDuration = audioRef.current?.duration;
  const validDuration = Number.isFinite(audioDuration) && (audioDuration || 0) > 0
    ? (audioDuration as number)
    : Number.isFinite(bgm.elapsed + bgm.remaining) && (bgm.elapsed + bgm.remaining) > 0
    ? bgm.elapsed + bgm.remaining
    : 0;
  const progressPercent = validDuration > 0 ? (bgm.elapsed / validDuration) * 100 : 0;

  // Empty BGM state (compact strip when no audio loaded)
  if (bgm.tracks.length === 0) {
    return (
      <div
        ref={deckRef}
        className={`bgm-deck bgm-deck--empty ${isCompact ? 'is-compact' : ''}`}
        role="region"
        aria-label={t('bgm.title') || 'Background Music'}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 28, height: 28, borderRadius: 'var(--radius-sm, 4px)', backgroundColor: 'var(--bg-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
            <IconMusic size={16} />
          </div>
          <div>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
              {t('bgm.title') || 'Background Music'}:
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 6 }}>
              {t('bgm.noTracks') || 'No background music loaded'}
            </span>
          </div>
        </div>

        <button
          type="button"
          className="btn btn--sm btn--primary"
          onClick={handleAddTrack}
          style={{ fontSize: 11, padding: '4px 12px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <IconAddCue size={14} />
          <span>{t('bgm.addTrack') || 'Add Audio'}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      ref={deckRef}
      className={`bgm-deck ${isCompact ? 'is-compact' : ''} ${isExpanded ? 'bgm-deck--expanded' : 'bgm-deck--compact'}`}
      role="region"
      aria-label={t('bgm.title') || 'Background Music'}
    >
      {/* ─── COLUMN 1: LEFT (Track Title & Playlist Drawer Toggle) ─── */}
      <div className="bgm-deck__left">
        {/* Playlist Drawer Toggle Button */}
        <button
          type="button"
          className={`btn btn--icon bgm-deck__playlist-toggle ${isPlaylistOpen ? 'active' : ''}`}
          onClick={() => setIsPlaylistOpen(!isPlaylistOpen)}
          title={t('bgm.playlist') || 'View Playlist / Queue'}
          aria-label={t('bgm.playlist') || 'View Playlist / Queue'}
        >
          <IconListMusic size={16} />
          {hasTracks && (
            <span className="bgm-deck__badge">{bgm.tracks.length}</span>
          )}
        </button>

        <div className="bgm-deck__track-meta">
          <div className="bgm-deck__title" title={currentTrack ? currentTrack.title : (t('bgm.noTrackSelected') || 'Select a track')}>
            {currentTrack
              ? currentTrack.title
              : hasTracks
              ? (bgm.tracks.length === 1 ? (t('bgm.oneTrackInQueue') || '1 track in queue') : `${bgm.tracks.length} ${t('bgm.tracksInQueue') || 'tracks in queue'}`)
              : (t('bgm.noTracks') || 'No background music')}
          </div>
          <div className="bgm-deck__track-sub">
            {currentTrack ? (
              <span>
                Track {activeIndex + 1} of {bgm.tracks.length}
              </span>
            ) : hasTracks ? (
              <span>
                {bgm.tracks.length === 1 ? (t('bgm.oneTrackInQueue') || '1 track in queue') : `${bgm.tracks.length} ${t('bgm.tracksInQueue') || 'tracks in queue'}`}
              </span>
            ) : (
              <span style={{ color: 'var(--text-muted)' }}>Playlist empty</span>
            )}
          </div>
        </div>
      </div>

      {/* ─── COLUMN 2: CENTER (Transport Controls & Seek Timeline) ─── */}
      <div className="bgm-deck__center">
        {/* Primary Transport Controls Row */}
        <div className="bgm-deck__controls">
          <button
            type="button"
            className="btn btn--icon bgm-deck__btn bgm-deck__btn--secondary"
            onClick={() => playTrack(activeIndex - 1)}
            disabled={!hasTracks || activeIndex <= 0}
            title={t('menu.previousCue') || 'Previous Track'}
            aria-label="Previous Track"
          >
            <IconSkipBack size={16} />
          </button>

          <button
            type="button"
            className="btn btn--icon bgm-deck__btn bgm-deck__btn--secondary"
            onClick={handleRestart}
            disabled={!hasTracks}
            title="Restart Track (Home)"
            aria-label="Restart Track"
          >
            <IconRestart size={16} />
          </button>

          <button
            type="button"
            className={`btn bgm-deck__btn--play ${bgm.playing ? 'playing' : ''}`}
            onClick={handleTogglePlay}
            disabled={!hasTracks}
            title={bgm.playing ? t('common.pause') || 'Pause' : t('common.play') || 'Play'}
            aria-label={bgm.playing ? 'Pause' : 'Play'}
          >
            {bgm.playing ? <IconPause size={20} /> : <IconPlay size={20} />}
          </button>

          <button
            type="button"
            className="btn btn--icon bgm-deck__btn bgm-deck__btn--secondary"
            onClick={handleStop}
            disabled={!hasTracks}
            title={t('common.stop') || 'Stop'}
            aria-label="Stop"
          >
            <IconStop size={16} />
          </button>

          <button
            type="button"
            className="btn btn--icon bgm-deck__btn bgm-deck__btn--secondary"
            onClick={() => playTrack(activeIndex + 1)}
            disabled={!hasTracks || activeIndex >= bgm.tracks.length - 1}
            title={t('menu.nextCue') || 'Next Track'}
            aria-label="Next Track"
          >
            <IconSkipForward size={16} />
          </button>
        </div>

        {/* Custom BGM Seekbar */}
        <div className="bgm-deck__timeline">
          <span className="bgm-deck__time-label" dir="ltr">
            {hasTracks ? formatTime(bgm.elapsed) : '--:--'}
          </span>

          <div
            ref={progressBarRef}
            className="bgm-deck__progress-track"
            onPointerDown={hasTracks ? handleSeekPointerDown : undefined}
            onPointerMove={hasTracks ? handleSeekPointerMove : undefined}
            onPointerUp={hasTracks ? handleSeekPointerUp : undefined}
            onPointerCancel={hasTracks ? handleSeekPointerUp : undefined}
            onClick={hasTracks ? handleAudioClick : undefined}
            onMouseLeave={handleMouseLeave}
            style={{ cursor: hasTracks ? 'pointer' : 'default', opacity: hasTracks ? 1 : 0.4, touchAction: 'none' }}
          >
            <div
              className="bgm-deck__progress-fill"
              style={{ width: `${Math.min(100, progressPercent)}%` }}
            />
            {hasTracks && (
              <div
                className="bgm-deck__progress-handle"
                style={{ left: `${Math.min(100, progressPercent)}%` }}
              />
            )}
            {hoverTime !== null && hasTracks && (
              <div
                className="bgm-deck__hover-tooltip"
                style={{ left: `${hoverPosition}%` }}
              >
                {formatTime(hoverTime)}
              </div>
            )}
          </div>

          <span className="bgm-deck__time-label bgm-deck__time-remaining" dir="ltr">
            {hasTracks ? `-${formatTime(bgm.remaining)}` : '--:--'}
          </span>
        </div>
      </div>

      {/* ─── COLUMN 3: RIGHT (Volume, Secondary Controls & More Popover) ─── */}
      <div className="bgm-deck__right">
        {/* Basic Volume & Mute (Always visible) */}
        <div className="bgm-deck__volume-group">
          <button
            type="button"
            className="btn btn--icon bgm-deck__btn"
            onClick={() => setBGMState({ muted: !bgm.muted })}
            title={bgm.muted ? t('common.unmute') || 'Unmute' : t('common.mute') || 'Mute'}
            aria-label="Toggle Mute"
          >
            {bgm.muted || bgm.volume === 0 ? (
              <IconVolumeX size={16} color="var(--error, #ef4444)" />
            ) : bgm.volume < 0.5 ? (
              <IconVolume1 size={16} />
            ) : (
              <IconVolume2 size={16} />
            )}
          </button>

          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={bgm.muted ? 0 : bgm.volume}
            onChange={(e) => setBGMState({ volume: Number(e.target.value), muted: false })}
            className="bgm-deck__volume-slider"
            aria-label="BGM Volume"
          />

          <span className="bgm-deck__volume-text" dir="ltr">
            {bgm.muted ? '0%' : `${Math.round(bgm.volume * 100)}%`}
          </span>
        </div>

        {/* Extra controls (Fade, Repeat, Shuffle, Add) — displayed inline on wide decks */}
        <div className="bgm-deck__extra-controls">
          {/* Repeat Mode */}
          <button
            type="button"
            className={`btn btn--icon bgm-deck__btn ${bgm.loopTrack || bgm.loopPlaylist ? 'active' : ''}`}
            onClick={() => {
              if (!bgm.loopTrack && !bgm.loopPlaylist) {
                setBGMState({ loopTrack: true, loopPlaylist: false });
              } else if (bgm.loopTrack) {
                setBGMState({ loopTrack: false, loopPlaylist: true });
              } else {
                setBGMState({ loopTrack: false, loopPlaylist: false });
              }
            }}
            disabled={!hasTracks}
            title={
              bgm.loopTrack
                ? 'Repeat: One Track'
                : bgm.loopPlaylist
                ? 'Repeat: Entire Playlist'
                : 'Repeat: Off'
            }
            aria-label="Repeat Mode"
          >
            {bgm.loopTrack ? <IconRepeat1 size={15} /> : <IconRepeat size={15} />}
          </button>

          {/* Shuffle */}
          <button
            type="button"
            className={`btn btn--icon bgm-deck__btn ${bgm.shuffle ? 'active' : ''}`}
            onClick={() => setBGMState({ shuffle: !bgm.shuffle })}
            disabled={!hasTracks}
            title={t('bgm.shuffle') || 'Shuffle Playlist'}
            aria-label="Shuffle Playlist"
          >
            <IconShuffle size={15} />
          </button>

          {/* Fade In Button */}
          <button
            type="button"
            className="btn bgm-deck__fadein-btn"
            onClick={handleFadeIn}
            disabled={!hasTracks || isFading}
            title={`Fade In (${fadeDurationMs / 1000}s)`}
            aria-label="Fade In"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border)',
              color: 'var(--text-primary)',
              fontSize: 11,
              fontWeight: 600,
              padding: '4px 8px',
              borderRadius: 'var(--radius-sm)',
              cursor: hasTracks && !isFading ? 'pointer' : 'not-allowed',
              opacity: hasTracks && !isFading ? 1 : 0.4,
            }}
          >
            {isFading && !bgm.playing ? 'Fading...' : t('bgm.fadeIn') || 'Fade In'}
          </button>

          {/* Fade Out with Duration Popover */}
          <div className="bgm-deck__fade-group" ref={fadeMenuRef}>
            <button
              type="button"
              className="btn bgm-deck__fadeout-btn"
              onClick={handleFadeOut}
              disabled={!bgm.playing || isFading}
              title={`Fade Out (${fadeDurationMs / 1000}s)`}
              aria-label="Fade Out"
            >
              {isFading && bgm.playing ? 'Fading...' : t('bgm.fadeOut') || 'Fade Out'}
            </button>
            <button
              type="button"
              className="btn btn--icon bgm-deck__fade-toggle"
              onClick={() => setIsFadeMenuOpen(!isFadeMenuOpen)}
              title="Fade Duration"
              aria-label="Fade Duration"
            >
              <IconChevronDown size={12} />
            </button>

            {isFadeMenuOpen && (
              <div className="bgm-deck__fade-popover">
                <div className="bgm-deck__fade-title">Fade Duration</div>
                {[500, 1000, 2000, 3000, 5000].map((ms) => (
                  <button
                    key={ms}
                    type="button"
                    className={`bgm-deck__popover-item ${fadeDurationMs === ms ? 'active' : ''}`}
                    onClick={() => {
                      setFadeDurationMs(ms);
                      setIsFadeMenuOpen(false);
                    }}
                  >
                    {ms / 1000}s
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Add Audio Track Button */}
          <button
            type="button"
            className="btn btn--icon bgm-deck__btn"
            onClick={handleAddTrack}
            title={t('bgm.addTracks') || 'Add Audio Tracks'}
            aria-label="Add Audio Tracks"
          >
            <IconAddCue size={16} />
          </button>
        </div>

        {/* Themed "More" popover container for compact decks */}
        <div className="bgm-deck__more-container" ref={moreMenuRef}>
          <button
            type="button"
            className={`btn btn--icon bgm-deck__btn bgm-deck__more-toggle ${isMoreMenuOpen ? 'active' : ''}`}
            onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
            title="More Audio Options"
            aria-label="More Audio Options"
          >
            <IconMoreHorizontal size={16} />
          </button>

          {isMoreMenuOpen && (
            <div className="bgm-deck__more-popover">
              <div className="bgm-deck__more-header">
                <span>More Audio Controls</span>
              </div>

              {/* Fade Action Buttons in Popover */}
              <div className="bgm-deck__more-section">
                <div className="bgm-deck__more-section-title">Fade Controls</div>
                <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => {
                      handleFadeIn();
                      setIsMoreMenuOpen(false);
                    }}
                    disabled={!hasTracks || isFading}
                    style={{
                      flex: 1,
                      padding: '4px 8px',
                      fontSize: 11,
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    {isFading && !bgm.playing ? 'Fading...' : t('bgm.fadeIn') || 'Fade In'}
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => {
                      handleFadeOut();
                      setIsMoreMenuOpen(false);
                    }}
                    disabled={!bgm.playing || isFading}
                    style={{
                      flex: 1,
                      padding: '4px 8px',
                      fontSize: 11,
                      backgroundColor: 'var(--warning)',
                      color: '#000',
                      fontWeight: 700,
                      border: 'none',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    {isFading && bgm.playing ? 'Fading...' : t('bgm.fadeOut') || 'Fade Out'}
                  </button>
                </div>

                {/* Duration options */}
                <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', marginRight: 4 }}>Duration:</span>
                  {[500, 1000, 2000, 3000, 5000].map((ms) => (
                    <button
                      key={ms}
                      type="button"
                      className={`bgm-deck__popover-item ${fadeDurationMs === ms ? 'active' : ''}`}
                      onClick={() => setFadeDurationMs(ms)}
                      style={{ padding: '2px 6px', fontSize: 10, borderRadius: 3 }}
                    >
                      {ms / 1000}s
                    </button>
                  ))}
                </div>
              </div>

              {/* Mode & Queue Actions */}
              <div className="bgm-deck__more-section" style={{ borderTop: '1px solid var(--border)', paddingTop: 8, marginTop: 4 }}>
                <div className="bgm-deck__more-section-title">Playback & Queue</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className={`btn btn--sm bgm-deck__btn ${bgm.loopTrack || bgm.loopPlaylist ? 'active' : ''}`}
                    onClick={() => {
                      if (!bgm.loopTrack && !bgm.loopPlaylist) {
                        setBGMState({ loopTrack: true, loopPlaylist: false });
                      } else if (bgm.loopTrack) {
                        setBGMState({ loopTrack: false, loopPlaylist: true });
                      } else {
                        setBGMState({ loopTrack: false, loopPlaylist: false });
                      }
                    }}
                    disabled={!hasTracks}
                    style={{ flex: 1, height: 28, display: 'flex', gap: 4, alignItems: 'center', justifyContent: 'center' }}
                  >
                    {bgm.loopTrack ? <IconRepeat1 size={14} /> : <IconRepeat size={14} />}
                    <span style={{ fontSize: 10 }}>{bgm.loopTrack ? '1 Track' : bgm.loopPlaylist ? 'All' : 'Off'}</span>
                  </button>

                  <button
                    type="button"
                    className={`btn btn--sm bgm-deck__btn ${bgm.shuffle ? 'active' : ''}`}
                    onClick={() => setBGMState({ shuffle: !bgm.shuffle })}
                    disabled={!hasTracks}
                    style={{ flex: 1, height: 28, display: 'flex', gap: 4, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <IconShuffle size={14} />
                    <span style={{ fontSize: 10 }}>Shuffle</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn--sm bgm-deck__btn"
                    onClick={() => {
                      handleAddTrack();
                      setIsMoreMenuOpen(false);
                    }}
                    style={{ flex: 1, height: 28, display: 'flex', gap: 4, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <IconAddCue size={14} />
                    <span style={{ fontSize: 10 }}>Add</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ─── PLAYLIST / QUEUE DRAWER POPOVER ─── */}
      {isPlaylistOpen && (
        <div className="bgm-deck__playlist-drawer" ref={playlistDrawerRef}>
          <div className="bgm-deck__drawer-header">
            <div className="bgm-deck__drawer-title">
              <IconListMusic size={16} />
              <span>Background Music Queue ({bgm.tracks.length})</span>
            </div>
            <div className="bgm-deck__drawer-actions">
              <button
                type="button"
                className="btn btn--sm"
                onClick={handleAddTrack}
                style={{ fontSize: 11, padding: '3px 8px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                <IconAddCue size={12} />
                <span>{t('bgm.addTrack') || 'Add Audio'}</span>
              </button>
              {bgm.tracks.length > 0 && (
                <button
                  type="button"
                  className="btn btn--sm btn--danger"
                  onClick={clearBGMTracks}
                  style={{ fontSize: 11, padding: '3px 8px' }}
                  title="Clear all tracks"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                className="btn btn--icon"
                onClick={() => setIsPlaylistOpen(false)}
                title="Close"
              >
                <IconX size={15} />
              </button>
            </div>
          </div>

          <div className="bgm-deck__drawer-list">
            {bgm.tracks.length === 0 ? (
              <div className="bgm-deck__drawer-empty">
                <div>No tracks in background queue</div>
                <button
                  type="button"
                  className="btn btn--sm btn--primary"
                  onClick={handleAddTrack}
                  style={{ marginTop: 8 }}
                >
                  Add Audio Files
                </button>
              </div>
            ) : (
              bgm.tracks.map((track, idx) => {
                const isSelected = idx === bgm.currentIndex;
                return (
                  <div
                    key={track.id}
                    className={`bgm-deck__track-row ${isSelected ? 'active' : ''}`}
                    onClick={() => playTrack(idx)}
                  >
                    <span className="bgm-deck__track-num">
                      {isSelected && bgm.playing ? '▶' : `${idx + 1}.`}
                    </span>
                    <span className="bgm-deck__track-name" title={track.path}>
                      {track.title}
                    </span>
                    <div className="bgm-deck__track-actions" style={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn btn--icon bgm-deck__track-reorder"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (idx > 0) {
                            reorderBGMTracks(idx, idx - 1);
                            // Adjust currentIndex if currently playing track was moved
                            if (bgm.currentIndex === idx) {
                              setBGMState({ currentIndex: idx - 1 });
                            } else if (bgm.currentIndex === idx - 1) {
                              setBGMState({ currentIndex: idx });
                            }
                          }
                        }}
                        disabled={idx === 0}
                        title="Move Up"
                        style={{ padding: 2, opacity: idx === 0 ? 0.2 : 0.6 }}
                      >
                        <IconArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn--icon bgm-deck__track-reorder"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (idx < bgm.tracks.length - 1) {
                            reorderBGMTracks(idx, idx + 1);
                            // Adjust currentIndex if currently playing track was moved
                            if (bgm.currentIndex === idx) {
                              setBGMState({ currentIndex: idx + 1 });
                            } else if (bgm.currentIndex === idx + 1) {
                              setBGMState({ currentIndex: idx });
                            }
                          }
                        }}
                        disabled={idx === bgm.tracks.length - 1}
                        title="Move Down"
                        style={{ padding: 2, opacity: idx === bgm.tracks.length - 1 ? 0.2 : 0.6 }}
                      >
                        <IconArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn--icon bgm-deck__track-del"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeBGMTrack(track.id);
                        }}
                        title="Remove from queue"
                      >
                        <IconTrash size={13} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default BGMusicDeck;
