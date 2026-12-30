// src/renderer/src/components/Toolbar.tsx — Operator action toolbar
import React from 'react';
import {
  IconNewProject,
  IconOpen,
  IconSave,
  IconAddCue,
  IconImportMedia,
  IconPrevCue,
  IconNextCue,
  IconGoLive,
  IconFreeze,
  IconBlackout,
  IconTestOutput,
  IconSettings,
} from './Icons';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';

interface ToolbarProps {
  onNewProject: () => void;
  onOpenProject: () => void;
  onSaveProject: () => void;
  onAddCue: () => void;
  onImportMedia: () => void;
  onTestOutput: () => void;
  onOpenSettings: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  onNewProject,
  onOpenProject,
  onSaveProject,
  onAddCue,
  onImportMedia,
  onTestOutput,
  onOpenSettings,
}) => {
  const { t } = useLocale();
  const prevCue = useStore((s) => s.prevCue);
  const nextCue = useStore((s) => s.nextCue);
  const goLive = useStore((s) => s.goLive);
  const toggleFreeze = useStore((s) => s.toggleFreeze);
  const toggleBlackout = useStore((s) => s.toggleBlackout);
  const frozen = useStore((s) => s.frozen);
  const blackout = useStore((s) => s.blackout);
  const selectedCueId = useStore((s) => s.selectedCueId);
  const previewCueId = useStore((s) => s.previewCueId);
  const cues = useStore((s) => s.cues);

  const hasCues = cues.length > 0;

  return (
    <div className="toolbar" role="toolbar" aria-label={t('app.name')}>
      {/* Project Actions */}
      <button
        className="toolbar__btn"
        onClick={onNewProject}
        data-tooltip={t('toolbar.newProject')}
        aria-label={t('toolbar.newProject')}
      >
        <IconNewProject size={18} />
      </button>

      <button
        className="toolbar__btn"
        onClick={onOpenProject}
        data-tooltip={t('toolbar.open')}
        aria-label={t('toolbar.open')}
      >
        <IconOpen size={18} />
      </button>

      <button
        className="toolbar__btn"
        onClick={onSaveProject}
        data-tooltip={t('toolbar.save')}
        aria-label={t('toolbar.save')}
      >
        <IconSave size={18} />
      </button>

      <div className="toolbar__sep" />

      {/* Cue Actions */}
      <button
        className="toolbar__btn"
        onClick={onAddCue}
        data-tooltip={t('toolbar.addCue')}
        aria-label={t('toolbar.addCue')}
      >
        <IconAddCue size={18} />
        <span>{t('toolbar.addCue')}</span>
      </button>

      <button
        className="toolbar__btn"
        onClick={onImportMedia}
        data-tooltip={t('toolbar.importMedia')}
        aria-label={t('toolbar.importMedia')}
      >
        <IconImportMedia size={18} />
      </button>

      <div className="toolbar__sep" />

      {/* Cue Navigation */}
      <button
        className="toolbar__btn"
        onClick={prevCue}
        disabled={!hasCues}
        data-tooltip={`${t('toolbar.prevCue')} (F6)`}
        aria-label={t('toolbar.prevCue')}
      >
        <IconPrevCue size={18} />
      </button>

      <button
        className="toolbar__btn"
        onClick={nextCue}
        disabled={!hasCues}
        data-tooltip={`${t('toolbar.nextCue')} (F7)`}
        aria-label={t('toolbar.nextCue')}
      >
        <IconNextCue size={18} />
      </button>

      {/* GO LIVE (Primary Accent) */}
      <button
        className="toolbar__btn toolbar__btn--live"
        onClick={() => {
          const stagedId = useStore.getState().stagedCueId;
          const targetId = stagedId || previewCueId || selectedCueId || (cues.length > 0 ? cues[0].id : undefined);
          goLive(targetId);
        }}
        disabled={!hasCues}
        data-tooltip={`${t('toolbar.goLive')} (F5)`}
        aria-label={t('toolbar.goLive')}
      >
        <IconGoLive size={18} />
        <span>{t('toolbar.goLive')}</span>
      </button>

      <div className="toolbar__sep" />

      {/* Freeze Output */}
      <button
        className={`toolbar__btn ${frozen ? 'toolbar__btn--active' : ''}`}
        onClick={toggleFreeze}
        data-tooltip={`${frozen ? t('toolbar.unfreeze') : t('toolbar.freeze')} (F8)`}
        aria-label={frozen ? t('toolbar.unfreeze') : t('toolbar.freeze')}
      >
        <IconFreeze size={18} />
        <span>{frozen ? t('toolbar.unfreeze') : t('toolbar.freeze')}</span>
      </button>

      {/* Blackout Output */}
      <button
        className={`toolbar__btn ${blackout ? 'toolbar__btn--active toolbar__btn--danger' : ''}`}
        onClick={toggleBlackout}
        data-tooltip={`${blackout ? t('toolbar.restore') : t('toolbar.blackout')} (F9)`}
        aria-label={blackout ? t('toolbar.restore') : t('toolbar.blackout')}
      >
        <IconBlackout size={18} />
        <span>{blackout ? t('toolbar.restore') : t('toolbar.blackout')}</span>
      </button>

      <div className="toolbar__sep" />

      {/* Test Center */}
      <button
        className="toolbar__btn"
        onClick={onTestOutput}
        data-tooltip={t('toolbar.testOutput')}
        aria-label={t('toolbar.testOutput')}
      >
        <IconTestOutput size={18} />
        <span>{t('toolbar.testOutput')}</span>
      </button>

      {/* Settings */}
      <button
        className="toolbar__btn"
        onClick={onOpenSettings}
        data-tooltip={t('toolbar.settings')}
        aria-label={t('toolbar.settings')}
      >
        <IconSettings size={18} />
      </button>
    </div>
  );
};
