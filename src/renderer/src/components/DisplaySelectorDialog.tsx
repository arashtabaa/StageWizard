import React, { useEffect } from 'react';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';
import { IconClose, IconRefresh, IconDisplay, IconCheck, IconWarning } from './Icons';
import { Modal } from './Modal';

interface DisplaySelectorDialogProps {
  onClose: () => void;
}

export const DisplaySelectorDialog: React.FC<DisplaySelectorDialogProps> = ({ onClose }) => {
  const { t } = useLocale();
  const displays = useStore((s) => s.displays);
  const setDisplays = useStore((s) => s.setDisplays);
  const selectedDisplayId = useStore((s) => s.selectedDisplayId);
  const setSelectedDisplay = useStore((s) => s.setSelectedDisplay);
  const outputOpen = useStore((s) => s.outputOpen);

  const fetchDisplays = async () => {
    try {
      const list = await window.api.getDisplays();
      setDisplays(list);
    } catch (err) {
      console.error('Failed to fetch displays:', err);
    }
  };

  useEffect(() => {
    fetchDisplays();
  }, []);

  const handleIdentify = () => {
    window.api.identifyDisplays();
  };

  const handleSelectDisplay = (id: number) => {
    setSelectedDisplay(id);
    window.api.setOutputDisplay(id);
  };

  const handleOpenOutput = () => {
    window.api.openOutput(selectedDisplayId || undefined);
  };

  const handleCloseOutput = () => {
    window.api.closeOutput();
  };

  const handleMovableOutput = () => {
    window.api.openMovableOutput();
  };

  const handleFullscreenHere = () => {
    window.api.fullscreenOutput();
  };

  // Determine currently selected display object
  const currentSelectedDisplay = selectedDisplayId !== null
    ? displays.find((d) => d.id === selectedDisplayId)
    : undefined;

  // Check if previously selected display disconnected
  const isSelectedDisplayDisconnected = selectedDisplayId !== null && displays.length > 0 && !currentSelectedDisplay;

  return (
    <Modal isOpen={true} onClose={onClose} className="dialog--wide">
      <div className="dialog__header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <IconDisplay size={18} color="var(--accent)" />
          <span>{t('output.selectOutputDisplay') || 'Select Output Display...'}</span>
        </div>
        <button className="btn btn--icon" onClick={onClose} aria-label={t('common.close') || 'Close'}>
          <IconClose size={16} />
        </button>
      </div>

      <div className="dialog__body">
        {/* Warning: Previously selected display is disconnected */}
        {isSelectedDisplayDisconnected && (
          <div
            style={{
              padding: '10px 14px',
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid var(--danger, #ef4444)',
              borderRadius: 'var(--radius)',
              marginBottom: 14,
              color: 'var(--danger, #ef4444)',
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <IconWarning size={20} />
            <div>
              <strong>Previously selected output display was disconnected!</strong>
              <div style={{ fontSize: 11, marginTop: 2, opacity: 0.9 }}>
                Please select an active display below or use Windowed Output Test mode.
              </div>
            </div>
          </div>
        )}

        {/* Guidance: Single display detected */}
        {displays.length === 1 && (
          <div
            style={{
              padding: '12px 14px',
              backgroundColor: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid var(--warning, #f59e0b)',
              borderRadius: 'var(--radius)',
              marginBottom: 14,
              color: 'var(--warning, #f59e0b)',
              fontSize: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <IconWarning size={16} />
              <span>{t('output.singleDisplayWarning') || 'No secondary display detected'}</span>
            </div>
            <div style={{ marginTop: 6, fontSize: 11, color: 'var(--text-secondary)' }}>
              Press <strong>Win + P</strong> and select <strong>Extend</strong> to connect an external projector, monitor, or HDMI screen.
            </div>
          </div>
        )}

        {/* Header Controls: Description & Quick Actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
            Connected displays detected by system ({displays.length}):
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn--sm"
              onClick={fetchDisplays}
              title={t('display.refresh') || 'Refresh Displays'}
            >
              <IconRefresh size={14} />
              <span>{t('display.refresh') || 'Refresh Displays'}</span>
            </button>
            <button
              type="button"
              className="btn btn--sm btn--primary"
              onClick={handleIdentify}
              title={t('display.identify') || 'Identify Displays'}
            >
              <span>{t('display.identify') || 'Identify Displays'}</span>
            </button>
          </div>
        </div>

        {/* Display Cards List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          {displays.map((disp, idx) => {
            const isSelected = selectedDisplayId === disp.id;
            const res = `${disp.bounds.width}×${disp.bounds.height}`;
            const scale = `${Math.round(disp.scaleFactor * 100)}%`;
            const boundsStr = `x: ${disp.bounds.x}, y: ${disp.bounds.y}`;

            return (
              <div
                key={disp.id}
                onClick={() => handleSelectDisplay(disp.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 16px',
                  backgroundColor: isSelected ? 'var(--bg-surface)' : 'var(--bg-tertiary)',
                  border: `2px solid ${isSelected ? 'var(--accent)' : 'var(--border)'}`,
                  borderRadius: 'var(--radius)',
                  cursor: 'pointer',
                  transition: 'all 150ms ease',
                  boxShadow: isSelected ? '0 0 12px rgba(59, 130, 246, 0.25)' : 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 'var(--radius)',
                      backgroundColor: isSelected ? 'rgba(59, 130, 246, 0.15)' : 'var(--bg-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <IconDisplay size={24} color={isSelected ? 'var(--accent)' : 'var(--text-muted)'} />
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <strong style={{ fontSize: 13, color: 'var(--text-primary)' }}>
                        {disp.label || `${t('display.display') || 'Display'} ${idx + 1}`}
                      </strong>
                      {disp.isPrimary ? (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '2px 6px',
                            borderRadius: 3,
                            backgroundColor: 'rgba(16, 185, 129, 0.15)',
                            color: '#10b981',
                            textTransform: 'uppercase',
                          }}
                        >
                          {t('output.primary') || 'Primary'}
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '2px 6px',
                            borderRadius: 3,
                            backgroundColor: 'rgba(59, 130, 246, 0.15)',
                            color: '#3b82f6',
                            textTransform: 'uppercase',
                          }}
                        >
                          {t('output.secondary') || 'Secondary'}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>{res}</span>
                      <span>Scale: {scale}</span>
                      <span style={{ color: 'var(--text-muted)' }}>Bounds: ({boundsStr})</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {disp.isPrimary && (
                    <span
                      style={{
                        fontSize: 10,
                        padding: '3px 8px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-secondary)',
                        color: 'var(--text-muted)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      {t('output.operatorDisplay') || '[Operator Display]'}
                    </span>
                  )}
                  {isSelected && (
                    <span
                      style={{
                        fontSize: 11,
                        color: 'var(--accent)',
                        fontWeight: 700,
                        backgroundColor: 'rgba(59, 130, 246, 0.15)',
                        padding: '4px 10px',
                        borderRadius: 'var(--radius-sm)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <IconCheck size={14} />
                      <span>{t('output.selectedOutputDisplay') || 'Selected Output Display'}</span>
                    </span>
                  )}
                  {isSelected && outputOpen && (
                    <span
                      style={{
                        fontSize: 10,
                        padding: '3px 8px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'rgba(34, 197, 94, 0.2)',
                        color: '#22c55e',
                        fontWeight: 700,
                        border: '1px solid #22c55e',
                      }}
                    >
                      {t('output.outputWindowOpen') || '[Output Window Open]'}
                    </span>
                  )}
                  {!isSelected && (
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectDisplay(disp.id);
                      }}
                    >
                      {t('output.selectAsOutput') || '[Select as Output]'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Fallback & Emergency Testing Options */}
        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
              {t('menu.emergencyOutput') || 'Emergency & Single-Display Testing'}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn--sm"
              onClick={handleMovableOutput}
              title="Open a resizable window on the desktop for operator testing without an external screen"
            >
              {t('output.windowedTest') || 'Windowed Output Test'}
            </button>
            <button
              type="button"
              className="btn btn--sm"
              onClick={handleFullscreenHere}
              title="Fullscreen the audience window on whichever display it is currently sitting on"
            >
              {t('output.fullscreenHere') || 'Fullscreen Here (Emergency)'}
            </button>
          </div>
        </div>
      </div>

      <div className="dialog__footer">
        {outputOpen ? (
          <button type="button" className="btn btn--danger" onClick={handleCloseOutput}>
            {t('output.closeOutput') || 'Close Output'}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--primary"
            onClick={handleOpenOutput}
            disabled={displays.length === 1 && !selectedDisplayId}
            title={displays.length === 1 && !selectedDisplayId ? 'Normal Open Output is disabled on single-display setups. Connect an external projector or use Windowed Output Test.' : ''}
          >
            {t('output.openOutput') || 'Open Output'}
          </button>
        )}
        <button type="button" className="btn" onClick={onClose}>
          {t('common.close') || 'Close'}
        </button>
      </div>
    </Modal>
  );
};
