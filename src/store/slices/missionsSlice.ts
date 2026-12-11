import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Coordinates, Mission } from '../../types/mission';

export interface MissionsState {
  items: Mission[];
  selectedMissionId: string | null;
  hasUnsavedChanges: boolean;
  lastSavedAt: string | null;
}

const initialState: MissionsState = {
  items: [],
  selectedMissionId: null,
  hasUnsavedChanges: false,
  lastSavedAt: null,
};

function moveItem<T>(list: T[], fromIndex: number, toIndex: number) {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length
  ) {
    return false;
  }
  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);
  return true;
}

const missionsSlice = createSlice({
  name: 'missions',
  initialState,
  reducers: {
    createMission(state, action: PayloadAction<{ name?: string } | undefined>) {
      const mission: Mission = {
        id: crypto.randomUUID(),
        name: action.payload?.name?.trim() || `Mission ${state.items.length + 1}`,
        waypoints: [],
        updatedAt: new Date().toISOString(),
      };
      state.items.push(mission);
      state.selectedMissionId = mission.id;
      state.hasUnsavedChanges = true;
    },
    selectMission(state, action: PayloadAction<string | null>) {
      state.selectedMissionId = action.payload;
    },
    reorderMission(state, action: PayloadAction<{ fromIndex: number; toIndex: number }>) {
      if (moveItem(state.items, action.payload.fromIndex, action.payload.toIndex)) {
        state.hasUnsavedChanges = true;
      }
    },
    removeMission(state, action: PayloadAction<string>) {
      const index = state.items.findIndex((item) => item.id === action.payload);
      if (index === -1) return;
      state.items.splice(index, 1);
      if (state.selectedMissionId === action.payload) {
        state.selectedMissionId = null;
      }
      state.hasUnsavedChanges = true;
    },
    addWaypoint(
      state,
      action: PayloadAction<{ missionId: string; coordinates: Coordinates; name?: string }>,
    ) {
      const mission = state.items.find((item) => item.id === action.payload.missionId);
      if (!mission) return;
      mission.waypoints.push({
        id: crypto.randomUUID(),
        name: action.payload.name?.trim() || `Waypoint ${mission.waypoints.length + 1}`,
        coordinates: action.payload.coordinates,
      });
      mission.updatedAt = new Date().toISOString();
      state.hasUnsavedChanges = true;
    },
    reorderWaypoint(
      state,
      action: PayloadAction<{ missionId: string; fromIndex: number; toIndex: number }>,
    ) {
      const mission = state.items.find((item) => item.id === action.payload.missionId);
      if (!mission || !moveItem(mission.waypoints, action.payload.fromIndex, action.payload.toIndex)) {
        return;
      }
      mission.updatedAt = new Date().toISOString();
      state.hasUnsavedChanges = true;
    },
    removeWaypoint(state, action: PayloadAction<{ missionId: string; waypointId: string }>) {
      const mission = state.items.find((item) => item.id === action.payload.missionId);
      if (!mission) return;
      const index = mission.waypoints.findIndex((wp) => wp.id === action.payload.waypointId);
      if (index === -1) return;
      mission.waypoints.splice(index, 1);
      mission.updatedAt = new Date().toISOString();
      state.hasUnsavedChanges = true;
    },
    saveMissions(state) {
      state.hasUnsavedChanges = false;
      state.lastSavedAt = new Date().toISOString();
    },
  },
});

export const {
  createMission,
  selectMission,
  reorderMission,
  removeMission,
  addWaypoint,
  reorderWaypoint,
  removeWaypoint,
  saveMissions,
} = missionsSlice.actions;
export default missionsSlice.reducer;
