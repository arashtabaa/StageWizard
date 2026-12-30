// src/renderer/src/components/TitleBar.tsx — Custom window chrome
import React, { useState, useEffect, useCallback } from 'react';
import { IconMinimize, IconMaximize, IconRestore, IconClose } from './Icons';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';

export const TitleBar: React.FC = () => {
  const { t } = useLocale();
  const projectName = useStore((s) => s.projectName);
  const modified = useStore((s) => s.modified);
  const setUnsavedChangesDialogOpen = useStore((s) => s.setUnsavedChangesDialogOpen);
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    window.api?.isMaximized().then(setMaximized).catch(() => {});
    const unbind = window.api?.onMaximizeChange(setMaximized);
    return () => { if (typeof unbind === 'function') unbind(); };
  }, []);

  const handleMinimize = useCallback(() => window.api?.minimize(), []);
  const handleMaximize = useCallback(() => window.api?.maximize(), []);
  const handleClose = useCallback(() => {
    if (useStore.getState().modified) {
      setUnsavedChangesDialogOpen(true, 'exit');
    } else {
      window.api?.close();
    }
  }, [setUnsavedChangesDialogOpen]);
  const handleDoubleClick = useCallback(() => window.api?.maximize(), []);

  return (
    <div className="title-bar" onDoubleClick={handleDoubleClick}>
      <span className="title-bar__title">
        Stage Wizard • {projectName}{modified ? ' *' : ''}
      </span>
      <div className="title-bar__controls">
        <button
          className="title-bar__btn"
          onClick={handleMinimize}
          data-tooltip={t('common.minimize') || 'Minimize'}
          aria-label="Minimize"
        >
          <IconMinimize size={16} />
        </button>
        <button
          className="title-bar__btn"
          onClick={handleMaximize}
          data-tooltip={maximized ? 'Restore' : 'Maximize'}
          aria-label={maximized ? 'Restore' : 'Maximize'}
        >
          {maximized ? <IconRestore size={16} /> : <IconMaximize size={16} />}
        </button>
        <button
          className="title-bar__btn title-bar__btn--close"
          onClick={handleClose}
          data-tooltip="Close"
          aria-label="Close"
        >
          <IconClose size={16} />
        </button>
      </div>
    </div>
  );
};
