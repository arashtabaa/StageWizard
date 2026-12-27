// src/renderer/src/components/CueEditorDialog.tsx — Create and modify cues
import React, { useState } from 'react';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';
import {
  Cue,
  CueType,
  ImageFitMode,
  TransitionType,
  VideoEndBehavior,
  AudioVisualBehavior,
  TextConfig,
  FollowAction,
} from '@shared/types';
import { IconClose } from './Icons';
import { Modal } from './Modal';

interface CueEditorDialogProps {
  cue: Cue;
  onClose: () => void;
}

export const CueEditorDialog: React.FC<CueEditorDialogProps> = ({ cue, onClose }) => {
  const { t } = useLocale();
  const updateCue = useStore((s) => s.updateCue);
  const groups = useStore((s) => s.groups);
  const allCues = useStore((s) => s.cues);

  const [title, setTitle] = useState(cue.title);
  const [type, setType] = useState<CueType>(cue.type);
  const [mediaPath, setMediaPath] = useState(cue.mediaPath);
  const [notes, setNotes] = useState(cue.notes);
  const [groupId, setGroupId] = useState<string | undefined>(cue.groupId);
  const [transition, setTransition] = useState<TransitionType>(cue.transition || 'cut');
  const [transitionDuration, setTransitionDuration] = useState(cue.transitionDuration || 300);
  const [loop, setLoop] = useState(cue.loop || false);
  const [imageFit, setImageFit] = useState<ImageFitMode>(cue.imageFit || 'fit');
  const [videoEndBehavior, setVideoEndBehavior] = useState<VideoEndBehavior>(
    cue.videoEndBehavior || 'hold'
  );
  const [audioVisualBehavior, setAudioVisualBehavior] = useState<AudioVisualBehavior>(
    cue.audioVisualBehavior || 'keep'
  );
  const [audioVisualTargetId, setAudioVisualTargetId] = useState<string>(
    cue.audioVisualTargetId || ''
  );

  // Auto-sequence
  const [autoSequenceEnabled, setAutoSequenceEnabled] = useState(
    cue.autoSequence?.enabled || false
  );
  const [autoSequenceInterval, setAutoSequenceInterval] = useState(
    cue.autoSequence?.intervalSeconds || 15
  );

  // Follow Action
  const [followAction, setFollowAction] = useState<FollowAction>(
    cue.followAction?.action || 'none'
  );
  const [followActionTarget, setFollowActionTarget] = useState<string>(
    cue.followAction?.targetCueId || ''
  );
  const [followActionDelay, setFollowActionDelay] = useState<number>(
    Math.round((cue.followAction?.delayMs || 0) / 1000)
  );

  // Text Config
  const [textContent, setTextContent] = useState<TextConfig>(
    cue.textConfig || {
      title: cue.title,
      subtitle: '',
      body: '',
      alignment: 'center',
      fontSize: 48,
      textColor: '#ffffff',
      backgroundColor: '#000000',
    }
  );

  const handleBrowseMedia = async () => {
    try {
      const res = await window.api.showOpenDialog({
        title: 'Select Media File',
        properties: ['openFile'],
        filters: [
          {
            name: 'All Supported Media',
            extensions: ['jpg', 'jpeg', 'png', 'webp', 'mp4', 'webm', 'mp3', 'wav', 'm4a'],
          },
          { name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] },
          { name: 'Videos', extensions: ['mp4', 'webm'] },
          { name: 'Audio', extensions: ['mp3', 'wav', 'm4a'] },
        ],
      });
      if (res && !res.canceled && res.filePaths[0]) {
        const p = res.filePaths[0];
        setMediaPath(p);
        if (!title || title.startsWith('Cue ')) {
          const parts = p.split(/[/\\]/);
          setTitle(parts[parts.length - 1]);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSave = () => {
    updateCue(cue.id, {
      title,
      type,
      mediaPath,
      notes,
      groupId: groupId || undefined,
      transition,
      transitionDuration,
      loop,
      imageFit,
      videoEndBehavior,
      audioVisualBehavior: type === 'audio' || type === 'bgm' ? audioVisualBehavior : undefined,
      audioVisualTargetId: type === 'audio' || type === 'bgm' ? audioVisualTargetId || undefined : undefined,
      autoSequence: autoSequenceEnabled
        ? {
            enabled: true,
            intervalSeconds: autoSequenceInterval,
          }
        : undefined,
      followAction:
        followAction !== 'none'
          ? {
              action: followAction,
              targetCueId: followActionTarget || undefined,
              delayMs: followActionDelay * 1000,
            }
          : undefined,
      textConfig: type === 'text' ? textContent : undefined,
      status: mediaPath
        ? 'ready'
        : type === 'text' || type === 'black' || type === 'blank'
        ? 'ready'
        : 'not-tested',
    });
    onClose();
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      className="dialog--wide"
      style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
    >
      <div className="dialog__header">
        <span>
          {t('cueEditor.title')} ({cue.number})
        </span>
        <button className="btn btn--icon" onClick={onClose}>
          <IconClose size={16} />
        </button>
      </div>

        <div className="dialog__body" style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
          {/* Title & Type */}
          <div className="form-row">
            <div className="form-group" style={{ flex: 2 }}>
              <label className="form-label">{t('cueEditor.cueTitle')}</label>
              <input
                type="text"
                className="form-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">{t('cueEditor.type')}</label>
              <select
                className="form-select"
                value={type}
                onChange={(e) => setType(e.target.value as CueType)}
              >
                <option value="image">{t('cueTypes.image')}</option>
                <option value="video">{t('cueTypes.video')}</option>
                <option value="audio">{t('cueTypes.audio')}</option>
                <option value="text">{t('cueTypes.text')}</option>
                <option value="black">{t('cueTypes.black')}</option>
                <option value="blank">{t('cueTypes.blank')}</option>
              </select>
            </div>
          </div>

          {/* Group Membership */}
          {groups.length > 0 && (
            <div className="form-group">
              <label className="form-label">{t('groups.group') || 'Group / Act'}</label>
              <select
                className="form-select"
                value={groupId || ''}
                onChange={(e) => setGroupId(e.target.value || undefined)}
              >
                <option value="">{t('groups.none') || '(Ungrouped)'}</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Media selector if relevant */}
          {(type === 'image' || type === 'video' || type === 'audio') && (
            <div className="form-group">
              <label className="form-label">{t('cueEditor.mediaFile')}</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="form-input"
                  value={mediaPath}
                  onChange={(e) => setMediaPath(e.target.value)}
                  placeholder="C:\events\media\intro.mp4"
                />
                <button className="btn btn--primary" onClick={handleBrowseMedia}>
                  {t('cueEditor.browse')}
                </button>
              </div>
            </div>
          )}

          {/* Image Fit */}
          {type === 'image' && (
            <div className="form-group">
              <label className="form-label">{t('cueEditor.imageFit')}</label>
              <select
                className="form-select"
                value={imageFit}
                onChange={(e) => setImageFit(e.target.value as ImageFitMode)}
              >
                <option value="fit">{t('settings.fit')} (Preserve Aspect Ratio)</option>
                <option value="fill">{t('settings.fill')}</option>
                <option value="stretch">{t('settings.stretch')}</option>
                <option value="actual">{t('settings.actualSize')}</option>
              </select>
            </div>
          )}

          {/* Video Options */}
          {type === 'video' && (
            <div className="form-row">
              <div className="form-group" style={{ flex: 2 }}>
                <label className="form-label">{t('cueEditor.videoEnd')}</label>
                <select
                  className="form-select"
                  value={videoEndBehavior}
                  onChange={(e) => setVideoEndBehavior(e.target.value as VideoEndBehavior)}
                >
                  <option value="hold">{t('settings.holdLastFrame')}</option>
                  <option value="black">{t('settings.goBlack')}</option>
                  <option value="advance">{t('settings.advanceNext')}</option>
                  <option value="return-default">{t('settings.returnDefaultImage') || 'Return to Default Image'}</option>
                  <option value="follow-action">{t('cueEditor.triggerFollowAction') || 'Trigger Follow Action'}</option>
                </select>
              </div>

              <div className="form-group" style={{ flex: 1, display: 'flex', alignItems: 'center', paddingTop: 24 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={loop}
                    onChange={(e) => setLoop(e.target.checked)}
                  />
                  <span>{t('cueEditor.loopVideo') || 'Loop Video'}</span>
                </label>
              </div>
            </div>
          )}

          {/* Audio Visual Bus Link Options */}
          {(type === 'audio' || type === 'bgm') && (
            <div className="form-group" style={{ marginBottom: 16 }}>
              <label className="form-label">
                {t('cueEditor.audioVisualBehavior') || 'Audience Output Visual while Playing'}
              </label>
              <select
                className="form-select"
                value={audioVisualBehavior}
                onChange={(e) => setAudioVisualBehavior(e.target.value as AudioVisualBehavior)}
              >
                <option value="keep">
                  {t('cueEditor.audioVisualKeep') || 'Keep Current Program Visual (Default / Recommended)'}
                </option>
                <option value="return-default">
                  {t('cueEditor.audioVisualDefault') || 'Show Venue Default Return Image'}
                </option>
                <option value="black">
                  {t('cueEditor.audioVisualBlack') || 'Show Black Screen on Output'}
                </option>
              </select>
            </div>
          )}

          {/* Text/Title Card Configuration */}
          {type === 'text' && (
            <div
              style={{
                padding: 12,
                backgroundColor: 'var(--bg-surface)',
                borderRadius: 'var(--radius)',
                marginBottom: 12,
              }}
            >
              <div className="form-group">
                <label className="form-label">{t('cueEditor.textTitle')}</label>
                <input
                  type="text"
                  className="form-input"
                  value={textContent.title}
                  onChange={(e) => setTextContent({ ...textContent, title: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('cueEditor.textSubtitle')}</label>
                <input
                  type="text"
                  className="form-input"
                  value={textContent.subtitle}
                  onChange={(e) => setTextContent({ ...textContent, subtitle: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('cueEditor.textBody')}</label>
                <textarea
                  className="form-textarea"
                  value={textContent.body}
                  onChange={(e) => setTextContent({ ...textContent, body: e.target.value })}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">{t('cueEditor.textAlign')}</label>
                  <select
                    className="form-select"
                    value={textContent.alignment}
                    onChange={(e) =>
                      setTextContent({
                        ...textContent,
                        alignment: e.target.value as 'left' | 'center' | 'right',
                      })
                    }
                  >
                    <option value="center">Center</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">{t('cueEditor.fontSize')}</label>
                  <input
                    type="number"
                    className="form-input"
                    value={textContent.fontSize}
                    onChange={(e) =>
                      setTextContent({ ...textContent, fontSize: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {/* Transition */}
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">{t('cueEditor.transition')}</label>
              <select
                className="form-select"
                value={transition}
                onChange={(e) => setTransition(e.target.value as TransitionType)}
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

            <div className="form-group">
              <label className="form-label">{t('cueEditor.transitionDuration')} (ms)</label>
              <input
                type="number"
                className="form-input"
                value={transitionDuration}
                onChange={(e) => setTransitionDuration(Number(e.target.value))}
                min={0}
                max={5000}
                step={50}
              />
            </div>
          </div>

          {/* Auto Sequence Settings */}
          <div
            style={{
              padding: 12,
              backgroundColor: 'var(--bg-surface)',
              borderRadius: 'var(--radius)',
              marginBottom: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 500, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={autoSequenceEnabled}
                  onChange={(e) => setAutoSequenceEnabled(e.target.checked)}
                />
                <span>{t('autoSequence.enableForCue') || 'Auto-Sequence this cue'}</span>
              </label>

              {autoSequenceEnabled && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {t('autoSequence.interval') || 'Interval'}:
                  </span>
                  <input
                    type="number"
                    className="input"
                    style={{ width: 70, padding: '3px 6px', fontSize: 12 }}
                    value={autoSequenceInterval}
                    onChange={(e) => setAutoSequenceInterval(Math.max(1, parseInt(e.target.value, 10) || 15))}
                    min={1}
                  />
                  <span style={{ fontSize: 12 }}>s</span>
                </div>
              )}
            </div>
          </div>

          {/* Follow Action */}
          <div
            style={{
              padding: 12,
              backgroundColor: 'var(--bg-surface)',
              borderRadius: 'var(--radius)',
              marginBottom: 12,
            }}
          >
            <label className="form-label" style={{ marginBottom: 6 }}>
              {t('cueEditor.followAction') || 'Follow Action (Automated next step)'}
            </label>
            <div className="form-row">
              <div className="form-group" style={{ flex: 1 }}>
                <select
                  className="form-select"
                  value={followAction}
                  onChange={(e) => setFollowAction(e.target.value as FollowAction)}
                >
                  <option value="none">{t('cueEditor.followNone') || 'None (Wait for operator)'}</option>
                  <option value="next">{t('cueEditor.followNext') || 'Next Cue'}</option>
                  <option value="cue">{t('cueEditor.followSpecific') || 'Specific Cue...'}</option>
                  <option value="default-image">{t('cueEditor.followDefaultImage') || 'Return to Default Image'}</option>
                  <option value="black">{t('cueEditor.followBlack') || 'Blackout Output'}</option>
                </select>
              </div>

              {followAction === 'cue' && (
                <div className="form-group" style={{ flex: 1 }}>
                  <select
                    className="form-select"
                    value={followActionTarget}
                    onChange={(e) => setFollowActionTarget(e.target.value)}
                  >
                    <option value="">{t('cueEditor.selectTargetCue') || 'Select Target Cue...'}</option>
                    {allCues
                      .filter((c) => c.id !== cue.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.number}. {c.title}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {followAction !== 'none' && (
                <div className="form-group" style={{ width: 110 }}>
                  <label style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block', marginBottom: 2 }}>
                    Delay (sec)
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    value={followActionDelay}
                    onChange={(e) => setFollowActionDelay(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    min={0}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Operator Notes */}
          <div className="form-group">
            <label className="form-label">{t('cueEditor.notes')}</label>
            <textarea
              className="form-textarea"
              placeholder="e.g. Wait for speaker introduction before triggering next cue"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <div className="dialog__footer">
          <button className="btn btn--primary" onClick={handleSave}>
            {t('cueEditor.save')}
          </button>
          <button className="btn" onClick={onClose}>
            {t('cueEditor.cancel')}
          </button>
        </div>
    </Modal>
  );
};
