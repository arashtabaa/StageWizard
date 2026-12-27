// src/renderer/src/components/AutoSequenceControls.tsx — Auto Sequence control bar & countdown
import React, { useEffect } from 'react';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';
import { IconPlay, IconPause, IconStop, IconNextCue } from './Icons';

export const AutoSequenceControls: React.FC = () => {
  const { t } = useLocale();
  const autoSequence = useStore((s) => s.autoSequence);
  const pauseAutoSequence = useStore((s) => s.pauseAutoSequence);
  const resumeAutoSequence = useStore((s) => s.resumeAutoSequence);
  const stopAutoSequence = useStore((s) => s.stopAutoSequence);
  const skipAutoSequence = useStore((s) => s.skipAutoSequence);
  const tickAutoSequence = useStore((s) => s.tickAutoSequence);

  // Interval timer tick
  useEffect(() => {
    if (!autoSequence.running || autoSequence.paused) return;

    const timer = setInterval(() => {
      tickAutoSequence();
    }, 1000);

    return () => clearInterval(timer);
  }, [autoSequence.running, autoSequence.paused, tickAutoSequence]);

  if (!autoSequence.running) return null;

  const formatRemaining = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div
      className="auto-sequence-bar"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '6px 12px',
        backgroundColor: 'rgba(59, 130, 246, 0.15)',
        borderBottom: '1px solid rgba(59, 130, 246, 0.3)',
        fontSize: 13,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span
          style={{
            display: 'inline-block',
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: autoSequence.paused ? '#eab308' : '#22c55e',
            boxShadow: autoSequence.paused ? '0 0 6px #eab308' : '0 0 6px #22c55e',
          }}
        />
        <strong style={{ color: 'var(--text-primary)' }}>
          {t('autoSequence.active') || 'Auto Sequence Active'}
        </strong>
        <span style={{ color: 'var(--text-secondary)' }}>
          {autoSequence.paused
            ? `(${t('autoSequence.paused') || 'Paused'})`
            : `${t('autoSequence.nextIn') || 'Next in'}: `}
          <span style={{ fontWeight: 600, color: 'var(--accent-color, #3b82f6)' }}>
            {formatRemaining(autoSequence.remainingSeconds)}
          </span>
        </span>
        <span style={{ color: 'var(--text-tertiary)', fontSize: 11 }}>
          ({autoSequence.queue.length} {t('autoSequence.remaining') || 'queued'})
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {autoSequence.paused ? (
          <button
            className="btn btn--sm btn--primary"
            onClick={resumeAutoSequence}
            title={t('autoSequence.resume') || 'Resume'}
          >
            <IconPlay size={14} />
            <span>{t('autoSequence.resume') || 'Resume'}</span>
          </button>
        ) : (
          <button
            className="btn btn--sm"
            onClick={pauseAutoSequence}
            title={t('autoSequence.pause') || 'Pause'}
          >
            <IconPause size={14} />
            <span>{t('autoSequence.pause') || 'Pause'}</span>
          </button>
        )}

        <button
          className="btn btn--sm"
          onClick={skipAutoSequence}
          title={t('autoSequence.skip') || 'Next Cue Now'}
        >
          <IconNextCue size={14} />
          <span>{t('autoSequence.skip') || 'Skip'}</span>
        </button>

        <button
          className="btn btn--sm btn--danger"
          onClick={stopAutoSequence}
          title={t('autoSequence.stop') || 'Stop Auto Sequence'}
        >
          <IconStop size={14} />
          <span>{t('autoSequence.stop') || 'Stop'}</span>
        </button>
      </div>
    </div>
  );
};
