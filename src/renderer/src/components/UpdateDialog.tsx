import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale } from '../hooks/useLocale';
import { IconClose } from './Icons';
import { Modal } from './Modal';
import { UpdateInfo } from '@shared/update';

type Phase =
  | 'checking'
  | 'latest'
  | 'check-error'
  | 'available'
  | 'downloading'
  | 'installing'
  | 'download-error'
  | 'dev-mode'
  | 'saved-fallback';

interface UpdateDialogProps {
  /** Set when opened from the automatic check or after the unsaved flow. */
  initialInfo?: UpdateInfo | null;
  /** Start installing immediately (set after unsaved changes were resolved). */
  autoInstall?: boolean;
  onClose: () => void;
  /**
   * App decides whether unsaved changes must be resolved first. Returns true
   * when the dialog may proceed with the install right away.
   */
  onRequestInstall: (info: UpdateInfo) => boolean;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const UpdateDialog: React.FC<UpdateDialogProps> = ({
  initialInfo,
  autoInstall,
  onClose,
  onRequestInstall,
}) => {
  const { t } = useLocale();
  const [phase, setPhase] = useState<Phase>(initialInfo ? 'available' : 'checking');
  const [info, setInfo] = useState<UpdateInfo | null>(initialInfo ?? null);
  const [latestVersion, setLatestVersion] = useState<string>('');
  const [percent, setPercent] = useState(0);
  const [fallbackPath, setFallbackPath] = useState('');
  const startedRef = useRef(false);

  const runCheck = useCallback(async () => {
    setPhase('checking');
    try {
      const result = await window.api.checkForUpdates();
      if (result.status === 'available') {
        setInfo(result.info);
        setPhase('available');
      } else if (result.status === 'latest') {
        setLatestVersion(result.latestVersion);
        setPhase('latest');
      } else {
        setPhase('check-error');
      }
    } catch {
      setPhase('check-error');
    }
  }, []);

  const runInstall = useCallback(async () => {
    setPercent(0);
    setPhase('downloading');
    try {
      const result = await window.api.downloadAndInstallUpdate();
      if (result.status === 'installing') {
        setPhase('installing');
      } else if (result.status === 'dev-mode') {
        setPhase('dev-mode');
      } else if (result.status === 'saved-fallback') {
        setFallbackPath(result.path);
        setPhase('saved-fallback');
      } else if (result.status === 'cancelled') {
        setPhase('available');
      } else {
        setPhase('download-error');
      }
    } catch {
      setPhase('download-error');
    }
  }, []);

  useEffect(() => {
    const unbind = window.api?.onUpdateEvent((event) => {
      if (event.type === 'progress') setPercent(event.progress.percent);
    });
    if (!initialInfo) {
      runCheck();
    } else if (autoInstall && !startedRef.current) {
      startedRef.current = true;
      runInstall();
    }
    return () => {
      if (typeof unbind === 'function') unbind();
    };
    // Mount-only: initialInfo/autoInstall are decided by App before opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpdateNow = () => {
    if (!info) return;
    if (onRequestInstall(info)) {
      runInstall();
    }
    // Otherwise App opened the unsaved-changes dialog and will reopen this
    // dialog with autoInstall once the project is saved or discarded.
  };

  const busy = phase === 'checking' || phase === 'downloading' || phase === 'installing';

  return (
    <Modal isOpen={true} onClose={busy ? () => {} : onClose} style={{ width: 480 }}>
      <div className="dialog__header">
        <span>{t('update.title')}</span>
        {!busy && (
          <button className="btn btn--icon" onClick={onClose}>
            <IconClose size={16} />
          </button>
        )}
      </div>

      <div className="dialog__body">
        {phase === 'checking' && <p>{t('update.checking')}</p>}

        {phase === 'latest' && <p>{t('update.upToDate', { version: latestVersion })}</p>}

        {phase === 'check-error' && <p>{t('update.checkFailed')}</p>}

        {(phase === 'available' || phase === 'downloading' || phase === 'installing') && info && (
          <div>
            <p>
              {t('update.available', {
                version: info.latestVersion,
                current: info.currentVersion,
              })}
            </p>
            {info.asset && (
              <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                {t('update.downloadSize', { size: formatSize(info.asset.size) })}
              </p>
            )}
            {!info.asset && <p>{t('update.noAsset')}</p>}
            {info.releaseNotes && phase === 'available' && (
              <div style={{ marginTop: 12 }}>
                <strong>{t('update.releaseNotes')}</strong>
                <pre
                  style={{
                    whiteSpace: 'pre-wrap',
                    maxHeight: 160,
                    overflowY: 'auto',
                    fontSize: 12,
                    background: 'var(--bg-surface)',
                    padding: 10,
                    borderRadius: 'var(--radius)',
                    direction: 'ltr',
                    textAlign: 'left',
                  }}
                >
                  {info.releaseNotes}
                </pre>
              </div>
            )}
            {phase === 'downloading' && (
              <div style={{ marginTop: 14 }}>
                <p>{t('update.downloading', { percent })}</p>
                <div
                  style={{
                    height: 8,
                    borderRadius: 4,
                    background: 'var(--bg-surface)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${percent}%`,
                      height: '100%',
                      background: 'var(--accent-color, #10b981)',
                      transition: 'width 150ms linear',
                    }}
                  />
                </div>
              </div>
            )}
            {phase === 'installing' && <p>{t('update.installing')}</p>}
          </div>
        )}

        {phase === 'download-error' && <p>{t('update.downloadFailed')}</p>}
        {phase === 'dev-mode' && <p>{t('update.devMode')}</p>}
        {phase === 'saved-fallback' && (
          <p style={{ wordBreak: 'break-all' }}>{t('update.savedFallback', { path: fallbackPath })}</p>
        )}
      </div>

      <div className="dialog__footer" style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        {phase === 'available' && (
          <>
            <button className="btn" onClick={onClose}>
              {t('update.later')}
            </button>
            <button className="btn btn--primary" onClick={handleUpdateNow} disabled={!info?.asset}>
              {t('update.updateNow')}
            </button>
          </>
        )}
        {phase === 'downloading' && (
          <button className="btn" onClick={() => window.api.cancelUpdateDownload()}>
            {t('update.cancelDownload')}
          </button>
        )}
        {phase === 'check-error' && (
          <>
            <button className="btn" onClick={onClose}>
              {t('dialog.cancel')}
            </button>
            <button className="btn btn--primary" onClick={runCheck}>
              {t('update.retry')}
            </button>
          </>
        )}
        {phase === 'download-error' && (
          <>
            <button className="btn" onClick={onClose}>
              {t('dialog.cancel')}
            </button>
            <button className="btn btn--primary" onClick={runInstall}>
              {t('update.retry')}
            </button>
          </>
        )}
        {(phase === 'latest' || phase === 'dev-mode' || phase === 'saved-fallback') && (
          <button className="btn btn--primary" onClick={onClose}>
            {t('dialog.ok')}
          </button>
        )}
      </div>
    </Modal>
  );
};
