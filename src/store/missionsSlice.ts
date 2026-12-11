import { createAction, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Coordinates, Mission, Waypoint } from '../types/mission';
import { sameCoordinates } from '../utils/geo';
import { loadPersistedMissions, type PersistedMissionsPayload } from '../utils/storage';

interface MissionsState extends PersistedMissionsPayload {
  savedItems: Mission[];
  selectedMissionId: string | null;
  selectedWaypointId: string | null;
}

interface NewItem {
  id: string;
  updatedAt: string;
}

function newItem(): NewItem {
  return { id: crypto.randomUUID(), updatedAt: new Date().toISOString() };
}

interface Reorder {
  fromIndex: number;
  toIndex: number;
}

interface WaypointId {
  missionId: string;
  waypointId: string;
}

type DeletedMission = { mission: Mission; index: number };
type DeletedWaypoint = { missionId: string; waypoint: Waypoint; index: number };
export type DeletedItem = DeletedMission | DeletedWaypoint;

export const saveMissions = createAction('missions/saveRequested');

function moveItem<T>(list: T[], { fromIndex, toIndex }: Reorder) {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return false;
  if (fromIndex >= list.length || toIndex >= list.length) return false;
  const [moved] = list.splice(fromIndex, 1);
  list.splice(toIndex, 0, moved);
  return true;
}

function findMission(state: MissionsState, id: string | null) {
  return state.items.find((mission) => mission.id === id);
}

// Stamp each action once. Invalid or unchanged edits leave the mission untouched.
function missionEdit<P extends { missionId: string }>(
  apply: (mission: Mission, payload: P, state: MissionsState) => boolean,
) {
  return {
    prepare: (payload: P) => ({ payload, meta: { updatedAt: new Date().toISOString() } }),
    reducer(state: MissionsState, { payload, meta }: PayloadAction<P, string, { updatedAt: string }>) {
      const mission = findMission(state, payload.missionId);
      if (mission && apply(mission, payload, state)) mission.updatedAt = meta.updatedAt;
    },
  };
}

const persisted = loadPersistedMissions();
const initialState: MissionsState = {
  ...persisted,
  savedItems: persisted.items,
  selectedMissionId: null,
  selectedWaypointId: null,
};

const missionsSlice = createSlice({
  name: 'missions',
  initialState,
  reducers: {
    createMission: {
      prepare: () => ({ payload: newItem() }),
      reducer(state, { payload }: PayloadAction<NewItem>) {
        state.items.push({ ...payload, name: `Mission ${state.items.length + 1}`, waypoints: [] });
        state.selectedMissionId = payload.id;
        state.selectedWaypointId = null;
      },
    },
    renameMission: missionEdit<{ missionId: string; name: string }>((mission, payload) => {
      const name = payload.name.trim();
      if (!name || mission.name === name) return false;
      mission.name = name;
      return true;
    }),
    setMissionColor: missionEdit<{ missionId: string; color: string }>((mission, { color }) => {
      if (mission.color === color) return false;
      mission.color = color;
      return true;
    }),
    selectMission(state, { payload }: PayloadAction<string | null>) {
      if (state.selectedMissionId !== payload) state.selectedWaypointId = null;
      state.selectedMissionId = payload;
    },
    reorderMission(state, { payload }: PayloadAction<Reorder>) {
      moveItem(state.items, payload);
    },
    removeMission(state, { payload }: PayloadAction<string>) {
      const index = state.items.findIndex((item) => item.id === payload);
      if (index === -1) return;
      state.items.splice(index, 1);
      if (state.selectedMissionId === payload) {
        state.selectedMissionId = null;
        state.selectedWaypointId = null;
      }
    },
    restoreMission(state, { payload }: PayloadAction<DeletedMission>) {
      if (findMission(state, payload.mission.id)) return;
      state.items.splice(Math.max(0, payload.index), 0, payload.mission);
    },
    selectWaypoint(state, { payload }: PayloadAction<string | null>) {
      state.selectedWaypointId = payload;
    },
    addWaypoint: {
      prepare: (payload: { missionId: string; coordinates: Coordinates }) => ({
        payload: { ...payload, ...newItem() },
      }),
      reducer(
        state,
        { payload }: PayloadAction<NewItem & { missionId: string; coordinates: Coordinates }>,
      ) {
        const mission = findMission(state, payload.missionId);
        if (!mission) return;
        mission.waypoints.push({
          id: payload.id,
          name: `Waypoint ${mission.waypoints.length + 1}`,
          coordinates: payload.coordinates,
        });
        mission.updatedAt = payload.updatedAt;
      },
    },
    renameWaypoint: missionEdit<WaypointId & { name: string }>((mission, payload) => {
      const waypoint = mission.waypoints.find((wp) => wp.id === payload.waypointId);
      const name = payload.name.trim();
      if (!waypoint || !name || waypoint.name === name) return false;
      waypoint.name = name;
      return true;
    }),
    moveWaypoint: missionEdit<WaypointId & { coordinates: Coordinates }>((mission, payload) => {
      const waypoint = mission.waypoints.find((wp) => wp.id === payload.waypointId);
      if (!waypoint || sameCoordinates(waypoint.coordinates, payload.coordinates)) return false;
      waypoint.coordinates = payload.coordinates;
      return true;
    }),
    reorderWaypoint: missionEdit<Reorder & { missionId: string }>((mission, payload) =>
      moveItem(mission.waypoints, payload),
    ),
    removeWaypoint: missionEdit<WaypointId>((mission, { waypointId }, state) => {
      const index = mission.waypoints.findIndex((wp) => wp.id === waypointId);
      if (index === -1) return false;
      mission.waypoints.splice(index, 1);
      if (state.selectedWaypointId === waypointId) state.selectedWaypointId = null;
      return true;
    }),
    restoreWaypoint: missionEdit<DeletedWaypoint>((mission, { waypoint, index }) => {
      if (mission.waypoints.some((wp) => wp.id === waypoint.id)) return false;
      mission.waypoints.splice(Math.max(0, index), 0, waypoint);
      return true;
    }),
    missionsSaved(state, { payload }: PayloadAction<PersistedMissionsPayload>) {
      // Redux Toolkit copies edited items on write, leaving the saved snapshot intact.
      state.items = payload.items;
      state.savedItems = payload.items;
      state.lastSavedAt = payload.lastSavedAt;
    },
    discardUnsavedChanges(state) {
      state.items = state.savedItems;
      const selected = findMission(state, state.selectedMissionId);
      if (!selected) state.selectedMissionId = null;
      if (!selected?.waypoints.some((wp) => wp.id === state.selectedWaypointId)) {
        state.selectedWaypointId = null;
      }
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

export function restoreDeletedItem(item: DeletedItem) {
  return 'mission' in item ? restoreMission(item) : restoreWaypoint(item);
}

export default missionsSlice.reducer;
