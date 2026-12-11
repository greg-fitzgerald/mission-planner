import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { selectMission, selectWaypoint } from '../../store/missionsSlice';
import { setHoveredWaypoint, togglePlannerCollapsed } from '../../store/uiSlice';
import type { Mission } from '../../types/mission';
import { Tip } from '../Tip';
import { AddButton, BackButton, markerStyle } from './PlannerControls';
import { PlannerScrollArea } from './PlannerSheet';
import controls from './PlannerControls.module.css';
import styles from './PlannerRail.module.css';

export function PlannerRail({ mission }: { mission?: Mission }) {
  const dispatch = useAppDispatch();
  const missions = useAppSelector((state) => state.missions.items);
  const selectedId = useAppSelector((state) => state.missions.selectedWaypointId);
  const hoveredId = useAppSelector((state) => state.ui.hoveredWaypointId);

  return (
    <PlannerScrollArea>
      <div className={styles.railList}>
        {mission ? (
          <>
            <BackButton rail />
            {mission.waypoints.length > 0 && (
              <ul
                className={styles.railWaypointList}
                aria-label={`${mission.name} waypoints`}
                style={markerStyle(mission.color)}
                onMouseLeave={() => dispatch(setHoveredWaypoint(null))}
              >
                {mission.waypoints.map(({ id, name, coordinates }, index) => {
                  const selected = selectedId === id;
                  const coords = `${coordinates.lat.toFixed(3)}, ${coordinates.lng.toFixed(3)}`;
                  const highlight = () => dispatch(setHoveredWaypoint(id));
                  const unhighlight = () => {
                    if (hoveredId === id) dispatch(setHoveredWaypoint(null));
                  };
                  return (
                    <li key={id} className={styles.railWaypointItem}>
                      <Tip label={`${name} · ${coords}`} side="right">
                        <button
                          type="button"
                          className={`${controls.waypoint} ${styles.railWaypointButton}`}
                          data-hovered={hoveredId === id}
                          onMouseEnter={highlight}
                          onMouseLeave={unhighlight}
                          onFocus={highlight}
                          onBlur={unhighlight}
                          onClick={() => dispatch(selectWaypoint(selected ? null : id))}
                          aria-label={`${name} (${coords})`}
                          aria-pressed={selected}
                        >
                          {index + 1}
                        </button>
                      </Tip>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        ) : (
          missions.map(({ id, name, color }, index) => (
            <Tip key={id} label={name} side="right">
              <button
                type="button"
                className={styles.railMissionButton}
                style={markerStyle(color)}
                onClick={() => {
                  dispatch(selectMission(id));
                  dispatch(togglePlannerCollapsed());
                }}
                aria-label={name}
              >
                <span className={styles.railMissionDot} aria-hidden="true" />
                <span>{index + 1}</span>
              </button>
            </Tip>
          ))
        )}
        <AddButton waypoint={!!mission} variant="rail" />
      </div>
    </PlannerScrollArea>
  );
}
