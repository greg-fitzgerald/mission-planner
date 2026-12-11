import { createSlice, isAnyOf, type PayloadAction } from '@reduxjs/toolkit';
import { createMission, removeMission, selectMission } from './missionsSlice';

export interface UiState {
  isPlannerCollapsed: boolean;
  isAddingWaypoint: boolean;
}

const initialState: UiState = {
  isPlannerCollapsed: false,
  isAddingWaypoint: false,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    togglePlannerCollapsed(state) {
      state.isPlannerCollapsed = !state.isPlannerCollapsed;
    },
    setPlannerCollapsed(state, action: PayloadAction<boolean>) {
      state.isPlannerCollapsed = action.payload;
    },
    toggleAddingWaypoint(state) {
      state.isAddingWaypoint = !state.isAddingWaypoint;
    },
    setAddingWaypoint(state, action: PayloadAction<boolean>) {
      state.isAddingWaypoint = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addMatcher(isAnyOf(selectMission, createMission, removeMission), (state) => {
      state.isAddingWaypoint = false;
    });
  },
});

export const {
  togglePlannerCollapsed,
  setPlannerCollapsed,
  toggleAddingWaypoint,
  setAddingWaypoint,
} = uiSlice.actions;
export default uiSlice.reducer;
