import { useState } from 'react';
import { ChevronDown, ChevronUp, Close, Draggable, Edit } from '@carbon/icons-react';
import { DEFAULT_MISSION_COLOR } from '../../types/mission';
import { markerStyle, RenameInput, RouteColorPicker } from './PlannerControls';
import controls from './PlannerControls.module.css';
import styles from './PlannerList.module.css';

interface PlannerListItem {
  id: string;
  title: string;
  meta: string;
  color?: string;
}

interface ListActions {
  items: PlannerListItem[];
  onSelect: (id: string) => void;
  onRename: (id: string, nextName: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRemove: (index: number) => void;
}

type PlannerListProps = ListActions & (
  | { kind: 'missions'; onColorChange: (id: string, color: string) => void }
  | {
      kind: 'waypoints';
      selectedId: string | null;
      hoveredId: string | null;
      onHoverChange: (id: string | null) => void;
    }
);

export function PlannerList(props: PlannerListProps) {
  const { items, onSelect, onRename, onReorder, onRemove } = props;
  const waypoints = props.kind === 'waypoints' ? props : undefined;
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const canDrag = items.length > 1;

  const resetDrag = () => {
    setDragIndex(null);
    setOverIndex(null);
  };

  return (
    <ul
      className={styles.list}
      data-kind={props.kind}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverIndex(null);
      }}
      onMouseLeave={() => waypoints?.onHoverChange(null)}
    >
      {items.map((item, index) => {
        const isEditing = editingId === item.id;
        const markerColor = item.color ?? DEFAULT_MISSION_COLOR;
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
            data-selected={waypoints?.selectedId === item.id || undefined}
            data-hovered={waypoints?.hoveredId === item.id || undefined}
            data-editing={isEditing || undefined}
            className={styles.row}
            onMouseEnter={() => waypoints?.onHoverChange(item.id)}
            onMouseLeave={() => {
              if (waypoints?.hoveredId === item.id) waypoints.onHoverChange(null);
            }}
            onFocus={() => waypoints?.onHoverChange(item.id)}
            onBlur={(e) => {
              if (
                waypoints?.hoveredId === item.id &&
                !e.currentTarget.contains(e.relatedTarget as Node | null)
              ) {
                waypoints.onHoverChange(null);
              }
            }}
            onDragStart={(e) => {
              if (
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
              setOverIndex(index);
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
              {props.kind === 'missions' ? (
                <RouteColorPicker
                  color={markerColor}
                  label={item.title}
                  onChange={(color) => props.onColorChange(item.id, color)}
                />
              ) : (
                <span
                  className={`${controls.waypoint} ${styles.waypointBadge}`}
                  style={markerStyle(markerColor)}
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
              )}
            </div>

            <div className={styles.rowMain}>
              {isEditing ? (
                <RenameInput
                  name={item.title}
                  label={`Rename ${item.title}`}
                  className={styles.inlineRenameInput}
                  onFinish={(name) => {
                    setEditingId(null);
                    if (name) onRename(item.id, name);
                  }}
                />
              ) : (
                <div className={styles.rowTitleLine}>
                  <button
                    type="button"
                    className={styles.rowSelectButton}
                    aria-pressed={waypoints ? waypoints.selectedId === item.id : undefined}
                    onClick={() => onSelect(item.id)}
                  >
                    <span className={styles.rowTitle}>{item.title}</span>
                  </button>
                  <button
                    type="button"
                    className={`${controls.actionButton} ${styles.renameButton}`}
                    data-row-actions
                    onClick={() => setEditingId(item.id)}
                    aria-label={`Rename ${item.title}`}
                    title="Rename"
                  >
                    <Edit size={13} aria-hidden="true" />
                  </button>
                </div>
              )}
              <span className={styles.rowMeta}>{item.meta}</span>
            </div>

            <div className={styles.rowActions} data-row-actions>
              <button
                type="button"
                className={`${controls.actionButton} ${styles.rowActionButton}`}
                disabled={index === 0}
                onClick={() => onReorder(index, index - 1)}
                aria-label={`Move ${item.title} up`}
              >
                <ChevronUp size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`${controls.actionButton} ${styles.rowActionButton}`}
                disabled={index === items.length - 1}
                onClick={() => onReorder(index, index + 1)}
                aria-label={`Move ${item.title} down`}
              >
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`${controls.actionButton} ${styles.rowActionButton} ${styles.removeButton}`}
                onClick={() => onRemove(index)}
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
