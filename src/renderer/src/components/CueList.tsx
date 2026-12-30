// src/renderer/src/components/CueList.tsx — Rundown list of cues with groups, responsive batch actions & context menu
import React, { useState, useRef, useEffect } from 'react';
import {
  IconImage,
  IconVideo,
  IconAudio,
  IconText,
  IconBlackScreen,
  IconMusic,
  IconTrash,
  IconCopy,
  IconEdit,
  IconGripVertical,
  IconSearch,
  IconFolder,
  IconFolderOpen,
  IconChevronDown,
  IconChevronUp,
  IconCheckSquare,
  IconSquare,
  IconPlay,
  IconMoreVertical,
} from './Icons';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store/useStore';
import { Cue, CueType, CueGroup } from '@shared/types';
import { resolveMediaSource } from '@shared/mediaUrl';
import { BatchRenameDialog } from './BatchRenameDialog';
import { CreateGroupDialog } from './CreateGroupDialog';
import { Modal } from './Modal';

interface CueListProps {
  onEditCue: (cue: Cue) => void;
  sidebarWidth?: number;
}

export const CueList: React.FC<CueListProps> = ({ onEditCue, sidebarWidth = 340 }) => {
  const { t, isRTL } = useLocale();
  const cues = useStore((s) => s.cues);
  const groups = useStore((s) => s.groups);
  const selectedCueId = useStore((s) => s.selectedCueId);
  const selectedCueIds = useStore((s) => s.selectedCueIds);
  const liveCueId = useStore((s) => s.liveCueId);
  const previewCueId = useStore((s) => s.previewCueId);
  const selectCue = useStore((s) => s.selectCue);
  const toggleCueSelection = useStore((s) => s.toggleCueSelection);
  const selectCueRange = useStore((s) => s.selectCueRange);
  const selectAllCues = useStore((s) => s.selectAllCues);
  const clearCueSelection = useStore((s) => s.clearCueSelection);
  const removeCue = useStore((s) => s.removeCue);
  const duplicateCue = useStore((s) => s.duplicateCue);
  const reorderCues = useStore((s) => s.reorderCues);
  const addCue = useStore((s) => s.addCue);
  const addGroup = useStore((s) => s.addGroup);
  const updateGroup = useStore((s) => s.updateGroup);
  const toggleGroupCollapse = useStore((s) => s.toggleGroupCollapse);
  const removeGroup = useStore((s) => s.removeGroup);
  const assignCuesToGroup = useStore((s) => s.assignCuesToGroup);
  const createGroupFromSelection = useStore((s) => s.createGroupFromSelection);
  const batchRename = useStore((s) => s.batchRename);
  const startAutoSequence = useStore((s) => s.startAutoSequence);

  const [searchQuery, setSearchQuery] = useState('');
  const [draggedCueIndex, setDraggedCueIndex] = useState<number | null>(null);
  const [showBatchRename, setShowBatchRename] = useState(false);
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [showMoveGroupMenu, setShowMoveGroupMenu] = useState(false);

  // Group context menu & delete modal state
  const [activeGroupMenuId, setActiveGroupMenuId] = useState<string | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [renameGroupValue, setRenameGroupValue] = useState('');
  const [groupToDelete, setGroupToDelete] = useState<CueGroup | null>(null);
  const [dragOverGroupId, setDragOverGroupId] = useState<string | null>(null);

  const isNarrow = sidebarWidth < 320;

  // Close menus when clicking outside
  useEffect(() => {
    if (!activeGroupMenuId && !showMoveGroupMenu) return;
    const handleClick = () => {
      setActiveGroupMenuId(null);
      setShowMoveGroupMenu(false);
    };
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, [activeGroupMenuId, showMoveGroupMenu]);

  // Escape key handler to clear multi-selection
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showMoveGroupMenu) {
          setShowMoveGroupMenu(false);
        } else if (selectedCueIds.length > 0) {
          clearCueSelection();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showMoveGroupMenu, selectedCueIds, clearCueSelection]);

  const getCueIcon = (type: CueType) => {
    switch (type) {
      case 'image':
        return <IconImage size={15} />;
      case 'video':
        return <IconVideo size={15} />;
      case 'audio':
        return <IconAudio size={15} />;
      case 'bgm':
        return <IconMusic size={15} />;
      case 'text':
        return <IconText size={15} />;
      case 'black':
      case 'blank':
        return <IconBlackScreen size={15} />;
      default:
        return <IconImage size={15} />;
    }
  };

  const filteredCues = cues.filter((c) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.title.toLowerCase().includes(q) ||
      c.notes.toLowerCase().includes(q) ||
      String(c.number).includes(q)
    );
  });

  // Reorder & Group Drag and Drop
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedCueIndex(index);
    const cue = cues[index];
    if (cue) {
      const movingIds = selectedCueIds.includes(cue.id) ? selectedCueIds : [cue.id];
      const payload = JSON.stringify({ cueIds: movingIds });
      try {
        e.dataTransfer.setData('application/json', payload);
      } catch {}
      try {
        e.dataTransfer.setData('text/plain', payload);
      } catch {}
    }
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOverItem = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedCueIndex === null || draggedCueIndex === targetIndex) return;
    reorderCues(draggedCueIndex, targetIndex);
    setDraggedCueIndex(targetIndex);
  };

  const handleDragEnd = () => {
    setDraggedCueIndex(null);
    setDragOverGroupId(null);
  };

  const handleGroupDragOver = (e: React.DragEvent, groupId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragOverGroupId !== groupId) {
      setDragOverGroupId(groupId);
    }
  };

  const handleGroupDragLeave = (e: React.DragEvent, groupId: string) => {
    e.preventDefault();
    if (dragOverGroupId === groupId) {
      setDragOverGroupId(null);
    }
  };

  const handleGroupDrop = (e: React.DragEvent, groupId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverGroupId(null);
    try {
      const dataStr = e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
      if (dataStr) {
        const parsed = JSON.parse(dataStr);
        if (parsed.cueIds && Array.isArray(parsed.cueIds)) {
          assignCuesToGroup(parsed.cueIds, groupId);
          return;
        }
      }
    } catch {}

    if (draggedCueIndex !== null && cues[draggedCueIndex]) {
      const draggedCue = cues[draggedCueIndex];
      const movingIds = selectedCueIds.includes(draggedCue.id) && selectedCueIds.length > 0
        ? selectedCueIds
        : [draggedCue.id];
      assignCuesToGroup(movingIds, groupId);
    }
  };

  const handleSaveRenameGroup = (groupId: string) => {
    if (renameGroupValue.trim()) {
      updateGroup(groupId, { name: renameGroupValue.trim() });
    }
    setEditingGroupId(null);
    setRenameGroupValue('');
  };

  const selectedCuesList = cues.filter((c) => selectedCueIds.includes(c.id));

  // Render a single cue item row
  const renderCueItem = (cue: Cue, index: number) => {
    const isLive = cue.id === liveCueId;
    const isChecked = selectedCueIds.includes(cue.id);
    const isSelected = isChecked;
    const isFocused = cue.id === selectedCueId || cue.id === previewCueId;
    const isPreview = cue.id === previewCueId && !isLive;
    const isMissing = cue.status === 'missing';
    const isError = cue.status === 'error';

    let itemClass = 'cue-item';
    if (isLive) itemClass += ' cue-item--live';
    else if (isChecked) itemClass += ' cue-item--checked cue-item--selected';
    else if (isPreview) itemClass += ' cue-item--next';
    else if (isFocused) itemClass += ' cue-item--preview-focused';

    if (isMissing) itemClass += ' cue-item--missing';
    if (isError) itemClass += ' cue-item--error';

    return (
      <div
        key={cue.id}
        className={itemClass}
        draggable
        onDragStart={(e) => handleDragStart(e, index)}
        onDragOver={(e) => handleDragOverItem(e, index)}
        onDragEnd={handleDragEnd}
        onClick={(e) => {
          e.stopPropagation();
          if (e.shiftKey) {
            selectCueRange(cue.id);
          } else if (e.ctrlKey || e.metaKey) {
            toggleCueSelection(cue.id, true);
          } else {
            selectCue(cue.id);
          }
        }}
        onDoubleClick={() => onEditCue(cue)}
      >
        <span
          style={{
            cursor: 'pointer',
            opacity: isChecked ? 1 : 0.35,
            display: 'flex',
            alignItems: 'center',
            flexShrink: 0,
          }}
          onClick={(e) => {
            e.stopPropagation();
            toggleCueSelection(cue.id, true);
          }}
          title={isChecked ? t('common.clear') || 'Deselect' : t('common.selected') || 'Select'}
        >
          {isChecked ? <IconCheckSquare size={14} /> : <IconSquare size={14} />}
        </span>

        <span style={{ cursor: 'grab', opacity: 0.35, flexShrink: 0 }} title="Drag to reorder">
          <IconGripVertical size={13} />
        </span>

        <span className="cue-item__number">{cue.number}</span>

        {/* Cue Visual Thumbnail / Icon */}
        <span
          className="cue-item__type cue-item__thumbnail-container"
          title={cue.type}
          style={{
            width: 28,
            height: 22,
            borderRadius: 3,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-subtle)',
            flexShrink: 0,
          }}
        >
          {cue.type === 'image' && cue.mediaPath ? (
            <img
              src={resolveMediaSource(cue.mediaPath)}
              alt=""
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              onError={(e) => {
                // Fallback to icon on error
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          ) : cue.type === 'video' && cue.mediaPath ? (
            <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <video
                src={resolveMediaSource(cue.mediaPath)}
                muted
                preload="metadata"
                style={{ width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' }}
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
              <span style={{ position: 'absolute', opacity: 0.8, pointerEvents: 'none' }}>
                <IconVideo size={11} />
              </span>
            </div>
          ) : (
            getCueIcon(cue.type)
          )}
        </span>

        <div className="cue-item__info">
          <div className="cue-item__title">{cue.title}</div>
          {cue.notes && <div className="cue-item__subtitle">{cue.notes}</div>}
        </div>

        <div className="cue-item__status">
          {cue.autoSequence?.enabled && (
            <span
              className="status-badge"
              style={{
                fontSize: 9,
                padding: '1px 3px',
                backgroundColor: 'rgba(59, 130, 246, 0.2)',
                color: '#60a5fa',
                borderRadius: 2,
              }}
              title={`Auto-sequence: ${cue.autoSequence.intervalSeconds}s`}
            >
              AS {cue.autoSequence.intervalSeconds}s
            </span>
          )}

          {cue.followAction && cue.followAction.action !== 'none' && (
            <span
              className="status-badge"
              style={{
                fontSize: 9,
                padding: '1px 3px',
                backgroundColor: 'rgba(168, 85, 247, 0.2)',
                color: '#c084fc',
                borderRadius: 2,
              }}
              title={`Follow action: ${cue.followAction.action}`}
            >
              FA
            </span>
          )}

          {isLive && <span className="cue-item__badge cue-item__badge--live">{t('live.live')}</span>}
          {isPreview && <span className="cue-item__badge cue-item__badge--next">{t('live.preview')}</span>}
          {isMissing && <span className="cue-item__badge cue-item__badge--missing">{t('cueList.missing')}</span>}
          {isError && <span className="cue-item__badge cue-item__badge--error">{t('cueList.error')}</span>}

          <button
            className="btn btn--icon"
            style={{ width: 22, height: 22 }}
            onClick={(e) => {
              e.stopPropagation();
              onEditCue(cue);
            }}
            title={t('cueEditor.title')}
          >
            <IconEdit size={13} />
          </button>

          <button
            className="btn btn--icon"
            style={{ width: 22, height: 22 }}
            onClick={(e) => {
              e.stopPropagation();
              duplicateCue(cue.id);
            }}
            title={t('menu.duplicateCue')}
          >
            <IconCopy size={13} />
          </button>

          <button
            className="btn btn--icon"
            style={{ width: 22, height: 22, color: 'var(--danger)' }}
            onClick={(e) => {
              e.stopPropagation();
              removeCue(cue.id);
            }}
            title={t('menu.removeCue')}
          >
            <IconTrash size={13} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <aside
      className="sidebar"
      style={{ width: sidebarWidth }}
      aria-label={t('cueList.title')}
      onClick={() => {
        // Clear multi-selection on empty background click
        if (selectedCueIds.length > 0) {
          clearCueSelection();
        }
      }}
    >
      {/* Panel Header */}
      <div
        className="sidebar__header"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 6,
          padding: '8px 10px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
            {t('cueList.title')}
          </span>
          <span
            style={{
              fontSize: 11,
              color: 'var(--text-muted)',
              backgroundColor: 'var(--bg-surface)',
              padding: '1px 6px',
              borderRadius: 10,
              fontWeight: 500,
            }}
          >
            {cues.length}
          </span>
        </div>

        <button
          className="btn btn--sm"
          style={{ fontSize: 11, padding: '2px 8px', flexShrink: 0 }}
          onClick={() => setShowCreateGroupModal(true)}
          title={t('groups.addGroup')}
        >
          <IconFolder size={12} />
          <span>+ {t('groups.addGroup')}</span>
        </button>
      </div>

      {/* Responsive Multi-Selection Action Toolbar (Rendered only when cues are selected) */}
      {selectedCueIds.length > 0 && (
        <div
          style={{
            padding: '6px 10px',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            borderBottom: '1px solid rgba(59, 130, 246, 0.25)',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Row 1: Selection counter and select all/clear */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 600, color: 'var(--accent-color, #3b82f6)', fontSize: 12 }}>
              {selectedCueIds.length} {t('common.selected') || 'selected'}
            </span>
            <button
              className="btn btn--sm"
              style={{ fontSize: 10, padding: '1px 8px', height: 22 }}
              onClick={selectedCueIds.length === cues.length ? clearCueSelection : selectAllCues}
            >
              {selectedCueIds.length === cues.length ? t('common.clear') || 'Clear' : t('common.all') || 'All'}
            </button>
          </div>

          {/* Row 2: Action buttons and Themed Group Assignment Popover */}
          <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap', position: 'relative' }}>
            <button
              className="btn btn--sm"
              style={{ fontSize: 11, padding: isNarrow ? '2px 5px' : '2px 7px', height: 24, flexShrink: 0 }}
              onClick={() => setShowBatchRename(true)}
              title={t('batch.renameTitle') || 'Batch Rename'}
            >
              <IconEdit size={12} />
              {!isNarrow && <span>{t('batch.rename') || 'Rename'}</span>}
            </button>

            <button
              className="btn btn--sm"
              style={{ fontSize: 11, padding: isNarrow ? '2px 5px' : '2px 7px', height: 24, flexShrink: 0 }}
              onClick={() => startAutoSequence(selectedCueIds, 15)}
              title={t('autoSequence.playSelected') || 'Auto Sequence'}
            >
              <IconPlay size={12} />
              {!isNarrow && <span>Auto</span>}
            </button>

            {/* Themed Move to Group Dropdown Trigger */}
            <div style={{ position: 'relative', flex: 1, minWidth: 85 }}>
              <button
                type="button"
                className="btn btn--sm"
                style={{
                  fontSize: 11,
                  padding: '2px 6px',
                  height: 24,
                  width: '100%',
                  justifyContent: 'space-between',
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-color)',
                }}
                onClick={() => setShowMoveGroupMenu(!showMoveGroupMenu)}
                title={t('groups.assign') || 'Move to Group'}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {t('groups.assign') || 'Group...'}
                </span>
                <IconChevronDown size={12} />
              </button>

              {showMoveGroupMenu && (
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    left: isRTL ? 'auto' : 0,
                    right: isRTL ? 0 : 'auto',
                    marginTop: 4,
                    zIndex: 999,
                    backgroundColor: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius)',
                    boxShadow: 'var(--shadow-lg)',
                    padding: '4px 0',
                    minWidth: 175,
                  }}
                >
                  <div
                    style={{
                      padding: '6px 12px',
                      fontSize: 11,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                    className="menu-item-hover"
                    onClick={() => {
                      assignCuesToGroup(selectedCueIds, null);
                      setShowMoveGroupMenu(false);
                    }}
                  >
                    <span>{t('groups.none') || '(No Group)'}</span>
                  </div>

                  {groups.map((g) => (
                    <div
                      key={g.id}
                      style={{
                        padding: '6px 12px',
                        fontSize: 11,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                      }}
                      className="menu-item-hover"
                      onClick={() => {
                        assignCuesToGroup(selectedCueIds, g.id);
                        setShowMoveGroupMenu(false);
                      }}
                    >
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          backgroundColor: g.color || '#3b82f6',
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {g.name}
                      </span>
                    </div>
                  ))}

                  <div
                    style={{
                      padding: '6px 12px',
                      fontSize: 11,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      borderTop: '1px solid var(--border-subtle)',
                      color: 'var(--accent)',
                    }}
                    className="menu-item-hover"
                    onClick={() => {
                      setShowMoveGroupMenu(false);
                      setShowCreateGroupModal(true);
                    }}
                  >
                    <IconFolder size={12} />
                    <span>+ {t('groups.newFromSelection') || 'New Group...'}</span>
                  </div>
                </div>
              )}
            </div>

            <button
              className="btn btn--sm btn--danger"
              style={{ fontSize: 11, padding: '2px 7px', height: 24, flexShrink: 0 }}
              onClick={() => {
                selectedCueIds.forEach((id) => removeCue(id));
                clearCueSelection();
              }}
              title={t('menu.removeCue') || 'Delete Selected'}
            >
              <IconTrash size={12} />
            </button>
          </div>
        </div>
      )}

      {/* Search Input */}
      <div className="sidebar__search">
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <input
            type="text"
            placeholder={t('cueList.search')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <span style={{ position: 'absolute', insetInlineEnd: 8, opacity: 0.5, pointerEvents: 'none' }}>
            <IconSearch size={14} />
          </span>
        </div>
      </div>

      {/* Main Cue List with Groups Support */}
      <div className="sidebar__list">
        {filteredCues.length === 0 ? (
          <div className="empty-state">
            <span style={{ fontSize: 12 }}>{t('cueList.noCues')}</span>
          </div>
        ) : groups.length === 0 ? (
          filteredCues.map((cue) => renderCueItem(cue, cues.findIndex((c) => c.id === cue.id)))
        ) : (
          <div>
            {/* Ungrouped Cues */}
            {(() => {
              const ungrouped = filteredCues.filter((c) => !c.groupId);
              if (ungrouped.length === 0) return null;
              return (
                <div key="ungrouped-section" style={{ marginBottom: 6 }}>
                  {ungrouped.map((cue) => renderCueItem(cue, cues.findIndex((c) => c.id === cue.id)))}
                </div>
              );
            })()}

            {/* Groups Listing */}
            {groups.map((group) => {
              const groupCues = filteredCues.filter((c) => c.groupId === group.id);
              const isDragOver = dragOverGroupId === group.id;

              return (
                <div
                  key={group.id}
                  className="cue-group-card"
                  data-group-id={group.id}
                  style={{
                    marginBottom: 8,
                    borderRadius: 'var(--radius)',
                    border: isDragOver
                      ? '2px dashed var(--accent)'
                      : '1px solid var(--border-color)',
                    backgroundColor: isDragOver ? 'rgba(16, 185, 129, 0.08)' : 'transparent',
                    overflow: 'hidden',
                    transition: 'border-color 150ms ease, background-color 150ms ease',
                  }}
                  onDragOver={(e) => handleGroupDragOver(e, group.id)}
                  onDragLeave={(e) => handleGroupDragLeave(e, group.id)}
                  onDrop={(e) => handleGroupDrop(e, group.id)}
                >
                  {/* Group Header */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '6px 10px',
                      background: 'var(--bg-surface)',
                      cursor: 'pointer',
                      borderInlineStart: `3px solid ${group.color || '#3b82f6'}`,
                      position: 'relative',
                    }}
                    onClick={() => toggleGroupCollapse(group.id)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flex: 1 }}>
                      {group.collapsed ? <IconChevronDown size={14} /> : <IconChevronUp size={14} />}
                      {group.collapsed ? (
                        <IconFolder size={16} color={group.color || '#3b82f6'} />
                      ) : (
                        <IconFolderOpen size={16} color={group.color || '#3b82f6'} />
                      )}

                      {editingGroupId === group.id ? (
                        <input
                          type="text"
                          className="input"
                          style={{ fontSize: 12, padding: '2px 6px', height: 22 }}
                          value={renameGroupValue}
                          onChange={(e) => setRenameGroupValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRenameGroup(group.id);
                            if (e.key === 'Escape') setEditingGroupId(null);
                          }}
                          onBlur={() => handleSaveRenameGroup(group.id)}
                          onClick={(e) => e.stopPropagation()}
                          autoFocus
                        />
                      ) : (
                        <span
                          style={{
                            fontWeight: 600,
                            fontSize: 12,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            setEditingGroupId(group.id);
                            setRenameGroupValue(group.name);
                          }}
                          title={group.name}
                        >
                          {group.name}
                        </span>
                      )}

                      <span style={{ fontSize: 11, color: 'var(--text-tertiary)', flexShrink: 0 }}>
                        ({groupCues.length})
                      </span>
                    </div>

                    {/* Group Header Actions & Context Menu */}
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 2 }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        className="btn btn--icon"
                        style={{ width: 22, height: 22 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveGroupMenuId(activeGroupMenuId === group.id ? null : group.id);
                        }}
                        title="Group Options"
                      >
                        <IconMoreVertical size={13} />
                      </button>

                      {/* Dropdown Menu */}
                      {activeGroupMenuId === group.id && (
                        <div
                          style={{
                            position: 'absolute',
                            top: '100%',
                            insetInlineEnd: 8,
                            zIndex: 100,
                            backgroundColor: 'var(--bg-secondary)',
                            border: '1px solid var(--border)',
                            borderRadius: 'var(--radius)',
                            boxShadow: 'var(--shadow-lg)',
                            padding: '4px 0',
                            minWidth: 170,
                          }}
                        >
                          <div
                            style={{
                              padding: '6px 12px',
                              fontSize: 11,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                            className="menu-item-hover"
                            onClick={() => {
                              setEditingGroupId(group.id);
                              setRenameGroupValue(group.name);
                              setActiveGroupMenuId(null);
                            }}
                          >
                            <IconEdit size={12} />
                            <span>{t('groups.renameGroup')}</span>
                          </div>

                          <div
                            style={{
                              padding: '6px 12px',
                              fontSize: 11,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                            className="menu-item-hover"
                            onClick={() => {
                              addCue('image', 'New Cue', undefined, group.id);
                              setActiveGroupMenuId(null);
                            }}
                          >
                            <IconFolder size={12} />
                            <span>{t('groups.addCueToGroup')}</span>
                          </div>

                          {selectedCueIds.length > 0 && (
                            <div
                              style={{
                                padding: '6px 12px',
                                fontSize: 11,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                              }}
                              className="menu-item-hover"
                              onClick={() => {
                                assignCuesToGroup(selectedCueIds, group.id);
                                setActiveGroupMenuId(null);
                              }}
                            >
                              <IconCheckSquare size={12} />
                              <span>{t('groups.moveSelectedHere')}</span>
                            </div>
                          )}

                          <div
                            style={{
                              padding: '6px 12px',
                              fontSize: 11,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              borderTop: '1px solid var(--border-subtle)',
                              color: 'var(--danger)',
                            }}
                            className="menu-item-hover"
                            onClick={() => {
                              setActiveGroupMenuId(null);
                              setGroupToDelete(group);
                            }}
                          >
                            <IconTrash size={12} />
                            <span>{t('groups.deleteGroup')}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Group Children */}
                  {!group.collapsed && (
                    <div style={{ padding: '2px 0' }}>
                      {groupCues.length === 0 ? (
                        <div
                          style={{
                            padding: '10px 14px',
                            fontSize: 11,
                            color: 'var(--text-tertiary)',
                            textAlign: 'center',
                            fontStyle: 'italic',
                          }}
                        >
                          {t('groups.empty')}
                        </div>
                      ) : (
                        groupCues.map((cue) => renderCueItem(cue, cues.findIndex((c) => c.id === cue.id)))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Batch Rename Dialog Modal */}
      {showBatchRename && (
        <BatchRenameDialog
          cues={selectedCuesList.length > 0 ? selectedCuesList : cues}
          onApply={(options) => {
            const targetIds = selectedCuesList.length > 0 ? selectedCueIds : cues.map((c) => c.id);
            batchRename(targetIds, options);
          }}
          onClose={() => setShowBatchRename(false)}
        />
      )}

      {/* Delete Group Safety Modal Dialog */}
      {groupToDelete && (
        <Modal
          isOpen={true}
          onClose={() => setGroupToDelete(null)}
          style={{ width: 440 }}
          ariaLabelledBy="delete-group-title"
        >
          <div className="dialog__header">
            <span id="delete-group-title" style={{ fontWeight: 600 }}>
              {t('groups.deletePromptTitle')}
            </span>
          </div>

          <div className="dialog__body" style={{ padding: '16px 20px' }}>
            <p style={{ margin: '0 0 16px 0', fontSize: 13, lineHeight: 1.5 }}>
              {t('groups.deletePromptMsg', { name: groupToDelete.name })}
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                className="btn"
                style={{ justifyContent: 'flex-start', padding: '10px 14px', height: 'auto', textAlign: isRTL ? 'right' : 'left' }}
                onClick={() => {
                  removeGroup(groupToDelete.id, false);
                  setGroupToDelete(null);
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: 12 }}>
                    {t('groups.deleteGroupOnly')}
                  </div>
                </div>
              </button>

              <button
                className="btn btn--danger"
                style={{ justifyContent: 'flex-start', padding: '10px 14px', height: 'auto', textAlign: isRTL ? 'right' : 'left' }}
                onClick={() => {
                  removeGroup(groupToDelete.id, true);
                  setGroupToDelete(null);
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: 12 }}>
                    {t('groups.deleteGroupAndCues')}
                  </div>
                </div>
              </button>
            </div>
          </div>

          <div
            className="dialog__footer"
            style={{
              display: 'flex',
              justifyContent: isRTL ? 'flex-start' : 'flex-end',
              padding: '12px 16px',
            }}
          >
            <button className="btn" onClick={() => setGroupToDelete(null)}>
              {t('dialog.cancel')}
            </button>
          </div>
        </Modal>
      )}

      {/* Create Group Modal */}
      {showCreateGroupModal && (
        <CreateGroupDialog
          isOpen={true}
          onClose={() => setShowCreateGroupModal(false)}
          selectedCueIds={selectedCueIds}
        />
      )}
    </aside>
  );
};
