// src/renderer/src/components/LivePanel.tsx — Live vs Next monitors & primary staging controls
import React, { useState, useEffect, useRef } from 'react';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';
import { Cue } from '@shared/types';
import {
  IconGoLive,
  IconPrevCue,
  IconNextCue,
  IconFreeze,
  IconBlackout,
  IconMusic,
  IconVolume2,
  IconVolumeX,
} from './Icons';
import { CueRenderer } from './CueRenderer';

export const LivePanel: React.FC = () => {
  const { t } = useLocale();
  const cues = useStore((s) => s.cues);
  const liveCueId = useStore((s) => s.liveCueId);
  const programVisualCueId = useStore((s) => s.programVisualCueId);
  const stagedCueId = useStore((s) => s.stagedCueId);
  const previewCueId = useStore((s) => s.previewCueId);
  const selectedCueId = useStore((s) => s.selectedCueId);
  const frozen = useStore((s) => s.frozen);
  const blackout = useStore((s) => s.blackout);
  const bgm = useStore((s) => s.bgm);
  const goLive = useStore((s) => s.goLive);
  const prevCue = useStore((s) => s.prevCue);
  const nextCue = useStore((s) => s.nextCue);
  const toggleFreeze = useStore((s) => s.toggleFreeze);
  const toggleBlackout = useStore((s) => s.toggleBlackout);
  const displays = useStore((s) => s.displays);
  const selectedDisplayId = useStore((s) => s.selectedDisplayId);
  const outputOpen = useStore((s) => s.outputOpen);
  const currentDisplay = displays.find((d) => d.id === selectedDisplayId);

  // 1. PROGRAM VISUAL: Driven by programVisualCueId or fallback to non-audio liveCue
  const visualId = programVisualCueId || (liveCueId && cues.find((c) => c.id === liveCueId)?.type !== 'audio' && cues.find((c) => c.id === liveCueId)?.type !== 'bgm' ? liveCueId : null);
  const visualCue: Cue | undefined = visualId ? cues.find((c) => c.id === visualId) : undefined;

  // 2. PROGRAM AUDIO: Current active BGM track or live video audio
  const currentBgmTrack = bgm.tracks[bgm.currentIndex];
  const isVideoLive = visualCue && visualCue.type === 'video';

  // Live video time synced with output window
  const [liveVideoTime, setLiveVideoTime] = useState<{ current: number; duration: number }>({
    current: 0,
    duration: visualCue?.duration || 0,
  });
  const [isLiveScrubbing, setIsLiveScrubbing] = useState(false);
  const [liveScrubTime, setLiveScrubTime] = useState(0);
  const [livePlaying, setLivePlaying] = useState(true);
  const [liveMuted, setLiveMuted] = useState(false);
  const liveVideoScrubRef = useRef<HTMLDivElement>(null);

  const effectiveDuration = liveVideoTime.duration > 0
    ? liveVideoTime.duration
    : (visualCue?.duration || 0);

  useEffect(() => {
    if (!isVideoLive) {
      setLiveVideoTime({ current: 0, duration: 0 });
      return;
    }
    // Initialize duration from visual cue if known
    if (visualCue?.duration) {
      setLiveVideoTime((prev) => ({
        current: prev.current,
        duration: prev.duration > 0 ? prev.duration : visualCue.duration!,
      }));
    }
    const unsub = window.api.onVideoTime((currentTime, duration, playing) => {
      setLivePlaying(playing);
      setLiveVideoTime({
        current: currentTime,
        duration: duration > 0 ? duration : (visualCue?.duration || 0),
      });
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [isVideoLive, visualCue?.id, visualCue?.duration]);

  const handleLiveClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!liveVideoScrubRef.current || effectiveDuration <= 0) return;
    const rect = liveVideoScrubRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const target = pos * effectiveDuration;
    window.api.videoControl('seek', target);
    setLiveVideoTime((prev) => ({ ...prev, current: target }));
  };

  const handleLiveScrubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!liveVideoScrubRef.current || effectiveDuration <= 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (_) {}
    setIsLiveScrubbing(true);
    const rect = liveVideoScrubRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const target = pos * effectiveDuration;
    setLiveScrubTime(target);
    window.api.videoControl('seek', target);
    setLiveVideoTime((prev) => ({ ...prev, current: target }));
  };

  const handleLiveScrubPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isLiveScrubbing || !liveVideoScrubRef.current || effectiveDuration <= 0) return;
    const rect = liveVideoScrubRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const target = pos * effectiveDuration;
    setLiveScrubTime(target);
    window.api.videoControl('seek', target);
    setLiveVideoTime((prev) => ({ ...prev, current: target }));
  };

  const handleLiveScrubPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isLiveScrubbing) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch (_) {}
      setIsLiveScrubbing(false);
      if (liveVideoScrubRef.current && effectiveDuration > 0) {
        const rect = liveVideoScrubRef.current.getBoundingClientRect();
        const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const target = pos * effectiveDuration;
        window.api.videoControl('seek', target);
        setLiveVideoTime((prev) => ({ ...prev, current: target }));
      }
    }
  };

  // 3. STAGED / NEXT: Content explicitly staged or prepared, never duplicating Program
  const rawCandidateId = stagedCueId || (previewCueId !== visualId ? previewCueId : null) || (selectedCueId !== visualId ? selectedCueId : null);
  const stagedCue: Cue | undefined = rawCandidateId ? cues.find((c) => c.id === rawCandidateId) : undefined;
  const eligibleStagedId = stagedCue ? stagedCue.id : null;

  const formatSecs = (sec: number) => {
    if (!Number.isFinite(sec) || isNaN(sec) || sec < 0) return '--:--';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const renderVisualMonitor = () => {
    if (blackout) {
      return (
        <div
          className="live-preview"
          style={{ position: 'relative', minHeight: 110, border: '1px solid #ef4444' }}
        >
          {/* Synced monitor stays mounted (video is paused by blackout) so
              the held frame survives; the overlay hides it like the output. */}
          {visualCue && <CueRenderer cue={visualCue} mode="live" syncToLiveOutput />}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: '#000000',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            <IconBlackout size={28} color="#ef4444" />
            <span style={{ color: '#ef4444', fontWeight: 700, fontSize: 11, letterSpacing: '0.05em' }}>
              {t('live.visualBlackout') || 'BLACKOUT ACTIVE'}
            </span>
            {visualCue && (
              <span style={{ color: '#94a3b8', fontSize: 10 }}>
                Underlying: {visualCue.title}
              </span>
            )}
          </div>
        </div>
      );
    }

    if (frozen) {
      return (
        <div
          className="live-preview"
          style={{
            position: 'relative',
            minHeight: 110,
            border: '1px solid #06b6d4',
          }}
        >
          <CueRenderer cue={visualCue} mode="live" syncToLiveOutput />
          <div
            style={{
              position: 'absolute',
              top: 6,
              right: 6,
              backgroundColor: 'rgba(6, 182, 212, 0.9)',
              color: '#000',
              fontWeight: 700,
              fontSize: 10,
              padding: '2px 6px',
              borderRadius: 3,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <IconFreeze size={12} />
            <span>OUTPUT HELD</span>
          </div>
        </div>
      );
    }

    return (
      <div className="live-preview" style={{ minHeight: 110 }}>
        {visualCue ? (
          <CueRenderer cue={visualCue} mode="live" syncToLiveOutput />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              minHeight: 110,
              backgroundColor: '#000000',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-muted)',
              fontSize: 11,
            }}
          >
            {t('live.noVisualContent') || 'No visual content'}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className="live-panel" aria-label={t('live.live')}>
      {/* Scrollable Monitors Container */}
      <div className="live-panel__scroll-content">
        {/* Live Status Indicators Header */}
        <div style={{ padding: '6px 8px', display: 'flex', gap: 6, flexWrap: 'wrap', borderBottom: '1px solid var(--border)' }}>
          {frozen && (
            <span className="status-badge status-badge--frozen" style={{ backgroundColor: 'rgba(6, 182, 212, 0.2)', color: '#22d3ee' }}>
              <IconFreeze size={12} /> {t('live.frozen') || 'HOLD ACTIVE'}
            </span>
          )}
          {blackout && (
            <span className="status-badge status-badge--blackout" style={{ backgroundColor: 'rgba(239, 68, 68, 0.2)', color: '#f87171' }}>
              <IconBlackout size={12} /> {t('live.blackout') || 'BLACKOUT ACTIVE'}
            </span>
          )}
          {visualCue && !blackout && !frozen && (
            <span className="status-badge status-badge--live">
              ● VISUAL LIVE
            </span>
          )}
          {bgm.playing && (
            <span className="status-badge" style={{ backgroundColor: 'rgba(34, 197, 94, 0.2)', color: '#4ade80', fontSize: 10, padding: '2px 6px', borderRadius: 3, display: 'flex', alignItems: 'center', gap: 4 }}>
              <IconMusic size={11} /> AUDIO LIVE
            </span>
          )}
          {currentDisplay && (
            <span
              className="status-badge"
              style={{
                backgroundColor: outputOpen ? 'rgba(34, 197, 94, 0.15)' : 'rgba(100, 116, 139, 0.2)',
                color: outputOpen ? '#4ade80' : 'var(--text-secondary)',
                fontSize: 10,
                padding: '2px 6px',
                borderRadius: 3,
                fontFamily: 'var(--font-mono)',
              }}
              title={outputOpen ? 'Output Window Active on Display' : 'Assigned Output Display'}
            >
              {currentDisplay.label ? currentDisplay.label.split('(')[0].trim() : 'Display'} ({currentDisplay.bounds.width}×{currentDisplay.bounds.height})
            </span>
          )}
        </div>

        {/* 1. PROGRAM VISUAL SECTION */}
        <div className="live-section">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <div className="live-section__label live-section__label--live" style={{ margin: 0 }}>
              {t('live.programVisual') || 'PROGRAM VISUAL'}
            </div>
            {visualCue && (
              <span style={{ fontSize: 9, fontWeight: 700, padding: '1px 5px', borderRadius: 2, backgroundColor: 'rgba(239, 68, 68, 0.15)', color: 'var(--live-color, #ef4444)' }}>
                {visualCue.type.toUpperCase()}
              </span>
            )}
          </div>
          <div className="live-section__title" style={{ fontWeight: 600 }}>
            {visualCue ? `${visualCue.number}. ${visualCue.title}` : (t('live.noVisualContent') || 'No visual content')}
          </div>
          {renderVisualMonitor()}

          {/* Live Program Video Transport controls */}
          {visualCue && visualCue.type === 'video' && !blackout && (
            <div className="live-video-controls" style={{ marginTop: 8, padding: '6px 8px', backgroundColor: 'var(--bg-surface)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--live-color, #ef4444)', letterSpacing: '0.05em' }}>
                  ● LIVE VIDEO PROGRAM
                </span>
                <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }} dir="ltr">
                  {effectiveDuration > 0
                    ? `${formatSecs(isLiveScrubbing ? liveScrubTime : liveVideoTime.current)} / ${formatSecs(effectiveDuration)} (-${formatSecs(Math.max(0, effectiveDuration - (isLiveScrubbing ? liveScrubTime : liveVideoTime.current)))})`
                    : '--:-- / --:--'}
                </span>
              </div>

              {/* Live Program Video Scrubber Track with Pointer Capture */}
              <div
                ref={liveVideoScrubRef}
                onPointerDown={handleLiveScrubPointerDown}
                onPointerMove={handleLiveScrubPointerMove}
                onPointerUp={handleLiveScrubPointerUp}
                onPointerCancel={handleLiveScrubPointerUp}
                onClick={handleLiveClick}
                style={{
                  position: 'relative',
                  width: '100%',
                  height: 6,
                  backgroundColor: 'var(--bg-secondary, #0f172a)',
                  border: '1px solid var(--border, #334155)',
                  borderRadius: 3,
                  cursor: effectiveDuration > 0 ? 'pointer' : 'default',
                  marginBottom: 6,
                  overflow: 'hidden',
                  touchAction: 'none',
                }}
                title="Seek Live Video Program"
              >
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    height: '100%',
                    width: `${effectiveDuration > 0 ? Math.min(100, ((isLiveScrubbing ? liveScrubTime : liveVideoTime.current) / effectiveDuration) * 100) : 0}%`,
                    backgroundColor: 'var(--live-color, #ef4444)',
                    borderRadius: 2,
                    pointerEvents: 'none',
                  }}
                />
              </div>

              {/* Compact Unified Actions Row */}
              <div style={{ display: 'flex', gap: 3, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => {
                      window.api.videoControl('restart');
                      setLivePlaying(true);
                    }}
                    title="Restart Live Video"
                    style={{ fontSize: 10, padding: '2px 5px' }}
                  >
                    Restart
                  </button>
                  <button
                    type="button"
                    className={`btn btn--sm ${livePlaying ? 'btn--primary' : ''}`}
                    onClick={() => {
                      const next = !livePlaying;
                      setLivePlaying(next);
                      window.api.videoControl(next ? 'play' : 'pause');
                    }}
                    title={livePlaying ? 'Pause Live Video' : 'Play Live Video'}
                    style={{ fontSize: 10, padding: '2px 6px', fontWeight: 600 }}
                  >
                    {livePlaying ? 'Pause' : 'Play'}
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => {
                      window.api.videoControl('stop');
                      setLivePlaying(false);
                    }}
                    title="Stop Live Video"
                    style={{ fontSize: 10, padding: '2px 5px' }}
                  >
                    Stop
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => window.api.videoControl('seek', 0)}
                    title="Seek to Start"
                    style={{ fontSize: 10, padding: '2px 5px' }}
                  >
                    0:00
                  </button>
                  <button
                    type="button"
                    className={`btn btn--sm ${liveMuted ? 'active' : ''}`}
                    onClick={() => {
                      const nextMute = !liveMuted;
                      setLiveMuted(nextMute);
                      window.api.videoControl(nextMute ? 'mute' : 'unmute');
                    }}
                    title={liveMuted ? 'Unmute Live Video' : 'Mute Live Video'}
                    style={{ fontSize: 10, padding: '2px 5px' }}
                  >
                    {liveMuted ? 'Unmute' : 'Mute'}
                  </button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  defaultValue={1}
                  onChange={(e) => window.api.videoControl('volume', Number(e.target.value))}
                  style={{ width: 48, height: 4, cursor: 'pointer', accentColor: 'var(--live-color, #ef4444)' }}
                  title="Program Video Volume"
                />
              </div>
            </div>
          )}
        </div>

        {/* 2. PROGRAM AUDIO SECTION */}
        <div className="live-section" style={{ marginTop: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <div className="live-section__label" style={{ margin: 0, color: 'var(--accent, #3b82f6)' }}>
              {t('live.programAudio') || 'PROGRAM AUDIO'}
            </div>
            <span style={{ fontSize: 9, fontWeight: 700, padding: '1px 5px', borderRadius: 2, backgroundColor: bgm.playing ? 'rgba(34, 197, 94, 0.15)' : 'rgba(148, 163, 184, 0.15)', color: bgm.playing ? '#22c55e' : 'var(--text-muted)' }}>
              {bgm.playing ? 'PLAYING' : 'IDLE'}
            </span>
          </div>

          <div style={{ padding: '8px 10px', backgroundColor: 'var(--bg-surface)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
            {currentBgmTrack ? (
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {currentBgmTrack.title}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, fontSize: 11, fontFamily: 'monospace', color: 'var(--text-secondary)' }}>
                  <span>{formatSecs(bgm.elapsed)} / {formatSecs(bgm.elapsed + bgm.remaining)}</span>
                  <span>Vol {Math.round(bgm.volume * 100)}%</span>
                </div>
              </div>
            ) : (
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {t('live.noProgramAudio') || 'No program audio playing'}
              </div>
            )}

            {isVideoLive && (
              <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-secondary)' }}>
                <span>Video Audio Stream:</span>
                <span style={{ color: 'var(--live-color, #ef4444)', fontWeight: 600 }}>ACTIVE</span>
              </div>
            )}
          </div>
        </div>

        {/* 3. STAGED (NEXT) MONITOR */}
        <div className="live-section" style={{ marginTop: 8 }}>
          <div className="live-section__label live-section__label--next">{t('live.next') || 'STAGED (NEXT)'}</div>
          <div className="live-section__title">
            {stagedCue ? `${stagedCue.number}. ${stagedCue.title}` : (t('live.noStaged') || 'No cue staged')}
          </div>
          <div className="live-preview" style={{ minHeight: 90 }}>
            {stagedCue ? (
              <CueRenderer cue={stagedCue} mode="live" />
            ) : (
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  minHeight: 90,
                  backgroundColor: 'var(--bg-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--text-muted)',
                  fontSize: 11,
                }}
              >
                {t('live.noStaged') || 'No cue staged'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* LIVE CONTROLS (PINNED FOOTER) */}
      <div className="live-controls">
        <button
          className="live-controls__btn live-controls__btn--go"
          onClick={() => {
            const targetId = eligibleStagedId || previewCueId || selectedCueId;
            if (targetId) {
              goLive(targetId);
            }
          }}
          disabled={!eligibleStagedId && !previewCueId && !selectedCueId}
        >
          <IconGoLive size={20} />
          <span>{t('live.goLive')}</span>
        </button>

        <div className="live-controls__row">
          <button
            className="live-controls__btn live-controls__btn--nav"
            onClick={prevCue}
            disabled={cues.length === 0}
            title="Stage Previous Cue"
          >
            <IconPrevCue size={16} />
            <span>{t('live.prevCue')}</span>
          </button>
          <button
            className="live-controls__btn live-controls__btn--nav"
            onClick={nextCue}
            disabled={cues.length === 0}
            title="Stage Next Cue"
          >
            <span>{t('live.nextCue')}</span>
            <IconNextCue size={16} />
          </button>
        </div>

        <div className="live-controls__row">
          <button
            className={`live-controls__btn live-controls__btn--freeze ${frozen ? 'active' : ''}`}
            onClick={toggleFreeze}
          >
            <IconFreeze size={16} />
            <span>{frozen ? t('toolbar.unfreeze') : t('toolbar.freeze')}</span>
          </button>
          <button
            className={`live-controls__btn live-controls__btn--blackout ${blackout ? 'active' : ''}`}
            onClick={toggleBlackout}
          >
            <IconBlackout size={16} />
            <span>{blackout ? t('toolbar.restore') : t('toolbar.blackout')}</span>
          </button>
        </div>
      </div>
    </aside>
  );
};

export default LivePanel;
