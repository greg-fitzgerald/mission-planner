import { useState } from 'react';
import { ChevronDown, ChevronUp, GripVertical, X } from 'lucide-react';
import styles from './MissionPlanner.module.css';

export interface PlannerListItem {
  id: string;
  title: string;
  meta: string;
}

interface PlannerListProps {
  items: PlannerListItem[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRemove: (id: string) => void;
}

export function PlannerList({ items, selectedId, onSelect, onReorder, onRemove }: PlannerListProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const canDrag = items.length > 1;
  const resetDrag = () => {
    setDragIndex(null);
    setOverIndex(null);
  };

  return (
    <ul
      className={styles.list}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverIndex(null);
      }}
    >
      {items.map((item, index) => {
        const drop =
          dragIndex !== null && overIndex === index && dragIndex !== index
            ? dragIndex > index
              ? 'before'
              : 'after'
            : undefined;
        const body = (
          <>
            <span className={styles.rowTitle}>{item.title}</span>
            <span className={styles.rowMeta}>{item.meta}</span>
          </>
        );

        return (
          <li
            key={item.id}
            draggable={canDrag}
            data-dragging={dragIndex === index || undefined}
            data-drop={drop}
            data-selected={selectedId === item.id || undefined}
            className={styles.row}
            onDragStart={(e) => {
              if ((e.target as HTMLElement).closest('[data-row-actions]')) {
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
            <GripVertical size={13} className={styles.dragHandle} aria-hidden="true" />
            <span className={styles.rowMarker} aria-hidden="true" />
            {onSelect ? (
              <button
                type="button"
                className={`${styles.rowContent} ${styles.rowSelectButton}`}
                aria-pressed={selectedId !== undefined ? selectedId === item.id : undefined}
                onClick={() => onSelect(item.id)}
              >
                {body}
              </button>
            ) : (
              <span className={styles.rowContent}>{body}</span>
            )}
            <div className={styles.rowActions} data-row-actions>
              <button
                type="button"
                className={styles.rowActionButton}
                disabled={index === 0}
                onClick={() => onReorder(index, index - 1)}
                aria-label={`Move ${item.title} up`}
              >
                <ChevronUp size={13} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={styles.rowActionButton}
                disabled={index === items.length - 1}
                onClick={() => onReorder(index, index + 1)}
                aria-label={`Move ${item.title} down`}
              >
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`${styles.rowActionButton} ${styles.removeButton}`}
                onClick={() => onRemove(item.id)}
                aria-label={`Remove ${item.title}`}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
