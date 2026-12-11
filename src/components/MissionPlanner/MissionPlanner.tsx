import { useState, type ReactNode } from 'react';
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
  selectWaypoint,
} from '../../store/slices/missionsSlice';
import { toggleAddingWaypoint, togglePlannerCollapsed } from '../../store/slices/uiSlice';
import type { Mission } from '../../types/mission';
import { PlannerList } from './PlannerList';
import styles from './MissionPlanner.module.css';

function PlannerScrollArea({ children }: { children: ReactNode }) {
  return (
    <ScrollArea.Root className={styles.scrollRoot}>
      <ScrollArea.Viewport className={styles.scrollViewport}>{children}</ScrollArea.Viewport>
      <ScrollArea.Scrollbar className={styles.scrollbar} orientation="vertical">
        <ScrollArea.Thumb className={styles.scrollThumb} />
      </ScrollArea.Scrollbar>
    </ScrollArea.Root>
  );
}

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
  const selectedWaypointId = useAppSelector((state) => state.missions.selectedWaypointId);
  const isCollapsed = useAppSelector((state) => state.ui.isPlannerCollapsed);
  const isAddingWaypoint = useAppSelector((state) => state.ui.isAddingWaypoint);

  const selectedMission = missions.find((mission) => mission.id === selectedMissionId) ?? null;

  // Retain the last selected mission so its header and content remain visible while sliding out.
  const [lastMission, setLastMission] = useState<Mission | null>(selectedMission);
  if (selectedMission && selectedMission !== lastMission) {
    setLastMission(selectedMission);
  }

  const isMissionView = selectedMission !== null;
  const activeDetailMission = selectedMission ?? lastMission;

  const renderNewMissionButton = (side: 'bottom' | 'right') => (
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

  const renderAddWaypointButton = (side: 'bottom' | 'right') => (
    <Tip label={isAddingWaypoint ? 'Done adding waypoints (Esc)' : 'Add waypoint'} side={side}>
      <button
        type="button"
        className={`${styles.iconButton} ${
          isAddingWaypoint ? styles.activeIconButton : styles.accentIconButton
        }`}
        onClick={() => dispatch(toggleAddingWaypoint())}
        aria-label={isAddingWaypoint ? 'Stop adding waypoints' : 'Add waypoint'}
        aria-pressed={isAddingWaypoint}
      >
        <MapPinPlus size={15} aria-hidden="true" />
      </button>
    </Tip>
  );

  const missionItems = missions.map((mission) => ({
    id: mission.id,
    title: mission.name,
    meta: `${mission.waypoints.length} ${mission.waypoints.length === 1 ? 'waypoint' : 'waypoints'}`,
  }));

  const waypointItems = (activeDetailMission?.waypoints ?? []).map((wp) => ({
    id: wp.id,
    title: wp.name,
    meta: `${wp.coordinates.lat.toFixed(3)}, ${wp.coordinates.lng.toFixed(3)}`,
  }));

  return (
    <aside
      className={`${styles.panel} ${isCollapsed ? styles.panelCollapsed : ''}`}
      aria-label="Mission planner"
    >
      <div className={styles.panelHeader}>
        {!isCollapsed ? (
          <>
            <div className={styles.headerStage}>
              <div
                className={`${styles.headerPane} ${isMissionView ? styles.slidePaneLeft : ''}`}
                aria-hidden={isMissionView}
                inert={isMissionView}
              >
                <div className={styles.headerLeft}>
                  <h2 className={styles.panelTitle}>Missions</h2>
                  <span className={styles.countBadge}>{missions.length}</span>
                </div>

                {renderNewMissionButton('bottom')}
              </div>

              <div
                className={`${styles.headerPane} ${!isMissionView ? styles.slidePaneRight : ''}`}
                aria-hidden={!isMissionView}
                inert={!isMissionView}
              >
                <div className={styles.headerLeft}>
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

                  <h2 className={styles.panelTitle}>{activeDetailMission?.name ?? ''}</h2>
                </div>

                {renderAddWaypointButton('bottom')}
              </div>
            </div>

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
              {selectedMission ? renderAddWaypointButton('right') : renderNewMissionButton('right')}
            </div>
          </>
        )}
      </div>

      <Separator.Root className={styles.separator} />

      {isCollapsed ? (
        <PlannerScrollArea>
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
        </PlannerScrollArea>
      ) : (
        <div className={styles.bodyStage}>
          <div
            className={`${styles.bodyPane} ${isMissionView ? styles.slidePaneLeft : ''}`}
            aria-hidden={isMissionView}
            inert={isMissionView}
          >
            <PlannerScrollArea>
              {missionItems.length === 0 ? (
                <div className={styles.emptyState}>
                  <span className={styles.emptyIcon} aria-hidden="true">
                    <Route size={18} />
                  </span>
                  <h3 className={styles.emptyTitle}>No missions yet</h3>
                  <p className={styles.emptyDescription}>
                    Create a mission to begin planning waypoints on the map.
                  </p>
                  <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={() => dispatch(createMission())}
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>New Mission</span>
                  </button>
                </div>
              ) : (
                <PlannerList
                  items={missionItems}
                  onSelect={(id) => dispatch(selectMission(id))}
                  onReorder={(fromIndex, toIndex) =>
                    dispatch(reorderMission({ fromIndex, toIndex }))
                  }
                  onRemove={(id) => dispatch(removeMission(id))}
                />
              )}
            </PlannerScrollArea>
          </div>

          <div
            className={`${styles.bodyPane} ${!isMissionView ? styles.slidePaneRight : ''}`}
            aria-hidden={!isMissionView}
            inert={!isMissionView}
          >
            <PlannerScrollArea>
              {activeDetailMission &&
                (waypointItems.length === 0 ? (
                  <div className={styles.emptyState}>
                    <span className={styles.emptyIcon} aria-hidden="true">
                      <MapPin size={18} />
                    </span>
                    <h3 className={styles.emptyTitle}>No waypoints yet</h3>
                    <p className={styles.emptyDescription}>
                      {isAddingWaypoint
                        ? 'Click anywhere on the map to drop a waypoint.'
                        : 'Click Add Waypoint, then click on the map to drop points.'}
                    </p>
                    <button
                      type="button"
                      className={styles.primaryButton}
                      onClick={() => dispatch(toggleAddingWaypoint())}
                    >
                      <MapPinPlus size={14} aria-hidden="true" />
                      <span>{isAddingWaypoint ? 'Done Adding' : 'Add Waypoint'}</span>
                    </button>
                  </div>
                ) : (
                  <PlannerList
                    key={activeDetailMission.id}
                    items={waypointItems}
                    selectedId={selectedWaypointId}
                    onSelect={(id) =>
                      dispatch(selectWaypoint(id === selectedWaypointId ? null : id))
                    }
                    onReorder={(fromIndex, toIndex) => {
                      if (selectedMission) {
                        dispatch(
                          reorderWaypoint({ missionId: selectedMission.id, fromIndex, toIndex }),
                        );
                      }
                    }}
                    onRemove={(id) => {
                      if (selectedMission) {
                        dispatch(removeWaypoint({ missionId: selectedMission.id, waypointId: id }));
                      }
                    }}
                  />
                ))}
            </PlannerScrollArea>
          </div>
        </div>
      )}
    </aside>
  );
}
