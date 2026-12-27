// src/renderer/src/components/CreateGroupDialog.tsx — Centralized animated modal for group creation
import React, { useState } from 'react';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';
import { Modal } from './Modal';
import { IconClose, IconFolder } from './Icons';

interface CreateGroupDialogProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCueIds?: string[];
}

const PRESET_COLORS = [
  '#3b82f6', // Blue
  '#10b981', // Emerald / Green
  '#f59e0b', // Amber
  '#ef4444', // Red
  '#8b5cf6', // Purple
  '#ec4899', // Pink
  '#06b6d4', // Cyan
  '#64748b', // Slate
];

export const CreateGroupDialog: React.FC<CreateGroupDialogProps> = ({
  isOpen,
  onClose,
  selectedCueIds = [],
}) => {
  const { t, isRTL } = useLocale();
  const groups = useStore((s) => s.groups);
  const addGroup = useStore((s) => s.addGroup);
  const createGroupFromSelection = useStore((s) => s.createGroupFromSelection);
  const clearCueSelection = useStore((s) => s.clearCueSelection);

  const [groupName, setGroupName] = useState('');
  const [selectedColor, setSelectedColor] = useState(PRESET_COLORS[0]);
  const [error, setError] = useState<string | null>(null);

  const isBulkCreation = selectedCueIds.length > 0;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = groupName.trim();
    if (!trimmed) {
      setError(t('groups.groupNameRequired') || 'Group name is required');
      return;
    }

    // Check duplicate name
    const exists = groups.some((g) => g.name.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      setError(t('groups.groupExists') || 'A group with this name already exists');
      return;
    }

    if (isBulkCreation) {
      createGroupFromSelection(trimmed, selectedCueIds);
      clearCueSelection();
    } else {
      addGroup(trimmed, selectedColor);
    }

    setGroupName('');
    setError(null);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      style={{ width: 440 }}
      ariaLabelledBy="create-group-title"
    >
      <div className="dialog__header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <IconFolder size={18} />
          <span id="create-group-title" style={{ fontWeight: 700, fontSize: 14 }}>
            {isBulkCreation
              ? `${t('groups.createGroupFromSelTitle')} (${selectedCueIds.length})`
              : t('groups.createGroupTitle')}
          </span>
        </div>
        <button className="btn btn--icon" onClick={onClose} aria-label={t('dialog.cancel')}>
          <IconClose size={16} />
        </button>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="dialog__body" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Group Name Field */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
              {t('groups.groupName')}
            </label>
            <input
              type="text"
              className="input"
              value={groupName}
              onChange={(e) => {
                setGroupName(e.target.value);
                if (error) setError(null);
              }}
              placeholder={isBulkCreation ? t('groups.newFromSelection') : t('groups.groupName')}
              autoFocus
              style={{
                fontSize: 13,
                padding: '8px 12px',
                borderColor: error ? 'var(--danger)' : undefined,
              }}
            />
            {error && (
              <span style={{ fontSize: 11, color: 'var(--danger)', marginTop: 2 }}>
                {error}
              </span>
            )}
          </div>

          {/* Color Picker */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
              {t('groups.groupColor')}
            </label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              {PRESET_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    backgroundColor: color,
                    border: selectedColor === color ? '3px solid #ffffff' : '2px solid transparent',
                    boxShadow: selectedColor === color ? '0 0 0 2px var(--accent)' : 'none',
                    cursor: 'pointer',
                    transition: 'transform 120ms ease',
                    transform: selectedColor === color ? 'scale(1.15)' : 'scale(1)',
                  }}
                  title={color}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="dialog__footer" style={{ padding: '12px 20px', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn" onClick={onClose}>
            {t('dialog.cancel')}
          </button>
          <button type="submit" className="btn btn--primary">
            {t('groups.createGroupBtn')}
          </button>
        </div>
      </form>
    </Modal>
  );
};
