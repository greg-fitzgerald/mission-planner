import type { ReactNode } from 'react';
import {
  ArrowLeft,
  MapPin,
  MapPinPlus,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Route,
} from 'lucide-react';
import { ScrollArea, Separator, Tooltip } from 'radix-ui';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import {
  createMission,
  removeMission,
  removeWaypoint,
  reorderMission,
  reorderWaypoint,
  selectMission,
} from '../../store/slices/missionsSlice';
import { toggleAddingWaypoint, togglePlannerCollapsed } from '../../store/slices/uiSlice';
import { PlannerList } from './PlannerList';
import styles from './MissionPlanner.module.css';

function Tip({
  label,
  side = 'bottom',
  children,
}: {
  label: string;
  side?: 'bottom' | 'right';
  children: ReactNode;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="radix-tooltip" side={side} sideOffset={side === 'right' ? 8 : 6}>
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function MissionPlanner() {
  const dispatch = useAppDispatch();
  const missions = useAppSelector((state) => state.missions.items);
  const selectedMissionId = useAppSelector((state) => state.missions.selectedMissionId);
  const isCollapsed = useAppSelector((state) => state.ui.isPlannerCollapsed);
  const isAddingWaypoint = useAppSelector((state) => state.ui.isAddingWaypoint);

  const selectedMission = missions.find((m) => m.id === selectedMissionId) ?? null;

  const primaryActionButton = (side: 'bottom' | 'right') =>
    selectedMission ? (
      <Tip label={isAddingWaypoint ? 'Done adding waypoints (Esc)' : 'Add waypoint'} side={side}>
        <button
          type="button"
          className={`${styles.iconButton} ${isAddingWaypoint ? styles.activeIconButton : styles.accentIconButton}`}
          onClick={() => dispatch(toggleAddingWaypoint())}
          aria-label={isAddingWaypoint ? 'Stop adding waypoints' : 'Add waypoint'}
          aria-pressed={isAddingWaypoint}
        >
          <MapPinPlus size={15} aria-hidden="true" />
        </button>
      </Tip>
    ) : (
      <Tip label="New mission" side={side}>
        <button
          type="button"
          className={`${styles.iconButton} ${styles.accentIconButton}`}
          onClick={() => {
            dispatch(createMission());
            if (isCollapsed) dispatch(togglePlannerCollapsed());
          }}
          aria-label="Create mission"
        >
          <Plus size={15} aria-hidden="true" />
        </button>
      </Tip>
    );

  const listItems = selectedMission
    ? selectedMission.waypoints.map((wp) => ({
        id: wp.id,
        title: wp.name,
        meta: `${wp.coordinates.lat.toFixed(3)}, ${wp.coordinates.lng.toFixed(3)}`,
      }))
    : missions.map((m) => ({
        id: m.id,
        title: m.name,
        meta: `${m.waypoints.length} ${m.waypoints.length === 1 ? 'waypoint' : 'waypoints'}`,
      }));

  const emptyConfig = selectedMission
    ? {
        icon: <MapPin size={18} />,
        title: 'No waypoints yet',
        description: isAddingWaypoint
          ? 'Click anywhere on the map to drop a waypoint.'
          : 'Click Add Waypoint, then click on the map to drop points.',
        buttonIcon: <MapPinPlus size={14} aria-hidden="true" />,
        buttonLabel: isAddingWaypoint ? 'Done Adding' : 'Add Waypoint',
        onAction: () => dispatch(toggleAddingWaypoint()),
      }
    : {
        icon: <Route size={18} />,
        title: 'No missions yet',
        description: 'Create a mission to begin planning waypoints on the map.',
        buttonIcon: <Plus size={14} aria-hidden="true" />,
        buttonLabel: 'New Mission',
        onAction: () => dispatch(createMission()),
      };

  return (
    <aside
      className={`${styles.panel} ${isCollapsed ? styles.panelCollapsed : ''}`}
      aria-label="Mission planner"
    >
      <div className={styles.panelHeader}>
        {!isCollapsed ? (
          <>
            <div className={styles.headerLeft}>
              {selectedMission && (
                <Tip label="All missions">
                  <button
                    type="button"
                    className={styles.iconButton}
                    onClick={() => dispatch(selectMission(null))}
                    aria-label="Back to missions"
                  >
                    <ArrowLeft size={15} aria-hidden="true" />
                  </button>
                </Tip>
              )}
              <h2 className={styles.panelTitle}>
                {selectedMission ? selectedMission.name : 'Missions'}
              </h2>
              {!selectedMission && <span className={styles.countBadge}>{missions.length}</span>}
            </div>
            <div className={styles.headerActions}>
              {primaryActionButton('bottom')}
              <Tip label="Collapse panel">
                <button
                  type="button"
                  className={styles.iconButton}
                  onClick={() => dispatch(togglePlannerCollapsed())}
                  aria-label="Collapse mission planner"
                >
                  <PanelLeftClose size={15} aria-hidden="true" />
                </button>
              </Tip>
            </div>
          </>
        ) : (
          <>
            <span className={styles.collapsedMobileTitle}>
              {selectedMission ? selectedMission.name : `Missions (${missions.length})`}
            </span>
            <div className={styles.collapsedHeaderButtons}>
              <Tip label="Expand panel" side="right">
                <button
                  type="button"
                  className={styles.iconButton}
                  onClick={() => dispatch(togglePlannerCollapsed())}
                  aria-label="Expand mission planner"
                >
                  <PanelLeftOpen size={15} aria-hidden="true" />
                </button>
              </Tip>
              {primaryActionButton('right')}
            </div>
          </>
        )}
      </div>

      <Separator.Root className={styles.separator} />

      <ScrollArea.Root className={styles.scrollRoot}>
        <ScrollArea.Viewport className={styles.scrollViewport}>
          {isCollapsed ? (
            <div className={styles.railList}>
              {missions.map((mission, index) => (
                <Tip key={mission.id} label={mission.name} side="right">
                  <button
                    type="button"
                    className={`${styles.railMissionButton} ${
                      mission.id === selectedMissionId ? styles.railMissionActive : ''
                    }`}
                    onClick={() => {
                      dispatch(selectMission(mission.id));
                      dispatch(togglePlannerCollapsed());
                    }}
                    aria-label={mission.name}
                  >
                    {index + 1}
                  </button>
                </Tip>
              ))}
            </div>
          ) : listItems.length === 0 ? (
            <div className={styles.emptyState}>
              <span className={styles.emptyIcon} aria-hidden="true">
                {emptyConfig.icon}
              </span>
              <h3 className={styles.emptyTitle}>{emptyConfig.title}</h3>
              <p className={styles.emptyDescription}>{emptyConfig.description}</p>
              <button type="button" className={styles.primaryButton} onClick={emptyConfig.onAction}>
                {emptyConfig.buttonIcon}
                <span>{emptyConfig.buttonLabel}</span>
              </button>
            </div>
          ) : (
            <PlannerList
              items={listItems}
              onSelect={selectedMission ? undefined : (id) => dispatch(selectMission(id))}
              onReorder={(fromIndex, toIndex) =>
                dispatch(
                  selectedMission
                    ? reorderWaypoint({ missionId: selectedMission.id, fromIndex, toIndex })
                    : reorderMission({ fromIndex, toIndex }),
                )
              }
              onRemove={(id) =>
                dispatch(
                  selectedMission
                    ? removeWaypoint({ missionId: selectedMission.id, waypointId: id })
                    : removeMission(id),
                )
              }
            />
          )}
        </ScrollArea.Viewport>

        <ScrollArea.Scrollbar className={styles.scrollbar} orientation="vertical">
          <ScrollArea.Thumb className={styles.scrollThumb} />
        </ScrollArea.Scrollbar>
      </ScrollArea.Root>
    </aside>
  );
}
