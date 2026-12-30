// src/renderer/src/components/MenuBar.tsx — Top application menu bar with i18n
import React, { useState, useEffect, useRef } from 'react';
import { useLocale } from '../hooks/useLocale';

interface MenuBarProps {
  onAction: (action: string) => void;
}

interface MenuItemDef {
  id: string;
  labelKey: string;
  shortcut?: string;
  separator?: boolean;
}

interface MenuDef {
  id: string;
  labelKey: string;
  items: MenuItemDef[];
}

export const MenuBar: React.FC<MenuBarProps> = ({ onAction }) => {
  const { t } = useLocale();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const menuBarRef = useRef<HTMLDivElement>(null);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const menus: MenuDef[] = [
    {
      id: 'file',
      labelKey: 'menu.file',
      items: [
        { id: 'new-project', labelKey: 'menu.newProject', shortcut: 'Ctrl+N' },
        { id: 'open-project', labelKey: 'menu.openProject', shortcut: 'Ctrl+O' },
        { id: 'save-project', labelKey: 'menu.save', shortcut: 'Ctrl+S' },
        { id: 'save-project-as', labelKey: 'menu.saveAs', shortcut: 'Ctrl+Shift+S' },
        { id: 'sep1', labelKey: '', separator: true },
        { id: 'export-portable', labelKey: 'menu.exportPortable', shortcut: 'Ctrl+E' },
        { id: 'import-portable', labelKey: 'menu.importPortable' },
        { id: 'sep-port', labelKey: '', separator: true },
        { id: 'import-media', labelKey: 'menu.importMedia', shortcut: 'Ctrl+I' },
        { id: 'sep2', labelKey: '', separator: true },
        { id: 'exit', labelKey: 'menu.exit', shortcut: 'Alt+F4' },
      ],
    },
    {
      id: 'cue',
      labelKey: 'menu.cue',
      items: [
        { id: 'add-cue', labelKey: 'menu.addCue', shortcut: 'Ctrl+Shift+A' },
        { id: 'duplicate-cue', labelKey: 'menu.duplicateCue', shortcut: 'Ctrl+D' },
        { id: 'remove-cue', labelKey: 'menu.removeCue', shortcut: 'Delete' },
        { id: 'sep-cue-1', labelKey: '', separator: true },
        { id: 'move-cue-up', labelKey: 'menu.moveUp', shortcut: 'Ctrl+Up' },
        { id: 'move-cue-down', labelKey: 'menu.moveDown', shortcut: 'Ctrl+Down' },
        { id: 'sep-cue-2', labelKey: '', separator: true },
        { id: 'go-live', labelKey: 'menu.goLive', shortcut: 'F5' },
        { id: 'prev-cue', labelKey: 'menu.previousCue', shortcut: 'F6' },
        { id: 'next-cue', labelKey: 'menu.nextCue', shortcut: 'F7' },
      ],
    },
    {
      id: 'output',
      labelKey: 'menu.output',
      items: [
        { id: 'select-display', labelKey: 'menu.selectOutputDisplay', shortcut: 'F11' },
        { id: 'open-output', labelKey: 'menu.openOutput', shortcut: 'F10' },
        { id: 'close-output', labelKey: 'menu.closeOutput', shortcut: 'Shift+F10' },
        { id: 'identify-displays', labelKey: 'menu.identifyDisplays', shortcut: 'F12' },
        { id: 'refresh-displays', labelKey: 'menu.refreshDisplays' },
        { id: 'projector-test', labelKey: 'menu.projectorTest' },
        { id: 'freeze', labelKey: 'menu.freeze', shortcut: 'F8' },
        { id: 'blackout', labelKey: 'menu.blackout', shortcut: 'F9' },
        { id: 'emergency-output', labelKey: 'menu.emergencyOutput' },
      ],
    },
    {
      id: 'tools',
      labelKey: 'menu.tools',
      items: [
        { id: 'test-center', labelKey: 'menu.testCenter' },
        { id: 'preflight-check', labelKey: 'menu.preflightCheck' },
        { id: 'media-check', labelKey: 'menu.mediaCheck' },
        { id: 'audio-test', labelKey: 'menu.audioTest' },
        { id: 'video-test', labelKey: 'menu.videoTest' },
        { id: 'sep-tools-1', labelKey: '', separator: true },
        { id: 'settings', labelKey: 'menu.settings', shortcut: 'Ctrl+,' },
      ],
    },
    {
      id: 'view',
      labelKey: 'menu.view',
      items: [
        { id: 'toggle-sidebar', labelKey: 'menu.toggleSidebar' },
        { id: 'toggle-preview', labelKey: 'menu.togglePreview' },
        { id: 'reset-layout', labelKey: 'menu.resetLayout' },
        { id: 'sep-view-theme', labelKey: '', separator: true },
        { id: 'theme-dark', labelKey: 'settings.themeDark' },
        { id: 'theme-midnight', labelKey: 'settings.themeMidnight' },
        { id: 'theme-graphite', labelKey: 'settings.themeGraphite' },
        { id: 'theme-light', labelKey: 'settings.themeLight' },
        { id: 'theme-system', labelKey: 'settings.themeSystem' },
      ],
    },
    {
      id: 'help',
      labelKey: 'menu.help',
      items: [
        { id: 'keyboard-shortcuts', labelKey: 'menu.keyboardShortcuts', shortcut: 'F1' },
        { id: 'check-updates', labelKey: 'menu.checkForUpdates' },
        { id: 'about', labelKey: 'menu.about' },
      ],
    },
  ];

  const handleItemClick = (actionId: string) => {
    setOpenMenu(null);
    onAction(actionId);
  };

  return (
    <div className="menu-bar" ref={menuBarRef} role="menubar">
      {menus.map((m) => {
        const isOpen = openMenu === m.id;
        return (
          <div key={m.id} style={{ position: 'relative' }}>
            <button
              className="menu-bar__item"
              onClick={() => setOpenMenu(isOpen ? null : m.id)}
              onMouseEnter={() => {
                if (openMenu !== null) setOpenMenu(m.id);
              }}
              aria-expanded={isOpen}
            >
              {t(m.labelKey)}
            </button>
            {isOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  insetInlineStart: 0,
                  backgroundColor: 'var(--bg-secondary)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  boxShadow: 'var(--shadow-lg)',
                  zIndex: 200,
                  minWidth: 180,
                  padding: '4px 0',
                }}
              >
                {m.items.map((item, idx) => {
                  if (item.separator) {
                    return (
                      <div
                        key={`sep-${idx}`}
                        style={{
                          height: 1,
                          backgroundColor: 'var(--border-subtle)',
                          margin: '4px 0',
                        }}
                      />
                    );
                  }
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleItemClick(item.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        width: '100%',
                        padding: '6px 12px',
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-primary)',
                        fontSize: 12,
                        cursor: 'pointer',
                        textAlign: 'inherit',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = 'transparent';
                      }}
                    >
                      <span>{t(item.labelKey)}</span>
                      {item.shortcut && (
                        <span
                          style={{
                            color: 'var(--text-muted)',
                            fontSize: 11,
                            fontFamily: 'var(--font-mono)',
                            direction: 'ltr',
                          }}
                        >
                          {item.shortcut}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
