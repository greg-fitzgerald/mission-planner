import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ChevronDown, ChevronUp, Close, Draggable, Edit } from '@carbon/icons-react';
import { Popover } from 'radix-ui';
import { DEFAULT_MISSION_COLOR, MISSION_COLORS } from '../../types/mission';
import styles from './MissionPlanner.module.css';

export interface RouteColorPickerProps {
  color: string;
  label: string;
  side?: 'right' | 'bottom';
  onChange: (color: string) => void;
}

export function RouteColorPicker({
  color,
  label,
  side = 'right',
  onChange,
}: RouteColorPickerProps) {
  const [open, setOpen] = useState(false);
  const markerStyle = { '--marker-color': color } as CSSProperties;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={styles.markerButton}
          data-row-actions
          aria-label={`Change route color for ${label}`}
          title="Change route color"
          onClick={(e) => e.stopPropagation()}
        >
          <span className={styles.rowMarker} style={markerStyle} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={styles.colorPopover}
          side={side}
          align="center"
          sideOffset={8}
          collisionPadding={10}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              e.nativeEvent.stopPropagation();
            }
          }}
        >
          <div className={styles.colorPopoverTitle}>Route color</div>
          <div className={styles.swatchGrid} role="group" aria-label={`Route colors for ${label}`}>
            {MISSION_COLORS.map((swatch) => {
              const isActive = color.toLowerCase() === swatch.value.toLowerCase();
              return (
                <button
                  key={swatch.value}
                  type="button"
                  className={styles.colorSwatch}
                  data-active={isActive || undefined}
                  style={{ '--swatch-color': swatch.value } as CSSProperties}
                  aria-label={swatch.name}
                  aria-pressed={isActive}
                  title={swatch.name}
                  onClick={() => {
                    onChange(swatch.value);
                    setOpen(false);
                  }}
                />
              );
            })}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export interface PlannerListItem {
  id: string;
  title: string;
  meta: string;
  color?: string;
}

