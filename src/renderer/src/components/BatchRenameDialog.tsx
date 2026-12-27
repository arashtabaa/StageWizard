import React, { useState } from 'react';
import { useLocale } from '../hooks/useLocale';
import { IconClose } from './Icons';
import { Modal } from './Modal';
import { Cue } from '@shared/types';

interface BatchRenameDialogProps {
  cues: Cue[];
  onApply: (options: {
    mode: 'prefix' | 'suffix' | 'replace' | 'number';
    text: string;
    findText?: string;
    startNumber?: number;
  }) => void;
  onClose: () => void;
}

export const BatchRenameDialog: React.FC<BatchRenameDialogProps> = ({ cues, onApply, onClose }) => {
  const { t, isRTL } = useLocale();
  const [mode, setMode] = useState<'number' | 'prefix' | 'suffix' | 'replace'>('number');
  const [text, setText] = useState('Slide');
  const [findText, setFindText] = useState('');
  const [startNumber, setStartNumber] = useState(1);

  const getPreviewTitle = (cue: Cue, index: number): string => {
    switch (mode) {
      case 'number':
        return `${text.trim()} ${startNumber + index}`;
      case 'prefix':
        return `${text}${cue.title}`;
      case 'suffix':
        return `${cue.title}${text}`;
      case 'replace':
        return findText ? cue.title.split(findText).join(text) : cue.title;
      default:
        return cue.title;
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApply({
      mode,
      text,
      findText: mode === 'replace' ? findText : undefined,
      startNumber: mode === 'number' ? startNumber : undefined,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      style={{ width: 500, maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}
    >
      <div className="dialog__header">
        <span>{t('batch.renameTitle') || 'Batch Rename Cues'}</span>
        <button className="btn btn--icon" onClick={onClose}>
          <IconClose size={16} />
        </button>
      </div>

        <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="dialog__body" style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 6, fontWeight: 500 }}>
                {t('batch.mode') || 'Rename Mode'}
              </label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(['number', 'prefix', 'suffix', 'replace'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`btn ${mode === m ? 'btn--primary' : ''}`}
                    style={{ fontSize: 12, padding: '4px 10px' }}
                    onClick={() => {
                      setMode(m);
                      if (m === 'number' && !text) setText('Slide');
                    }}
                  >
                    {t(`batch.mode_${m}`) || m}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'number' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 100px', gap: 10, marginBottom: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                    {t('batch.baseName') || 'Base Name'}
                  </label>
                  <input
                    type="text"
                    className="input"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Slide / Scene / Act"
                    required
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                    {t('batch.startAt') || 'Start At'}
                  </label>
                  <input
                    type="number"
                    className="input"
                    value={startNumber}
                    onChange={(e) => setStartNumber(parseInt(e.target.value, 10) || 1)}
                    min={1}
                  />
                </div>
              </div>
            )}

            {(mode === 'prefix' || mode === 'suffix') && (
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                  {mode === 'prefix' ? t('batch.prefixText') || 'Prefix Text' : t('batch.suffixText') || 'Suffix Text'}
                </label>
                <input
                  type="text"
                  className="input"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={mode === 'prefix' ? 'Act 1 - ' : ' (Final)'}
                  required
                />
              </div>
            )}

            {mode === 'replace' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                    {t('batch.findText') || 'Find Text'}
                  </label>
                  <input
                    type="text"
                    className="input"
                    value={findText}
                    onChange={(e) => setFindText(e.target.value)}
                    placeholder="Old Text"
                    required
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                    {t('batch.replaceWith') || 'Replace With'}
                  </label>
                  <input
                    type="text"
                    className="input"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="New Text"
                  />
                </div>
              </div>
            )}

            {/* Live Preview of first 5 cues */}
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                {t('batch.preview') || 'Preview'} ({cues.length})
              </div>
              <div
                style={{
                  background: 'var(--bg-surface)',
                  borderRadius: 'var(--radius)',
                  padding: '8px 12px',
                  maxHeight: 140,
                  overflowY: 'auto',
                  fontSize: 12,
                }}
              >
                {cues.slice(0, 10).map((cue, idx) => (
                  <div
                    key={cue.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '3px 0',
                      borderBottom: '1px solid var(--border-color)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span style={{ textDecoration: 'line-through', opacity: 0.7 }}>{cue.title}</span>
                    <span style={{ color: 'var(--accent-color, #3b82f6)', fontWeight: 500 }}>
                      → {getPreviewTitle(cue, idx)}
                    </span>
                  </div>
                ))}
                {cues.length > 10 && (
                  <div style={{ textAlign: 'center', fontSize: 11, padding: 4, color: 'var(--text-tertiary)' }}>
                    +{cues.length - 10} more...
                  </div>
                )}
              </div>
            </div>
          </div>

          <div
            className="dialog__footer"
            style={{
              display: 'flex',
              justifyContent: isRTL ? 'flex-start' : 'flex-end',
              gap: 8,
              padding: '12px 16px',
              borderTop: '1px solid var(--border-color)',
            }}
          >
            <button type="button" className="btn" onClick={onClose}>
              {t('dialog.cancel') || 'Cancel'}
            </button>
            <button type="submit" className="btn btn--primary">
              {t('batch.apply') || 'Apply Rename'}
            </button>
          </div>
        </form>
    </Modal>
  );
};
