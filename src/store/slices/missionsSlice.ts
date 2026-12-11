import { createAction, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Coordinates, Mission, Waypoint } from '../../types/mission';
import { loadPersistedMissions, type PersistedMissionsPayload } from '../../utils/storage';

export interface MissionsState {
  items: Mission[];
  savedItems: Mission[];
  selectedMissionId: string | null;
  selectedWaypointId: string | null;
  hasUnsavedChanges: boolean;
  lastSavedAt: string | null;
}

function cloneMissions(missions: Mission[]): Mission[] {
  return missions.map((mission) => ({
    ...mission,
    waypoints: mission.waypoints.map((wp) => ({
      ...wp,
      coordinates: { ...wp.coordinates },
    })),
  }));
}

function serializeMissionContent(mission: Mission): string {
  return JSON.stringify({
    id: mission.id,
    name: mission.name,
    color: mission.color ?? null,
    waypoints: mission.waypoints.map((wp) => ({
      id: wp.id,
      name: wp.name,
      lng: wp.coordinates.lng,
      lat: wp.coordinates.lat,
    })),
  });
}

export function isMissionDirty(mission: Mission, savedItems: readonly Mission[]): boolean {
  const saved = savedItems.find((item) => item.id === mission.id);
  if (!saved) return true;
  return serializeMissionContent(mission) !== serializeMissionContent(saved);
}

export const saveMissions = createAction<'manual' | 'auto'>('missions/saveRequested');

export function snapshotForSave(state: MissionsState): PersistedMissionsPayload {
  const lastSavedAt = new Date().toISOString();
  const savedById = new Map(state.savedItems.map((mission) => [mission.id, mission]));
  const items = state.items.map((mission) => {
    const previous = savedById.get(mission.id);
    if (mission.savedAt && previous && serializeMissionContent(mission) === serializeMissionContent(previous)) {
      return mission;
    }
    return { ...mission, savedAt: lastSavedAt };
  });
  return { items, lastSavedAt };
}

function areMissionListsEqual(a: Mission[], b: Mission[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (serializeMissionContent(a[i]) !== serializeMissionContent(b[i])) {
      return false;
    }
  }
  return true;
}

function syncDirtyState(state: MissionsState) {
  state.hasUnsavedChanges = !areMissionListsEqual(state.items, state.savedItems);
}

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

const persisted = loadPersistedMissions();