interface PlannerListProps {
  items: PlannerListItem[];
  selectedId?: string | null;
  hoveredId?: string | null;
  showConnectors?: boolean;
  onSelect?: (id: string) => void;
  onHoverChange?: (id: string | null) => void;
  onRename?: (id: string, nextName: string) => void;
  onColorChange?: (id: string, color: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRemove: (id: string) => void;
}

export function PlannerList({
  items,
  selectedId,
  hoveredId,
  showConnectors = false,
  onSelect,
  onHoverChange,
  onRename,
  onColorChange,
  onReorder,
  onRemove,
}: PlannerListProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const editInputRef = useRef<HTMLInputElement>(null);
  const editActionRef = useRef<'commit' | 'cancel' | null>(null);

  const canDrag = items.length > 1;

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const resetDrag = () => {
    setDragIndex(null);
    setOverIndex(null);
  };

  const startEdit = (item: PlannerListItem) => {
    if (!onRename) return;
    editActionRef.current = null;
    setEditingId(item.id);
    setDraftName(item.title);
  };

  const commitEdit = (id: string, value: string) => {
    const trimmed = value.trim();
    setEditingId(null);
    if (trimmed && onRename) {
      onRename(id, trimmed);
    }
  };

  const cancelEdit = () => {
    editActionRef.current = 'cancel';
    setEditingId(null);
  };

  return (
    <ul
      className={styles.list}
      data-connectors={showConnectors || undefined}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverIndex(null);
      }}
      onMouseLeave={() => onHoverChange?.(null)}
    >
      {items.map((item, index) => {
        const isEditing = editingId === item.id;
        const markerColor = item.color ?? DEFAULT_MISSION_COLOR;
        const markerStyle = { '--marker-color': markerColor } as CSSProperties;
        const drop =
          dragIndex !== null && overIndex === index && dragIndex !== index
            ? dragIndex > index
              ? 'before'
              : 'after'
            : undefined;

        return (
          <li
            key={item.id}
            draggable={canDrag && !isEditing}
            data-dragging={dragIndex === index || undefined}
            data-drop={drop}
            data-selected={selectedId === item.id || undefined}
            data-hovered={hoveredId === item.id || undefined}
            data-editing={isEditing || undefined}
            className={styles.row}
            onMouseEnter={() => onHoverChange?.(item.id)}
            onMouseLeave={() => {
              if (hoveredId === item.id) onHoverChange?.(null);
            }}
            onFocus={() => onHoverChange?.(item.id)}
            onBlur={(e) => {
              if (
                hoveredId === item.id &&
                !e.currentTarget.contains(e.relatedTarget as Node | null)
              ) {
                onHoverChange?.(null);
              }
            }}
            onDragStart={(e) => {
              if (
                isEditing ||
                editingId !== null ||
                (e.target as HTMLElement).closest('[data-row-actions], input')
              ) {
                e.preventDefault();
                return;
              }
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', item.id);
              setDragIndex(index);
            }}
            onDragOver={(e) => {
              if (dragIndex === null) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (overIndex !== index) setOverIndex(index);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragIndex !== null && dragIndex !== index) onReorder(dragIndex, index);
              resetDrag();
            }}
            onDragEnd={resetDrag}
          >
            <Draggable size={14} className={styles.dragHandle} aria-hidden="true" />

            <div className={styles.markerSlot}>
              {onColorChange ? (
                <RouteColorPicker
                  color={markerColor}
                  label={item.title}
                  onChange={(color) => onColorChange(item.id, color)}
                />
              ) : showConnectors ? (
                <span className={styles.waypointBadge} style={markerStyle} aria-hidden="true">
                  {index + 1}
                </span>
              ) : (
                <span className={styles.rowMarker} style={markerStyle} aria-hidden="true" />
              )}
            </div>

            <div className={styles.rowMain}>
              {isEditing ? (
                <>
                  <input
                    ref={editInputRef}
                    type="text"
                    maxLength={80}
                    className={styles.inlineRenameInput}
                    value={draftName}
                    aria-label={`Rename ${item.title}`}
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={() => {
                      if (editActionRef.current !== null) return;
                      editActionRef.current = 'commit';
                      commitEdit(item.id, draftName);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        editActionRef.current = 'commit';
                        commitEdit(item.id, draftName);
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        e.nativeEvent.stopPropagation();
                        cancelEdit();
                      }
                    }}
                  />
                  <span className={styles.rowMeta}>{item.meta}</span>
                </>
              ) : (
                <>
                  <div className={styles.rowTitleLine}>
                    {onSelect ? (
                      <button
                        type="button"
                        className={styles.rowSelectButton}
                        aria-pressed={selectedId !== undefined ? selectedId === item.id : undefined}
                        onClick={() => onSelect(item.id)}
                      >
                        <span className={styles.rowTitle}>{item.title}</span>
                      </button>
                    ) : (
                      <span className={styles.rowTitle}>{item.title}</span>
                    )}

                    {onRename && (
                      <button
                        type="button"
                        className={styles.renameButton}
                        data-row-actions
                        onClick={(e) => {
                          e.stopPropagation();
                          startEdit(item);
                        }}
                        aria-label={`Rename ${item.title}`}
                        title="Rename"
                      >
                        <Edit size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <span className={styles.rowMeta}>{item.meta}</span>
                </>
              )}
            </div>

            <div className={styles.rowActions} data-row-actions>
              <button
                type="button"
                className={styles.rowActionButton}
                disabled={index === 0}
                onClick={() => onReorder(index, index - 1)}
                aria-label={`Move ${item.title} up`}
              >
                <ChevronUp size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={styles.rowActionButton}
                disabled={index === items.length - 1}
                onClick={() => onReorder(index, index + 1)}
                aria-label={`Move ${item.title} down`}
              >
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`${styles.rowActionButton} ${styles.removeButton}`}
                onClick={() => onRemove(item.id)}
                aria-label={`Remove ${item.title}`}
              >
                <Close size={16} aria-hidden="true" />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
