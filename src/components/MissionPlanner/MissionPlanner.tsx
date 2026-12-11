import { useEffect, useState } from 'react';
import { CenterCircle, FlowData } from '@carbon/icons-react';
import { Separator } from 'radix-ui';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import {
  removeMission,
  removeWaypoint,
  renameMission,
  renameWaypoint,
  reorderMission,
  reorderWaypoint,
  selectMission,
  selectWaypoint,
  setMissionColor,
} from '../../store/missionsSlice';
import { selectActiveMission, selectDirtyMissionIds } from '../../store/selectors';
import { setHoveredWaypoint, showToast } from '../../store/uiSlice';
import type { Mission } from '../../types/mission';
import {
  calculateRouteDistanceKm,
  formatDistance,
  formatSavedTime,
  haversineDistanceKm,
} from '../../utils/geo';
import { AddButton } from './PlannerControls';
import { PlannerHeader } from './PlannerHeader';
import { PlannerList } from './PlannerList';
import { PlannerRail } from './PlannerRail';
import { PlannerScrollArea, PlannerSheet } from './PlannerSheet';
import styles from './MissionPlanner.module.css';

function MissionList() {
  const dispatch = useAppDispatch();
  const missions = useAppSelector((state) => state.missions.items);
  const dirtyIds = useAppSelector(selectDirtyMissionIds);
  const unit = useAppSelector((state) => state.ui.settings.distanceUnit);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const items = missions.map(({ id, name, waypoints, color, savedAt }) => {
    const status = savedAt && dirtyIds.has(id) ? 'Modified' : formatSavedTime(savedAt, now);
    const distance = formatDistance(calculateRouteDistanceKm(waypoints), unit);
    return { id, title: name, meta: `${distance} · ${status}`, color };
  });

  return (
    <PlannerList
      kind="missions"
      items={items}
      onSelect={(id) => dispatch(selectMission(id))}
      onRename={(missionId, name) => dispatch(renameMission({ missionId, name }))}
      onColorChange={(missionId, color) => dispatch(setMissionColor({ missionId, color }))}
      onReorder={(fromIndex, toIndex) => dispatch(reorderMission({ fromIndex, toIndex }))}
      onRemove={(index) => {
        const mission = missions[index];
        dispatch(removeMission(mission.id));
        dispatch(showToast({
          message: `Deleted "${mission.name}"`,
          undo: { mission, index },
        }));
      }}
    />
  );
}

function WaypointList({ mission }: { mission: Mission }) {
  const dispatch = useAppDispatch();
  const selectedId = useAppSelector((state) => state.missions.selectedWaypointId);
  const hoveredId = useAppSelector((state) => state.ui.hoveredWaypointId);
  const unit = useAppSelector((state) => state.ui.settings.distanceUnit);
  const { id: missionId, waypoints, color } = mission;
  const items = waypoints.map(({ id, name, coordinates }, index) => {
    const previous = waypoints[index - 1];
    let meta = `${coordinates.lat.toFixed(4)}, ${coordinates.lng.toFixed(4)}`;
    if (previous) {
      const distance = haversineDistanceKm(previous.coordinates, coordinates);
      meta += ` ·\u00a0+${formatDistance(distance, unit).replace(' ', '\u00a0')}`;
    }
    return { id, title: name, meta, color };
  });

  return (
    <PlannerList
      kind="waypoints"
      items={items}
      selectedId={selectedId}
      hoveredId={hoveredId}
      onSelect={(id) => dispatch(selectWaypoint(id === selectedId ? null : id))}
      onHoverChange={(id) => dispatch(setHoveredWaypoint(id))}
      onRename={(waypointId, name) => dispatch(renameWaypoint({ missionId, waypointId, name }))}
      onReorder={(fromIndex, toIndex) => dispatch(reorderWaypoint({ missionId, fromIndex, toIndex }))}
      onRemove={(index) => {
        const waypoint = waypoints[index];
        dispatch(removeWaypoint({ missionId, waypointId: waypoint.id }));
        dispatch(showToast({
          message: `Removed "${waypoint.name}"`,
          undo: { missionId, waypoint, index },
        }));
      }}
    />
  );
}

function ListPane({ mission }: { mission?: Mission }) {
  const missionCount = useAppSelector((state) => state.missions.items.length);
  const adding = useAppSelector((state) => state.ui.isAddingWaypoint);
  const empty = (mission ? mission.waypoints.length : missionCount) === 0;
  const Icon = mission ? CenterCircle : FlowData;

  return (
    <>
      <PlannerScrollArea>
        {empty ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyHeading}>
              <Icon size={18} className={styles.emptyGlyph} aria-hidden="true" />
              <h3 className={styles.emptyTitle}>{mission ? 'No waypoints yet' : 'No missions yet'}</h3>
            </div>
            <p className={styles.emptyDescription}>
              {!mission
                ? 'Create a mission to begin planning waypoints on the map.'
                : adding
                  ? 'Click anywhere on the map to drop a waypoint.'
                  : 'Click Add waypoint, then click on the map to drop points.'}
            </p>
            <AddButton waypoint={!!mission} variant="empty" />
          </div>
        ) : mission ? (
          <WaypointList key={mission.id} mission={mission} />
        ) : (
          <MissionList />
        )}
      </PlannerScrollArea>
      {!empty && (
        <div className={styles.panelFooter}>
          <AddButton waypoint={!!mission} variant="list" />
        </div>
      )}
    </>
  );
}

export function MissionPlanner() {
  const mission = useAppSelector(selectActiveMission);
  const collapsed = useAppSelector((state) => state.ui.mobileSheetHeight === 'collapsed');

  // Keep the previous detail pane mounted while it slides out.
  const [lastMission, setLastMission] = useState(mission);
  if (mission && mission !== lastMission) setLastMission(mission);
  const detail = mission ?? lastMission;

  return (
    <PlannerSheet>
      <PlannerHeader collapsed={collapsed} mission={mission} detail={detail} />
      <Separator.Root className={styles.separator} />
      {collapsed ? (
        <PlannerRail mission={mission} />
      ) : (
        <div className={styles.bodyStage}>
          <div className={styles.bodyPane} aria-hidden={!!mission} inert={!!mission}>
            <ListPane />
          </div>
          <div className={styles.bodyPane} aria-hidden={!mission} inert={!mission}>
            {detail && <ListPane mission={detail} />}
          </div>
        </div>
      )}
    </PlannerSheet>
  );
}