const initialState: MissionsState = {
  items: cloneMissions(persisted.items),
  savedItems: cloneMissions(persisted.items),
  selectedMissionId: null,
  selectedWaypointId: null,
  hasUnsavedChanges: false,
  lastSavedAt: persisted.lastSavedAt,
};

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
      state.selectedWaypointId = null;
      syncDirtyState(state);
    },
    renameMission(state, action: PayloadAction<{ missionId: string; name: string }>) {
      const trimmed = action.payload.name.trim();
      if (!trimmed) return;
      const mission = state.items.find((item) => item.id === action.payload.missionId);
      if (!mission || mission.name === trimmed) return;
      mission.name = trimmed;
      mission.updatedAt = new Date().toISOString();
      syncDirtyState(state);
    },
    setMissionColor(
      state,
      action: PayloadAction<{ missionId: string; color: string | undefined }>,
    ) {
      const mission = state.items.find((item) => item.id === action.payload.missionId);
      if (!mission || mission.color === action.payload.color) return;
      mission.color = action.payload.color;
      mission.updatedAt = new Date().toISOString();
      syncDirtyState(state);
    },
    selectMission(state, action: PayloadAction<string | null>) {
      if (state.selectedMissionId !== action.payload) {
        state.selectedWaypointId = null;
      }
      state.selectedMissionId = action.payload;
    },
    reorderMission(state, action: PayloadAction<{ fromIndex: number; toIndex: number }>) {
      if (moveItem(state.items, action.payload.fromIndex, action.payload.toIndex)) {
        syncDirtyState(state);
      }
    },
    removeMission(state, action: PayloadAction<string>) {
      const index = state.items.findIndex((item) => item.id === action.payload);
      if (index === -1) return;
      state.items.splice(index, 1);
      if (state.selectedMissionId === action.payload) {
        state.selectedMissionId = null;
        state.selectedWaypointId = null;
      }
      syncDirtyState(state);
    },
    restoreMission(state, action: PayloadAction<{ mission: Mission; index: number }>) {
      if (state.items.some((item) => item.id === action.payload.mission.id)) return;
      const clampedIndex = Math.max(0, Math.min(action.payload.index, state.items.length));
      state.items.splice(clampedIndex, 0, {
        ...action.payload.mission,
        waypoints: action.payload.mission.waypoints.map((wp) => ({
          ...wp,
          coordinates: { ...wp.coordinates },
        })),
      });
      syncDirtyState(state);
    },
    selectWaypoint(state, action: PayloadAction<string | null>) {
      state.selectedWaypointId = action.payload;
    },
    addWaypoint(
      state,
      action: PayloadAction<{
        missionId: string;
        coordinates: Coordinates;
        name?: string;
      }>,
    ) {
      const mission = state.items.find((item) => item.id === action.payload.missionId);
      if (!mission) return;
      mission.waypoints.push({
        id: crypto.randomUUID(),
        name: action.payload.name?.trim() || `Waypoint ${mission.waypoints.length + 1}`,
        coordinates: action.payload.coordinates,
      });
      mission.updatedAt = new Date().toISOString();
      syncDirtyState(state);
    },
    renameWaypoint(
      state,
      action: PayloadAction<{ missionId: string; waypointId: string; name: string }>,
    ) {
      const trimmed = action.payload.name.trim();
      if (!trimmed) return;
      const mission = state.items.find((item) => item.id === action.payload.missionId);
      const waypoint = mission?.waypoints.find((wp) => wp.id === action.payload.waypointId);
      if (!mission || !waypoint || waypoint.name === trimmed) return;
      waypoint.name = trimmed;
      mission.updatedAt = new Date().toISOString();
      syncDirtyState(state);
    },
    moveWaypoint(
      state,
      action: PayloadAction<{ missionId: string; waypointId: string; coordinates: Coordinates }>,
    ) {
      const mission = state.items.find((item) => item.id === action.payload.missionId);
      const waypoint = mission?.waypoints.find((wp) => wp.id === action.payload.waypointId);
      if (!mission || !waypoint) return;
      const { lng, lat } = action.payload.coordinates;
      if (waypoint.coordinates.lng === lng && waypoint.coordinates.lat === lat) return;
      waypoint.coordinates = { lng, lat };
      mission.updatedAt = new Date().toISOString();
      syncDirtyState(state);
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
      syncDirtyState(state);
    },
    removeWaypoint(state, action: PayloadAction<{ missionId: string; waypointId: string }>) {
      const mission = state.items.find((item) => item.id === action.payload.missionId);
      if (!mission) return;
      const index = mission.waypoints.findIndex((wp) => wp.id === action.payload.waypointId);
      if (index === -1) return;
      mission.waypoints.splice(index, 1);
      if (state.selectedWaypointId === action.payload.waypointId) {
        state.selectedWaypointId = null;
      }
      mission.updatedAt = new Date().toISOString();
      syncDirtyState(state);
    },
    restoreWaypoint(
      state,
      action: PayloadAction<{ missionId: string; waypoint: Waypoint; index: number }>,
    ) {
      const mission = state.items.find((item) => item.id === action.payload.missionId);
      if (!mission) return;
      if (mission.waypoints.some((wp) => wp.id === action.payload.waypoint.id)) return;
      const clampedIndex = Math.max(0, Math.min(action.payload.index, mission.waypoints.length));
      mission.waypoints.splice(clampedIndex, 0, {
        ...action.payload.waypoint,
        coordinates: { ...action.payload.waypoint.coordinates },
      });
      mission.updatedAt = new Date().toISOString();
      syncDirtyState(state);
    },
    missionsSaved(state, { payload }: PayloadAction<PersistedMissionsPayload>) {
      state.items = payload.items;
      state.savedItems = cloneMissions(payload.items);
      state.hasUnsavedChanges = false;
      state.lastSavedAt = payload.lastSavedAt;
    },
    discardUnsavedChanges(state) {
      state.items = cloneMissions(state.savedItems);
      if (
        state.selectedMissionId &&
        !state.items.some((item) => item.id === state.selectedMissionId)
      ) {
        state.selectedMissionId = null;
        state.selectedWaypointId = null;
      } else if (state.selectedMissionId && state.selectedWaypointId) {
        const selected = state.items.find((item) => item.id === state.selectedMissionId);
        if (!selected?.waypoints.some((wp) => wp.id === state.selectedWaypointId)) {
          state.selectedWaypointId = null;
        }
      }
      state.hasUnsavedChanges = false;
    },
  },
});

export const {
  createMission,
  renameMission,
  setMissionColor,
  selectMission,
  reorderMission,
  removeMission,
  restoreMission,
  selectWaypoint,
  addWaypoint,
  renameWaypoint,
  moveWaypoint,
  reorderWaypoint,
  removeWaypoint,
  restoreWaypoint,
  missionsSaved,
  discardUnsavedChanges,
} = missionsSlice.actions;

export default missionsSlice.reducer;
