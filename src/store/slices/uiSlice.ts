import { createSlice, isAnyOf, type PayloadAction } from '@reduxjs/toolkit';
import type { DistanceUnit, Mission, MobileSheetHeight, Waypoint } from '../../types/mission';
import { loadPersistedSettings } from '../../utils/storage';
import {
  createMission,
  discardUnsavedChanges,
  removeMission,
  removeWaypoint,
  selectMission,
  selectWaypoint,
} from './missionsSlice';

export type UndoActionPayload =
  | { type: 'restoreMission'; mission: Mission; index: number }
  | { type: 'restoreWaypoint'; missionId: string; waypoint: Waypoint; index: number };

export interface ToastMessage {
  id: string;
  message: string;
  undo?: UndoActionPayload;
}

export interface UiState {
  isPlannerCollapsed: boolean;
  isAddingWaypoint: boolean;
  hoveredWaypointId: string | null;
  distanceUnit: DistanceUnit;
  autosave: boolean;
  mobileSheetHeight: MobileSheetHeight;
  toast: ToastMessage | null;
}

const persistedSettings = loadPersistedSettings();

const initialState: UiState = {
  isPlannerCollapsed: false,
  isAddingWaypoint: false,
  hoveredWaypointId: null,
  distanceUnit: persistedSettings.distanceUnit,
  autosave: persistedSettings.autosave,
  mobileSheetHeight: 'half',
  toast: null,
};

const SHEET_ORDER: MobileSheetHeight[] = ['collapsed', 'half', 'full'];

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    togglePlannerCollapsed(state) {
      state.isPlannerCollapsed = !state.isPlannerCollapsed;
      state.mobileSheetHeight = state.isPlannerCollapsed ? 'collapsed' : 'half';
    },
    setPlannerCollapsed(state, action: PayloadAction<boolean>) {
      state.isPlannerCollapsed = action.payload;
      state.mobileSheetHeight = action.payload ? 'collapsed' : 'half';
    },
    setMobileSheetHeight(state, action: PayloadAction<MobileSheetHeight>) {
      state.mobileSheetHeight = action.payload;
      state.isPlannerCollapsed = action.payload === 'collapsed';
    },
    cycleMobileSheetHeight(state) {
      const idx = SHEET_ORDER.indexOf(state.mobileSheetHeight);
      const next = SHEET_ORDER[(idx + 1) % SHEET_ORDER.length];
      state.mobileSheetHeight = next;
      state.isPlannerCollapsed = next === 'collapsed';
    },
    toggleAddingWaypoint(state) {
      state.isAddingWaypoint = !state.isAddingWaypoint;
      if (state.isAddingWaypoint && state.mobileSheetHeight === 'full') {
        state.mobileSheetHeight = 'half';
      }
    },
    setAddingWaypoint(state, action: PayloadAction<boolean>) {
      state.isAddingWaypoint = action.payload;
      if (action.payload && state.mobileSheetHeight === 'full') {
        state.mobileSheetHeight = 'half';
      }
    },
    setHoveredWaypoint(state, action: PayloadAction<string | null>) {
      state.hoveredWaypointId = action.payload;
    },
    setDistanceUnit(state, action: PayloadAction<DistanceUnit>) {
      state.distanceUnit = action.payload;
    },
    setAutosave(state, action: PayloadAction<boolean>) {
      state.autosave = action.payload;
    },
    showToast(state, action: PayloadAction<{ message: string; undo?: UndoActionPayload }>) {
      state.toast = {
        id: crypto.randomUUID(),
        message: action.payload.message,
        undo: action.payload.undo,
      };
    },
    dismissToast(state, action: PayloadAction<string | undefined>) {
      if (!action.payload || state.toast?.id === action.payload) {
        state.toast = null;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(selectWaypoint, (state, action) => {
        if (action.payload !== null) state.isAddingWaypoint = false;
      })
      .addCase(removeWaypoint, (state, action) => {
        if (state.hoveredWaypointId === action.payload.waypointId) {
          state.hoveredWaypointId = null;
        }
      })
      .addCase(discardUnsavedChanges, (state) => {
        state.isAddingWaypoint = false;
        state.hoveredWaypointId = null;
        if (state.toast?.undo) {
          state.toast = null;
        }
      })
      .addMatcher(
        isAnyOf(selectMission, createMission, removeMission),
        (state) => {
          state.isAddingWaypoint = false;
          state.hoveredWaypointId = null;
        },
      );
  },
});

export const {
  togglePlannerCollapsed,
  setPlannerCollapsed,
  setMobileSheetHeight,
  cycleMobileSheetHeight,
  toggleAddingWaypoint,
  setAddingWaypoint,
  setHoveredWaypoint,
  setDistanceUnit,
  setAutosave,
  showToast,
  dismissToast,
} = uiSlice.actions;

export default uiSlice.reducer;
