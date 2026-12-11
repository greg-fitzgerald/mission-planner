import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface UiState {
  isPlannerCollapsed: boolean;
}

const initialState: UiState = {
  isPlannerCollapsed: false,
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
  },
});

export const { togglePlannerCollapsed, setPlannerCollapsed } = uiSlice.actions;
export default uiSlice.reducer;
