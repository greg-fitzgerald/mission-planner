import { useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Route,
} from 'lucide-react';
import { ScrollArea, Separator, Tooltip } from 'radix-ui';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { createMission, selectMission } from '../../store/slices/missionsSlice';
import { togglePlannerCollapsed } from '../../store/slices/uiSlice';
import type { Mission } from '../../types/mission';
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

export function MissionPlanner() {
  const dispatch = useAppDispatch();
  const missions = useAppSelector((state) => state.missions.items);
  const selectedMissionId = useAppSelector((state) => state.missions.selectedMissionId);
  const isCollapsed = useAppSelector((state) => state.ui.isPlannerCollapsed);

  const selectedMission =
    missions.find((mission) => mission.id === selectedMissionId) ?? null;

  // Retain the last selected mission so its header and content remain visible while sliding out.
  const [lastMission, setLastMission] = useState<Mission | null>(selectedMission);
  if (selectedMission && selectedMission !== lastMission) {
    setLastMission(selectedMission);
  }

  const isMissionView = selectedMission !== null;
  const activeDetailMission = selectedMission ?? lastMission;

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

                <Tooltip.Root>
                  <Tooltip.Trigger asChild>
                    <button
                      type="button"
                      className={`${styles.iconButton} ${styles.accentIconButton}`}
                      onClick={() => dispatch(createMission())}
                      aria-label="Create mission"
                    >
                      <Plus size={15} aria-hidden="true" />
                    </button>
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content className="radix-tooltip" sideOffset={6}>
                      New mission
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip.Root>
              </div>

              <div
                className={`${styles.headerPane} ${!isMissionView ? styles.slidePaneRight : ''}`}
                aria-hidden={!isMissionView}
                inert={!isMissionView}
              >
                <div className={styles.headerLeft}>
                  <Tooltip.Root>
                    <Tooltip.Trigger asChild>
                      <button
                        type="button"
                        className={styles.iconButton}
                        onClick={() => dispatch(selectMission(null))}
                        aria-label="Back to missions"
                      >
                        <ArrowLeft size={15} aria-hidden="true" />
                      </button>
                    </Tooltip.Trigger>
                    <Tooltip.Portal>
                      <Tooltip.Content className="radix-tooltip" sideOffset={6}>
                        All missions
                      </Tooltip.Content>
                    </Tooltip.Portal>
                  </Tooltip.Root>

                  <h2 className={styles.panelTitle}>
                    {activeDetailMission?.name ?? ''}
                  </h2>
                </div>
              </div>
            </div>

            <Tooltip.Root>
              <Tooltip.Trigger asChild>
                <button
                  type="button"
                  className={styles.iconButton}
                  onClick={() => dispatch(togglePlannerCollapsed())}
                  aria-label="Collapse mission planner"
                >
                  <PanelLeftClose size={15} aria-hidden="true" />
                </button>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content className="radix-tooltip" sideOffset={6}>
                  Collapse panel
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          </>
        ) : (
          <>
            <span className={styles.collapsedMobileTitle}>
              {selectedMission ? selectedMission.name : `Missions (${missions.length})`}
            </span>
            <div className={styles.collapsedHeaderButtons}>
              <Tooltip.Root>
                <Tooltip.Trigger asChild>
                  <button
                    type="button"
                    className={styles.iconButton}
                    onClick={() => dispatch(togglePlannerCollapsed())}
                    aria-label="Expand mission planner"
                  >
                    <PanelLeftOpen size={15} aria-hidden="true" />
                  </button>
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content className="radix-tooltip" side="right" sideOffset={8}>
                    Expand panel
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>

              <Tooltip.Root>
                <Tooltip.Trigger asChild>
                  <button
                    type="button"
                    className={`${styles.iconButton} ${styles.accentIconButton}`}
                    onClick={() => {
                      dispatch(createMission());
                      dispatch(togglePlannerCollapsed());
                    }}
                    aria-label="Create mission"
                  >
                    <Plus size={15} aria-hidden="true" />
                  </button>
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content className="radix-tooltip" side="right" sideOffset={8}>
                    New mission
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
            </div>
          </>
        )}
      </div>

      <Separator.Root className={styles.separator} />

      {isCollapsed ? (
        <PlannerScrollArea>
          <div className={styles.railList}>
            {missions.map((mission, index) => (
              <Tooltip.Root key={mission.id}>
                <Tooltip.Trigger asChild>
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
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Content className="radix-tooltip" side="right" sideOffset={8}>
                    {mission.name}
                  </Tooltip.Content>
                </Tooltip.Portal>
              </Tooltip.Root>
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
              {missions.length === 0 ? (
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
                <ul className={styles.list}>
                  {missions.map((mission) => (
                    <li key={mission.id}>
                      <button
                        type="button"
                        className={styles.rowButton}
                        onClick={() => dispatch(selectMission(mission.id))}
                      >
                        <span className={styles.rowMarker} aria-hidden="true" />
                        <span className={styles.rowContent}>
                          <span className={styles.rowTitle}>{mission.name}</span>
                          <span className={styles.rowMeta}>
                            {mission.waypoints.length}{' '}
                            {mission.waypoints.length === 1 ? 'waypoint' : 'waypoints'}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </PlannerScrollArea>
          </div>

          <div
            className={`${styles.bodyPane} ${!isMissionView ? styles.slidePaneRight : ''}`}
            aria-hidden={!isMissionView}
            inert={!isMissionView}
          >
            <PlannerScrollArea>
              {activeDetailMission && (
                <div className={styles.emptyState}>
                  <span className={styles.emptyIcon} aria-hidden="true">
                    <MapPin size={18} />
                  </span>
                  <h3 className={styles.emptyTitle}>No waypoints yet</h3>
                  <p className={styles.emptyDescription}>
                    Waypoint placement and route editing on the map will be wired up next.
                  </p>
                </div>
              )}
            </PlannerScrollArea>
          </div>
        </div>
      )}
    </aside>
  );
}
