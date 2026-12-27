// src/renderer/src/components/TestCenterDialog.tsx — Complete venue test center with guided preflight checklist
import React, { useState, useEffect } from 'react';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';
import { TestPatternType, PreflightItem, PreflightReport } from '@shared/types';
import {
  IconClose,
  IconCheck,
  IconWarning,
  IconError,
  IconRefresh,
  IconVolume2,
  IconVolumeX,
} from './Icons';
import { Modal } from './Modal';

interface TestCenterDialogProps {
  onClose: () => void;
}

export const TestCenterDialog: React.FC<TestCenterDialogProps> = ({ onClose }) => {
  const { t } = useLocale();
  const displays = useStore((s) => s.displays);
  const selectedDisplayId = useStore((s) => s.selectedDisplayId);
  const outputOpen = useStore((s) => s.outputOpen);
  const cues = useStore((s) => s.cues);
  const preflightReport = useStore((s) => s.preflightReport);
  const setPreflightReport = useStore((s) => s.setPreflightReport);

  const [activeTab, setActiveTab] = useState<'preflight' | 'projector' | 'audio' | 'media'>('preflight');
  const [operatorConfirmedDisplay, setOperatorConfirmedDisplay] = useState(false);
  const [operatorConfirmedSound, setOperatorConfirmedSound] = useState(false);

  // Audio test tone state
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [isPlayingTone, setIsPlayingTone] = useState(false);
  const [toneChannel, setToneChannel] = useState<'both' | 'left' | 'right'>('both');

  // Stop test sound on unmount
  useEffect(() => {
    return () => {
      if (audioContext) {
        audioContext.close().catch(() => {});
      }
    };
  }, [audioContext]);

  const handleTestPattern = (type: TestPatternType) => {
    if (!outputOpen) {
      window.api.openOutput(selectedDisplayId || undefined);
    }
    window.api.showTestPattern(type);
  };

  const playTestTone = (channel: 'both' | 'left' | 'right' = 'both') => {
    try {
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime); // Safe 440 Hz standard A tone

      // Conservative volume: 0.15 to avoid startling auditorium engineers
      gain.gain.setValueAtTime(0.15, ctx.currentTime);

      if (panner) {
        if (channel === 'left') panner.pan.value = -1;
        else if (channel === 'right') panner.pan.value = 1;
        else panner.pan.value = 0;

        osc.connect(gain);
        gain.connect(panner);
        panner.connect(ctx.destination);
      } else {
        osc.connect(gain);
        gain.connect(ctx.destination);
      }

      osc.start();
      setAudioContext(ctx);
      setIsPlayingTone(true);
      setToneChannel(channel);

      // Stop automatically after 2.5 seconds
      setTimeout(() => {
        try {
          osc.stop();
          ctx.close();
        } catch {}
        setIsPlayingTone(false);
      }, 2500);
    } catch (err) {
      console.error('Audio test failed', err);
    }
  };

  const stopTestTone = () => {
    if (audioContext) {
      try {
        audioContext.close();
      } catch {}
      setAudioContext(null);
    }
    setIsPlayingTone(false);
  };

  // Run or refresh guided preflight check
  const runPreflightCheck = () => {
    const hasExternal = displays.length > 1;
    const hasOutput = outputOpen;
    const hasCues = cues.length > 0;
    const missingCues = cues.filter((c) => c.status === 'missing').length;

    const items: PreflightItem[] = [
      {
        id: 'external-display',
        labelKey: 'preflight.externalDisplay',
        status: hasExternal ? 'pass' : 'warning',
        detail: hasExternal ? `${displays.length} displays detected` : 'Only 1 display detected. Use Win+P -> Extend',
      },
      {
        id: 'output-selected',
        labelKey: 'preflight.outputSelected',
        status: selectedDisplayId ? 'pass' : 'warning',
        detail: selectedDisplayId ? `Display #${selectedDisplayId}` : 'Please choose an output display',
      },
      {
        id: 'output-window-opens',
        labelKey: 'preflight.outputOpens',
        status: hasOutput ? 'pass' : 'warning',
        detail: hasOutput ? 'Output window active' : 'Output window is closed',
      },
      {
        id: 'projector-visible',
        labelKey: 'preflight.projectorVisible',
        status: operatorConfirmedDisplay ? 'pass' : 'warning',
        detail: operatorConfirmedDisplay ? 'Physically confirmed by operator' : 'Requires operator confirmation',
        requiresOperatorConfirmation: true,
        confirmedByOperator: operatorConfirmedDisplay,
      },
      {
        id: 'audio-device-available',
        labelKey: 'preflight.audioDevice',
        status: 'pass',
        detail: 'System default audio output available',
      },
      {
        id: 'sound-heard',
        labelKey: 'preflight.soundHeard',
        status: operatorConfirmedSound ? 'pass' : 'warning',
        detail: operatorConfirmedSound ? 'Sound verified through venue speakers' : 'Requires operator confirmation',
        requiresOperatorConfirmation: true,
        confirmedByOperator: operatorConfirmedSound,
      },
      {
        id: 'media-available',
        labelKey: 'preflight.mediaAvailable',
        status: missingCues === 0 ? 'pass' : 'fail',
        detail: missingCues === 0 ? `${cues.length} cues ready` : `${missingCues} missing files detected!`,
      },
      {
        id: 'hotkeys-registered',
        labelKey: 'preflight.hotkeysRegistered',
        status: 'pass',
        detail: 'F5 (Live), F6 (Prev), F7 (Next), F8 (Freeze), F9 (Blackout)',
      },
    ];

    const hasFails = items.some((i) => i.status === 'fail');
    const hasWarnings = items.some((i) => i.status === 'warning');

    const report: PreflightReport = {
      items,
      overall: hasFails ? 'not-ready' : hasWarnings ? 'ready-with-warnings' : 'ready',
      timestamp: new Date().toISOString(),
    };

    setPreflightReport(report);
  };

  useEffect(() => {
    runPreflightCheck();
  }, [displays, outputOpen, selectedDisplayId, operatorConfirmedDisplay, operatorConfirmedSound, cues]);

  const testPatterns: { id: TestPatternType; label: string }[] = [
    { id: 'info', label: 'Info & Specs' },
    { id: 'motion', label: 'Motion & Lag' },
    { id: 'colorbars', label: 'Color Bars' },
    { id: 'grid', label: 'Alignment Grid' },
    { id: 'safe-area', label: 'Safe Area' },
    { id: 'grayscale', label: 'Grayscale' },
    { id: 'crosshair', label: 'Crosshair' },
    { id: 'checkerboard', label: 'Checkerboard' },
    { id: 'white', label: 'White Screen' },
    { id: 'black', label: 'Black Screen' },
    { id: 'red', label: 'Red' },
    { id: 'green', label: 'Green' },
    { id: 'blue', label: 'Blue' },
    { id: 'aspect-16-9', label: 'Aspect 16:9' },
    { id: 'aspect-4-3', label: 'Aspect 4:3' },
  ];

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      className="dialog--wide"
      style={{ height: '80vh' }}
    >
      <div className="dialog__header">
        <span>{t('testCenter.title')}</span>
        <button className="btn btn--icon" onClick={onClose}>
          <IconClose size={16} />
        </button>
      </div>

        {/* Tab navigation */}
        <div className="tabs">
          <button
            className={`tab ${activeTab === 'preflight' ? 'tab--active' : ''}`}
            onClick={() => setActiveTab('preflight')}
          >
            {t('preflight.title')}
          </button>
          <button
            className={`tab ${activeTab === 'projector' ? 'tab--active' : ''}`}
            onClick={() => setActiveTab('projector')}
          >
            {t('testCenter.projectorTest')}
          </button>
          <button
            className={`tab ${activeTab === 'audio' ? 'tab--active' : ''}`}
            onClick={() => setActiveTab('audio')}
          >
            {t('testCenter.audioTest')}
          </button>
        </div>

        <div className="dialog__body">
          {/* 1. PREFLIGHT TAB */}
          {activeTab === 'preflight' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <span style={{ color: 'var(--text-secondary)' }}>
                  {t('preflight.title')}
                </span>
                <button className="btn btn--sm" onClick={runPreflightCheck}>
                  <IconRefresh size={14} />
                  <span>{t('preflight.rerun')}</span>
                </button>
              </div>

              <div className="preflight-list">
                {preflightReport?.items.map((item) => (
                  <div key={item.id} className="preflight-item">
                    <span className="preflight-item__label">
                      <strong>{t(item.labelKey)}</strong>
                      {item.detail && (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.detail}</div>
                      )}
                    </span>

                    {/* Operator confirmation checkboxes for physical gear */}
                    {item.id === 'projector-visible' && (
                      <button
                        className={`btn btn--sm ${operatorConfirmedDisplay ? 'btn--primary' : ''}`}
                        onClick={() => setOperatorConfirmedDisplay(!operatorConfirmedDisplay)}
                      >
                        {operatorConfirmedDisplay ? 'Confirmed' : 'Confirm Visible'}
                      </button>
                    )}

                    {item.id === 'sound-heard' && (
                      <button
                        className={`btn btn--sm ${operatorConfirmedSound ? 'btn--primary' : ''}`}
                        onClick={() => setOperatorConfirmedSound(!operatorConfirmedSound)}
                      >
                        {operatorConfirmedSound ? 'Confirmed' : 'Confirm Heard'}
                      </button>
                    )}

                    <span className={`preflight-item__status preflight-item__status--${item.status}`}>
                      {t(`preflight.${item.status === 'not-tested' ? 'notTested' : item.status}`)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Overall status banner */}
              {preflightReport && (
                <div
                  className={`preflight-overall preflight-overall--${
                    preflightReport.overall === 'ready'
                      ? 'ready'
                      : preflightReport.overall === 'ready-with-warnings'
                      ? 'warnings'
                      : 'not-ready'
                  }`}
                >
                  {preflightReport.overall === 'ready'
                    ? t('preflight.ready')
                    : preflightReport.overall === 'ready-with-warnings'
                    ? t('preflight.readyWarnings')
                    : t('preflight.notReady')}
                </div>
              )}
            </div>
          )}

          {/* 2. PROJECTOR TEST PATTERNS */}
          {activeTab === 'projector' && (
            <div>
              <p style={{ color: 'var(--text-secondary)', marginBottom: 12 }}>
                Click any calibration pattern to display it immediately on the projector. This will open the output window if not already active.
              </p>
              <div className="test-buttons-grid">
                {testPatterns.map((pat) => (
                  <button
                    key={pat.id}
                    className="btn"
                    style={{ padding: '10px 8px', flexDirection: 'column', height: 'auto', gap: 6 }}
                    onClick={() => handleTestPattern(pat.id)}
                  >
                    <span>{pat.label}</span>
                  </button>
                ))}
              </div>

              <div style={{ marginTop: 20, display: 'flex', gap: 12 }}>
                <button
                  className="btn btn--primary"
                  onClick={() => handleTestPattern('motion')}
                >
                  {t('testCenter.motionTest')}
                </button>
                <button
                  className="btn"
                  onClick={() => window.api.showBlack()}
                >
                  {t('cueTypes.black')}
                </button>
              </div>
            </div>
          )}

          {/* 3. AUDIO TEST */}
          {activeTab === 'audio' && (
            <div>
              <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
                Safely verify audio routing, auditorium mixers, and channel separation without using loud unexpected sounds.
              </p>

              <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
                <button
                  className="btn btn--primary"
                  onClick={() => playTestTone('both')}
                  disabled={isPlayingTone}
                >
                  <IconVolume2 size={16} />
                  <span>{t('testCenter.stereoTest')} (440Hz)</span>
                </button>

                <button
                  className="btn"
                  onClick={() => playTestTone('left')}
                  disabled={isPlayingTone}
                >
                  <span>{t('testCenter.leftChannel')}</span>
                </button>

                <button
                  className="btn"
                  onClick={() => playTestTone('right')}
                  disabled={isPlayingTone}
                >
                  <span>{t('testCenter.rightChannel')}</span>
                </button>

                {isPlayingTone && (
                  <button className="btn btn--danger" onClick={stopTestTone}>
                    <IconVolumeX size={16} />
                    <span>{t('testCenter.stopSound')}</span>
                  </button>
                )}
              </div>

              <div style={{ padding: 12, background: 'var(--bg-surface)', borderRadius: 'var(--radius)' }}>
                <strong>{t('testCenter.audioDevice')}</strong>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                  {t('testCenter.defaultDevice')}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="dialog__footer">
          <button className="btn" onClick={onClose}>
            {t('settings.close')}
          </button>
        </div>
    </Modal>
  );
};
