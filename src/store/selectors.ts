import { createSelector } from '@reduxjs/toolkit';
import type { Mission } from '../types/mission';
import { sameCoordinates } from '../utils/geo';
import type { RootState } from './index';

const selectMissions = (state: RootState) => state.missions.items;

export const selectActiveMission = createSelector(
  [selectMissions, (state: RootState) => state.missions.selectedMissionId],
  (missions, id) => missions.find((mission) => mission.id === id),
);

export const selectHoveredWaypoint = createSelector(
  [selectMissions, selectActiveMission, (state: RootState) => state.ui.hoveredWaypointId],
  (missions, active, id) => {
    if (!id) return;
    for (const mission of active ? [active] : missions) {
      const waypoint = mission.waypoints.find((point) => point.id === id);
      if (waypoint) return waypoint;
    }
  },
);

// Ignore timestamps so undoing an edit restores the saved status.
function sameContent(a: Mission, b: Mission) {
  if (a === b) return true;
  return (
    a.name === b.name &&
    a.color === b.color &&
    a.waypoints.length === b.waypoints.length &&
    a.waypoints.every((point, i) => {
      const saved = b.waypoints[i];
      return (
        point.id === saved.id &&
        point.name === saved.name &&
        sameCoordinates(point.coordinates, saved.coordinates)
      );
    })
  );
}

const selectChanges = createSelector(
  [selectMissions, (state: RootState) => state.missions.savedItems],
  (items, savedItems) => {
    const dirtyIds = new Set<string>();
    if (items === savedItems) return { dirtyIds, hasChanges: false };

    const savedById = new Map(savedItems.map((mission) => [mission.id, mission]));
    for (const mission of items) {
      const saved = savedById.get(mission.id);
      if (!saved || !sameContent(mission, saved)) dirtyIds.add(mission.id);
    }
    // Deleting or reordering missions changes the list without modifying individual routes.
    const hasChanges =
      dirtyIds.size > 0 ||
      items.length !== savedItems.length ||
      items.some((mission, i) => mission.id !== savedItems[i].id);
    return { dirtyIds, hasChanges };
  },
);

export const selectDirtyMissionIds = (state: RootState) => selectChanges(state).dirtyIds;
export const selectHasUnsavedChanges = (state: RootState) => selectChanges(state).hasChanges;
