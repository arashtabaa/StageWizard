// src/renderer/src/components/StatusBar.tsx — Bottom application status bar
import React, { useState, useEffect } from 'react';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';
import { IconDisplay, IconClock } from './Icons';

interface StatusBarProps {
  onOpenTestCenter: () => void;
  onOpenDisplayPicker: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  onOpenTestCenter,
  onOpenDisplayPicker,
}) => {
  const { t } = useLocale();
  const outputOpen = useStore((s) => s.outputOpen);
  const displays = useStore((s) => s.displays);
  const selectedDisplayId = useStore((s) => s.selectedDisplayId);
  const projectName = useStore((s) => s.projectName);
  const modified = useStore((s) => s.modified);
  const preflightReport = useStore((s) => s.preflightReport);

  const [currentTime, setCurrentTime] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const h = String(now.getHours()).padStart(2, '0');
      const m = String(now.getMinutes()).padStart(2, '0');
      const s = String(now.getSeconds()).padStart(2, '0');
      setCurrentTime(`${h}:${m}:${s}`);
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  const getPreflightStatus = () => {
    if (!preflightReport) {
      return { text: t('status.preflight') + ': ' + t('preflight.notTested'), color: 'gray' };
    }
    if (preflightReport.overall === 'ready') {
      return { text: t('status.preflightReady'), color: 'green' };
    }
    const warnings = preflightReport.items.filter((i) => i.status === 'warning').length;
    if (warnings > 0) {
      return { text: t('status.preflightWarnings', { n: warnings }), color: 'yellow' };
    }
    return { text: t('status.preflightNotReady'), color: 'red' };
  };

  const preflightBadge = getPreflightStatus();
  const currentDisplay = displays.find((d) => d.id === selectedDisplayId);

  return (
    <footer className="status-bar" role="contentinfo">
      {/* Display Output Status */}
      <div
        className="status-bar__item status-bar__item--clickable"
        onClick={onOpenDisplayPicker}
        title="Output Display Setup (F11)"
      >
        <span
          className={`status-bar__dot status-bar__dot--${
            outputOpen ? 'green' : currentDisplay ? 'yellow' : 'gray'
          }`}
        />
        <IconDisplay size={14} />
        <span>
          {currentDisplay ? (
            <>
              Output: {currentDisplay.label ? currentDisplay.label.split('(')[0].trim() : `Display`} &mdash;{' '}
              <span style={{ fontFamily: 'var(--font-mono)' }}>
                {currentDisplay.bounds.width}&times;{currentDisplay.bounds.height}
              </span>
              {' '}
              <span style={{ color: outputOpen ? 'var(--success, #22c55e)' : 'var(--text-muted)' }}>
                [{outputOpen ? t('output.outputOpen') : t('output.outputClosed')}]
              </span>
            </>
          ) : (
            <span>
              Output: {outputOpen ? t('output.outputOpen') : t('output.outputClosed')}
            </span>
          )}
        </span>
      </div>

      {/* Preflight Safety Status */}
      <div
        className="status-bar__item status-bar__item--clickable"
        onClick={onOpenTestCenter}
        title="Open Preflight Test Center"
      >
        <span className={`status-bar__dot status-bar__dot--${preflightBadge.color}`} />
        <span>{preflightBadge.text}</span>
      </div>

      {/* Project Status */}
      <div className="status-bar__item">
        <span>{projectName}</span>
        {modified ? (
          <span style={{ color: 'var(--warning)', fontSize: 10 }}>• {t('status.modified')}</span>
        ) : (
          <span style={{ color: 'var(--success)', fontSize: 10 }}>• {t('status.saved')}</span>
        )}
      </div>

      <div className="status-bar__spacer" />

      {/* Live Clock */}
      <div className="status-bar__item">
        <IconClock size={14} />
        <span className="status-bar__clock">{currentTime}</span>
      </div>
    </footer>
  );
};
