import React, { useState, useEffect } from 'react';
import { useLocale } from '../hooks/useLocale';
import { IconClose } from './Icons';
import { Modal } from './Modal';
import {
  AppInfo,
  APP_DEVELOPER,
  APP_NAME,
  APP_MODULE,
  APP_SUBTITLE,
  APP_DESCRIPTION_EN,
  APP_DESCRIPTION_FA,
} from '@shared/types';

interface AboutDialogProps {
  onClose: () => void;
  onCheckUpdates?: () => void;
}

export const AboutDialog: React.FC<AboutDialogProps> = ({ onClose, onCheckUpdates }) => {
  const { t, isRTL } = useLocale();
  const [info, setInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    window.api?.getAppInfo().then(setInfo).catch(() => {});
  }, []);

  return (
    <Modal isOpen={true} onClose={onClose} style={{ width: 460 }}>
      <div className="dialog__header">
          <span>{t('about.title')}</span>
          <button className="btn btn--icon" onClick={onClose}>
            <IconClose size={16} />
          </button>
        </div>

        <div className="dialog__body about" style={{ textAlign: 'center' }}>
          <div
            style={{
              width: 64,
              height: 64,
              margin: '0 auto 12px auto',
              background: 'linear-gradient(135deg, #10b981 0%, #064e3b 100%)',
              borderRadius: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 16px rgba(16, 185, 129, 0.3)',
              color: '#ffffff',
              fontSize: 28,
              fontWeight: 800,
              letterSpacing: -1,
            }}
          >
            SW
          </div>
          <div className="about__name">{APP_NAME}</div>
          <div
            style={{
              fontSize: 14,
              fontWeight: 600,
              color: 'var(--accent-color, #10b981)',
              marginBottom: 4,
            }}
          >
            {APP_MODULE}
          </div>
          <div className="about__subtitle">{isRTL ? t('app.subtitle') : APP_SUBTITLE}</div>

          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 20, lineHeight: 1.5 }}>
            {isRTL ? APP_DESCRIPTION_FA : APP_DESCRIPTION_EN}
          </p>

          <div className="about__meta" style={{ textAlign: isRTL ? 'right' : 'left', background: 'var(--bg-surface)', padding: 12, borderRadius: 'var(--radius)' }}>
            <div><strong>{t('about.developer')}:</strong> {APP_DEVELOPER}</div>
            <div><strong>{t('about.version')}:</strong> {info?.appVersion || '1.0.0'}</div>
            <div><strong>{t('about.electron')}:</strong> {info?.electronVersion || '33.x'}</div>
            <div><strong>{t('about.chromium')}:</strong> {info?.chromiumVersion || '130.x'}</div>
            <div><strong>{t('about.node')}:</strong> {info?.nodeVersion || '20.x'}</div>
            <div><strong>Copyright:</strong> © 2026 {APP_DEVELOPER}</div>
          </div>
        </div>

        <div className="dialog__footer" style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          {onCheckUpdates && (
            <button className="btn" onClick={onCheckUpdates}>
              {t('update.checkForUpdates')}
            </button>
          )}
          <button className="btn btn--primary" onClick={onClose}>
            {t('dialog.ok')}
          </button>
        </div>
    </Modal>
  );
};
