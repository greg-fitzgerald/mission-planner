import type { CSSProperties } from 'react';
import { AddLarge, ArrowLeft, MapIdentify } from '@carbon/icons-react';
import { Popover } from 'radix-ui';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { createMission, selectMission } from '../../store/missionsSlice';
import { setAddingWaypoint, togglePlannerCollapsed } from '../../store/uiSlice';
import { DEFAULT_MISSION_COLOR, MISSION_COLORS } from '../../types/mission';
import { Tip } from '../Tip';
import styles from './PlannerControls.module.css';

export function BackButton({ rail = false }: { rail?: boolean }) {
  const dispatch = useAppDispatch();
  return (
    <Tip label="All missions" side={rail ? 'right' : 'bottom'}>
      <button
        type="button"
        className={styles.iconButton}
        onClick={() => dispatch(selectMission(null))}
        aria-label="Back to missions"
      >
        <ArrowLeft size={16} aria-hidden="true" />
      </button>
    </Tip>
  );
}

const addButtonStyles = {
  rail: styles.railAddButton,
  empty: styles.primaryButton,
  list: styles.listAddButton,
};

export function AddButton({ waypoint, variant }: { waypoint: boolean; variant: keyof typeof addButtonStyles }) {
  const dispatch = useAppDispatch();
  const adding = useAppSelector((state) => state.ui.isAddingWaypoint);
  const rail = variant === 'rail';
  const Icon = waypoint ? MapIdentify : AddLarge;
  const label = !waypoint ? 'Add mission' : adding ? 'Done adding' : 'Add waypoint';
  const title = waypoint && adding ? 'Done adding waypoints (Esc)' : label;

  const handleAdd = () => {
    if (waypoint) {
      dispatch(setAddingWaypoint(!adding));
    } else {
      dispatch(createMission());
      if (rail) dispatch(togglePlannerCollapsed());
    }
  };

  const button = (
    <button
      type="button"
      className={addButtonStyles[variant]}
      onClick={handleAdd}
      aria-label={rail ? (waypoint && adding ? 'Stop adding waypoints' : label) : undefined}
      aria-pressed={waypoint ? adding : undefined}
      title={variant === 'list' && waypoint ? title : undefined}
    >
      <Icon size={rail ? 15 : 14} aria-hidden="true" />
      {!rail && <span>{label}</span>}
    </button>
  );
  return rail ? <Tip label={title} side="right">{button}</Tip> : button;
}

export function markerStyle(color = DEFAULT_MISSION_COLOR) {
  return { '--marker-color': color } as CSSProperties;
}

interface RenameInputProps {
  name: string;
  label: string;
  className: string;
  onFinish: (name: string) => void;
}

export function RenameInput({ name, label, className, onFinish }: RenameInputProps) {
  return (
    <input
      autoFocus
      maxLength={80}
      className={`${styles.renameInput} ${className}`}
      defaultValue={name}
      aria-label={label}
      onFocus={(event) => event.currentTarget.select()}
      onBlur={(event) => onFinish(event.currentTarget.value.trim())}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        if (event.key === 'Escape') event.currentTarget.value = '';
        event.currentTarget.blur();
      }}
    />
  );
}

interface RouteColorPickerProps {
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
  return (
    <Popover.Root>
      <Popover.Trigger
        className={styles.markerButton}
        data-row-actions
        aria-label={`Change route color for ${label}`}
        title="Change route color"
      >
        <span className={styles.rowMarker} style={markerStyle(color)} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={styles.colorPopover}
          side={side}
          align="center"
          sideOffset={8}
          collisionPadding={10}
        >
          <div className={styles.colorPopoverTitle}>Route color</div>
          <div className={styles.swatchGrid} role="group" aria-label={`Route colors for ${label}`}>
            {MISSION_COLORS.map((swatch) => {
              const isActive = color.toLowerCase() === swatch.value;
              return (
                <Popover.Close
                  key={swatch.value}
                  className={styles.colorSwatch}
                  style={{ '--swatch-color': swatch.value } as CSSProperties}
                  aria-label={swatch.name}
                  aria-pressed={isActive}
                  title={swatch.name}
                  onClick={() => onChange(swatch.value)}
                />
              );
            })}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
