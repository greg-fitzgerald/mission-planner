import { createSlice, isAnyOf, type PayloadAction } from '@reduxjs/toolkit';
import type { MobileSheetHeight } from '../types/mission';
import { loadPersistedSettings, type PersistedSettings } from '../utils/storage';
import {
  createMission,
  discardUnsavedChanges,
  removeMission,
  removeWaypoint,
  type DeletedItem,
  selectMission,
  selectWaypoint,
} from './missionsSlice';

interface ToastMessage {
  message: string;
  undo?: DeletedItem;
  isError?: boolean;
}

interface UiState {
  isAddingWaypoint: boolean;
  hoveredWaypointId: string | null;
  settings: PersistedSettings;
  mobileSheetHeight: MobileSheetHeight;
  toast: (ToastMessage & { id: string }) | null;
}

const initialState: UiState = {
  isAddingWaypoint: false,
  hoveredWaypointId: null,
  settings: loadPersistedSettings(),
  mobileSheetHeight: 'half',
  toast: null,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    togglePlannerCollapsed(state) {
      state.mobileSheetHeight = state.mobileSheetHeight === 'collapsed' ? 'half' : 'collapsed';
    },
    setMobileSheetHeight(state, { payload }: PayloadAction<MobileSheetHeight>) {
      state.mobileSheetHeight = payload;
    },
    setAddingWaypoint(state, { payload }: PayloadAction<boolean>) {
      state.isAddingWaypoint = payload;
      if (payload && state.mobileSheetHeight === 'full') state.mobileSheetHeight = 'half';
    },
    setHoveredWaypoint(state, { payload }: PayloadAction<string | null>) {
      state.hoveredWaypointId = payload;
    },
    updateSettings(state, { payload }: PayloadAction<Partial<PersistedSettings>>) {
      Object.assign(state.settings, payload);
    },
    showToast: {
      prepare: (toast: ToastMessage) => ({ payload: { ...toast, id: crypto.randomUUID() } }),
      reducer(state, { payload }: PayloadAction<ToastMessage & { id: string }>) {
        // A save notification shouldn't replace a pending undo.
        if (!payload.undo && !payload.isError && state.toast?.undo) return;
        state.toast = payload;
      },
    },
    dismissToast(state, { payload }: PayloadAction<string>) {
      if (state.toast?.id === payload) state.toast = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(selectWaypoint, (state, action) => {
        if (action.payload !== null) state.isAddingWaypoint = false;
      })
      .addCase(removeWaypoint, (state, action) => {
        if (state.hoveredWaypointId === action.payload.waypointId) state.hoveredWaypointId = null;
      })
      .addMatcher(
        isAnyOf(selectMission, createMission, removeMission, discardUnsavedChanges),
        (state, action) => {
          state.isAddingWaypoint = false;
          state.hoveredWaypointId = null;
          if (discardUnsavedChanges.match(action) && state.toast?.undo) state.toast = null;
          if (selectMission.match(action) && action.payload !== null && state.mobileSheetHeight === 'full') {
            state.mobileSheetHeight = 'half';
          }
        },
      );
  },
});

export const {
  togglePlannerCollapsed,
  setMobileSheetHeight,
  setAddingWaypoint,
  setHoveredWaypoint,
  updateSettings,
  showToast,
  dismissToast,
} = uiSlice.actions;

export default uiSlice.reducer;
