// src/renderer/src/components/PreviewPanel.tsx — Private operator preview monitor
import React, { useRef, useEffect } from 'react';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';
import { Cue } from '@shared/types';
import { CueRenderer } from './CueRenderer';
import { VideoTransport } from './VideoTransport';

export const PreviewPanel: React.FC = () => {
  const { t } = useLocale();
  const cues = useStore((s) => s.cues);
  const previewCueId = useStore((s) => s.previewCueId);
  const selectedCueId = useStore((s) => s.selectedCueId);

  const currentCue: Cue | undefined =
    cues.find((c) => c.id === previewCueId) || cues.find((c) => c.id === selectedCueId);

  const videoRef = useRef<HTMLVideoElement>(null);
  const lastCueIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (currentCue?.id && currentCue.id !== lastCueIdRef.current) {
      lastCueIdRef.current = currentCue.id;
      if (videoRef.current) {
        videoRef.current.currentTime = 0;
      }
    }
  }, [currentCue?.id]);

  return (
    <section className="preview-panel" aria-label={t('live.preview')}>
      <div className="preview-panel__header">
        <span>
          {t('live.preview')}: {currentCue ? `${currentCue.number}. ${currentCue.title}` : t('live.nothingNext')}
        </span>
        {currentCue && (
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {currentCue.type.toUpperCase()}
          </span>
        )}
      </div>

      <div className="preview-panel__content">
        <CueRenderer key={currentCue?.id || 'none'} cue={currentCue} mode="preview" videoRef={videoRef} />
      </div>

      {currentCue && currentCue.type === 'video' && (
        <VideoTransport key={currentCue.id} videoRef={videoRef} cue={currentCue} isLive={false} />
      )}
    </section>
  );
};

export default PreviewPanel;
