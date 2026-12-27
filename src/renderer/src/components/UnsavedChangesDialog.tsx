import React from 'react';
import { useLocale } from '../hooks/useLocale';
import { IconClose } from './Icons';
import { Modal } from './Modal';

interface UnsavedChangesDialogProps {
  projectName: string;
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

export const UnsavedChangesDialog: React.FC<UnsavedChangesDialogProps> = ({
  projectName,
  onSave,
  onDiscard,
  onCancel,
}) => {
  const { t, isRTL } = useLocale();

  return (
    <Modal
      isOpen={true}
      onClose={onCancel}
      style={{ width: 440, border: '1px solid var(--border-color)' }}
      ariaLabelledBy="unsaved-title"
    >
      <div className="dialog__header">
        <span id="unsaved-title" style={{ fontWeight: 600 }}>
          {t('dialog.unsavedTitle') || 'Unsaved Changes'}
        </span>
        <button className="btn btn--icon" onClick={onCancel} aria-label="Cancel">
          <IconClose size={16} />
        </button>
      </div>

      <div className="dialog__body" style={{ padding: '20px 16px' }}>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: 'var(--text-primary)' }}>
          {t('dialog.unsavedPrompt', { name: projectName }) ||
            `Project "${projectName}" has unsaved changes. Do you want to save before continuing?`}
        </p>
      </div>

      <div
        className="dialog__footer"
        style={{
          display: 'flex',
          justifyContent: isRTL ? 'flex-start' : 'flex-end',
          gap: 8,
          padding: '12px 16px',
          background: 'var(--bg-surface)',
        }}
      >
        <button className="btn" onClick={onCancel}>
          {t('dialog.cancel') || 'Cancel'}
        </button>
        <button
          className="btn btn--danger"
          onClick={onDiscard}
          style={{
            backgroundColor: 'var(--accent-red, #ef4444)',
            color: '#ffffff',
          }}
        >
          {t('dialog.dontSave') || "Don't Save"}
        </button>
        <button className="btn btn--primary" onClick={onSave} autoFocus>
          {t('dialog.save') || 'Save'}
        </button>
      </div>
    </Modal>
  );
};

