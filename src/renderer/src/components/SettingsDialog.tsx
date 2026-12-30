import React, { useState } from 'react';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';
import { IconClose } from './Icons';
import { Modal } from './Modal';
import {
  ImageFitMode,
  TransitionType,
  VideoEndBehavior,
  AnimationMode,
} from '@shared/types';

interface SettingsDialogProps {
  onClose: () => void;
}

export const SettingsDialog: React.FC<SettingsDialogProps> = ({ onClose }) => {
  const { t, locale, setLocale } = useLocale();
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);

  const [activeTab, setActiveTab] = useState<
    'general' | 'appearance' | 'output' | 'audio' | 'shortcuts'
  >('general');

  const handleBrowseDefaultImage = async () => {
    try {
      const res = await window.api.showOpenDialog({
        title: 'Select Default Return Image',
        properties: ['openFile'],
        filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
      });
      if (res && !res.canceled && res.filePaths[0]) {
        setSettings({ defaultReturnImagePath: res.filePaths[0] });
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <Modal isOpen={true} onClose={onClose} className="dialog--wide">
      <div className="dialog__header">
        <span>{t('settings.title')}</span>
        <button className="btn btn--icon" onClick={onClose}>
          <IconClose size={16} />
        </button>
      </div>

        <div className="tabs">
          <button
            className={`tab ${activeTab === 'general' ? 'tab--active' : ''}`}
            onClick={() => setActiveTab('general')}
          >
            {t('settings.general')}
          </button>
          <button
            className={`tab ${activeTab === 'appearance' ? 'tab--active' : ''}`}
            onClick={() => setActiveTab('appearance')}
          >
            {t('settings.appearance')}
          </button>
          <button
            className={`tab ${activeTab === 'output' ? 'tab--active' : ''}`}
            onClick={() => setActiveTab('output')}
          >
            {t('settings.outputSettings')}
          </button>
          <button
            className={`tab ${activeTab === 'audio' ? 'tab--active' : ''}`}
            onClick={() => setActiveTab('audio')}
          >
            {t('settings.audio')}
          </button>
          <button
            className={`tab ${activeTab === 'shortcuts' ? 'tab--active' : ''}`}
            onClick={() => setActiveTab('shortcuts')}
          >
            {t('settings.shortcuts')}
          </button>
        </div>

        <div className="dialog__body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
          {/* APPEARANCE TAB */}
          {activeTab === 'appearance' && (
            <div>
              <div className="form-group">
                <label className="form-label">{t('settings.theme')}</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {(['dark', 'midnight', 'graphite', 'light', 'system'] as const).map((th) => {
                    const isSelected = (settings.theme || 'dark') === th;
                    const labels: Record<string, string> = {
                      dark: t('settings.themeDark') || 'Dark',
                      midnight: t('settings.themeMidnight') || 'Midnight',
                      graphite: t('settings.themeGraphite') || 'Graphite',
                      light: t('settings.themeLight') || 'Light',
                      system: t('settings.themeSystem') || 'System',
                    };
                    return (
                      <button
                        key={th}
                        type="button"
                        className={`btn ${isSelected ? 'btn--primary' : ''}`}
                        onClick={() => {
                          setSettings({ theme: th });
                        }}
                      >
                        {labels[th]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="form-group" style={{ marginTop: 20 }}>
                <label className="form-label">{t('settings.accentColor')}</label>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  {[
                    { id: 'blue', color: '#2563eb', label: t('settings.accentBlue') || 'Blue' },
                    { id: 'red', color: '#dc2626', label: t('settings.accentRed') || 'Red' },
                    { id: 'green', color: '#16a34a', label: t('settings.accentGreen') || 'Green' },
                    { id: 'amber', color: '#d97706', label: t('settings.accentAmber') || 'Amber' },
                    { id: 'purple', color: '#9333ea', label: t('settings.accentPurple') || 'Purple' },
                  ].map((acc) => {
                    const isSelected = (settings.accentColor || 'blue') === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        className="btn"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          border: isSelected ? `2px solid ${acc.color}` : '1px solid var(--border)',
                          backgroundColor: isSelected ? 'var(--bg-surface-active)' : 'transparent',
                        }}
                        onClick={() => {
                          setSettings({ accentColor: acc.id as any });
                        }}
                      >
                        <span
                          style={{
                            width: 14,
                            height: 14,
                            borderRadius: '50%',
                            backgroundColor: acc.color,
                            display: 'inline-block',
                          }}
                        />
                        <span>{acc.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="form-group" style={{ marginTop: 20 }}>
                <label className="form-label">{t('settings.uiAnimations') || 'UI Animations'}</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(['on', 'reduced', 'off'] as const).map((mode) => {
                    const isSelected = (settings.uiAnimations || 'on') === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        className={`btn ${isSelected ? 'btn--primary' : ''}`}
                        onClick={() => setSettings({ uiAnimations: mode })}
                      >
                        {mode === 'on'
                          ? t('settings.animOn') || 'Full'
                          : mode === 'reduced'
                          ? t('settings.animReduced') || 'Reduced'
                          : t('settings.animOff') || 'Off'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* GENERAL TAB */}
          {activeTab === 'general' && (
            <div>
              <div className="form-group">
                <label className="form-label">{t('settings.language')}</label>
                <div style={{ display: 'flex', gap: 12 }}>
                  <button
                    className={`btn ${locale === 'fa' ? 'btn--primary' : ''}`}
                    onClick={() => {
                      setLocale('fa');
                      setSettings({ language: 'fa' });
                    }}
                  >
                    فارسی (Persian)
                  </button>
                  <button
                    className={`btn ${locale === 'en' ? 'btn--primary' : ''}`}
                    onClick={() => {
                      setLocale('en');
                      setSettings({ language: 'en' });
                    }}
                  >
                    English
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="form-checkbox">
                  <input
                    type="checkbox"
                    checked={settings.autoSave}
                    onChange={(e) => setSettings({ autoSave: e.target.checked })}
                  />
                  <span>{t('settings.autoSave')}</span>
                </label>
              </div>

              <div className="form-group">
                <label className="form-checkbox">
                  <input
                    type="checkbox"
                    checked={settings.restoreLastProject}
                    onChange={(e) => setSettings({ restoreLastProject: e.target.checked })}
                  />
                  <span>{t('settings.restoreLastProject')}</span>
                </label>
              </div>

              <div className="form-group">
                <label className="form-checkbox">
                  <input
                    type="checkbox"
                    checked={settings.autoCheckUpdates !== false}
                    onChange={(e) => setSettings({ autoCheckUpdates: e.target.checked })}
                  />
                  <span>{t('settings.autoCheckUpdates')}</span>
                </label>
              </div>

              <div className="form-group">
                <label className="form-checkbox">
                  <input
                    type="checkbox"
                    checked={settings.confirmDestructive}
                    onChange={(e) => setSettings({ confirmDestructive: e.target.checked })}
                  />
                  <span>{t('settings.confirmDestructive')}</span>
                </label>
              </div>
            </div>
          )}

          {/* OUTPUT TAB */}
          {activeTab === 'output' && (
            <div>
              <div className="form-group">
                <label className="form-checkbox">
                  <input
                    type="checkbox"
                    checked={settings.transitionsEnabled !== false}
                    onChange={(e) => setSettings({ transitionsEnabled: e.target.checked })}
                  />
                  <span>{t('settings.enableTransitions') || 'Enable Projector Transitions'}</span>
                </label>
              </div>

              <div className="form-group">
                <label className="form-label">{t('settings.imageFit')}</label>
                <select
                  className="form-select"
                  value={settings.defaultImageFit}
                  onChange={(e) => setSettings({ defaultImageFit: e.target.value as ImageFitMode })}
                >
                  <option value="fit">{t('settings.fit')} (Preserve Aspect Ratio)</option>
                  <option value="fill">{t('settings.fill')}</option>
                  <option value="stretch">{t('settings.stretch')}</option>
                  <option value="actual">{t('settings.actualSize')}</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">{t('settings.defaultReturnImage') || 'Default Fallback Return Image'}</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="form-input"
                    value={settings.defaultReturnImagePath || ''}
                    onChange={(e) => setSettings({ defaultReturnImagePath: e.target.value })}
                    placeholder="C:\events\media\stage_default.png"
                  />
                  <button className="btn btn--primary" onClick={handleBrowseDefaultImage}>
                    {t('cueEditor.browse') || 'Browse'}
                  </button>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">{t('settings.transitionType')}</label>
                  <select
                    className="form-select"
                    value={settings.defaultTransition}
                    onChange={(e) =>
                      setSettings({ defaultTransition: e.target.value as TransitionType })
                    }
                  >
                    <option value="cut">{t('settings.cut')}</option>
                    <option value="fade">{t('settings.fade')}</option>
                    <option value="crossfade">Crossfade</option>
                    <option value="slide">Slide</option>
                    <option value="push">Push</option>
                    <option value="wipe">Wipe</option>
                    <option value="zoom">Zoom</option>
                  </select>
                </div>

                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">{t('settings.transitionDuration')} (ms)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={settings.defaultTransitionDuration}
                    onChange={(e) =>
                      setSettings({ defaultTransitionDuration: Number(e.target.value) })
                    }
                    min={0}
                    max={5000}
                    step={50}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">{t('settings.videoEndBehavior')}</label>
                <select
                  className="form-select"
                  value={settings.defaultVideoEndBehavior}
                  onChange={(e) =>
                    setSettings({ defaultVideoEndBehavior: e.target.value as VideoEndBehavior })
                  }
                >
                  <option value="hold">{t('settings.holdLastFrame')}</option>
                  <option value="black">{t('settings.goBlack')}</option>
                  <option value="advance">{t('settings.advanceNext')}</option>
                  <option value="return-default">{t('settings.returnDefaultImage') || 'Return to Default Image'}</option>
                </select>
              </div>
            </div>
          )}

          {/* AUDIO TAB */}
          {activeTab === 'audio' && (
            <div>
              <div className="form-group">
                <label className="form-label">{t('settings.bgmVolume')}</label>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.defaultBGMVolume}
                  onChange={(e) => setSettings({ defaultBGMVolume: Number(e.target.value) })}
                />
                <span style={{ marginInlineStart: 8 }}>
                  {Math.round(settings.defaultBGMVolume * 100)}%
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">{t('settings.fadeDuration')} (ms)</label>
                <input
                  type="number"
                  className="form-input"
                  value={settings.fadeDuration}
                  onChange={(e) => setSettings({ fadeDuration: Number(e.target.value) })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('settings.bgmVideoBehavior') || 'BGM Behavior During Video Cues'}</label>
                <select
                  className="form-select"
                  value={settings.bgmVideoBehavior || (settings.duckBGMDuringVideo ? 'duck' : 'none')}
                  onChange={(e) =>
                    setSettings({
                      bgmVideoBehavior: e.target.value as any,
                      duckBGMDuringVideo: e.target.value === 'duck',
                    })
                  }
                >
                  <option value="none">{t('settings.bgmNone') || 'Keep Playing'}</option>
                  <option value="duck">{t('settings.bgmDuck') || 'Duck Volume (Reduce)'}</option>
                  <option value="pause">{t('settings.bgmPause') || 'Pause Playback'}</option>
                  <option value="fade-out">{t('settings.bgmFadeOut') || 'Fade Out'}</option>
                  <option value="stop">{t('settings.bgmStop') || 'Stop'}</option>
                </select>
              </div>
            </div>
          )}

          {/* SHORTCUTS TAB */}
          {activeTab === 'shortcuts' && (
            <div>
              <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'start' }}>
                    <th style={{ padding: '8px 4px' }}>{t('shortcuts.action') || 'Action'}</th>
                    <th style={{ padding: '8px 4px' }}>{t('shortcuts.key') || 'Hotkey'}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '8px 4px' }}>{t('toolbar.goLive')}</td>
                    <td style={{ padding: '8px 4px', fontFamily: 'var(--font-mono)' }}>F5</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '8px 4px' }}>{t('toolbar.prevCue')}</td>
                    <td style={{ padding: '8px 4px', fontFamily: 'var(--font-mono)' }}>F6</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '8px 4px' }}>{t('toolbar.nextCue')}</td>
                    <td style={{ padding: '8px 4px', fontFamily: 'var(--font-mono)' }}>F7</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '8px 4px' }}>{t('toolbar.freeze')}</td>
                    <td style={{ padding: '8px 4px', fontFamily: 'var(--font-mono)' }}>F8</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '8px 4px' }}>{t('toolbar.blackout')}</td>
                    <td style={{ padding: '8px 4px', fontFamily: 'var(--font-mono)' }}>F9</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '8px 4px' }}>{t('menu.save')}</td>
                    <td style={{ padding: '8px 4px', fontFamily: 'var(--font-mono)' }}>Ctrl + S</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '8px 4px' }}>{t('menu.importMedia')}</td>
                    <td style={{ padding: '8px 4px', fontFamily: 'var(--font-mono)' }}>Ctrl + I</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '8px 4px' }}>{t('menu.exportPortable') || 'Export Portable Package'}</td>
                    <td style={{ padding: '8px 4px', fontFamily: 'var(--font-mono)' }}>Ctrl + E</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="dialog__footer">
          <button className="btn btn--primary" onClick={onClose}>
            {t('dialog.ok')}
          </button>
        </div>
    </Modal>
  );
};
