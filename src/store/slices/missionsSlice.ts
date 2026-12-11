import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Mission } from '../../types/mission';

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

const missionsSlice = createSlice({
  name: 'missions',
  initialState,
  reducers: {
    createMission(state, action: PayloadAction<{ name?: string } | undefined>) {
      const nextIndex = state.items.length + 1;
      const mission: Mission = {
        id: crypto.randomUUID(),
        name: action.payload?.name?.trim() || `Mission ${nextIndex}`,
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
    saveMissions(state) {
      state.hasUnsavedChanges = false;
      state.lastSavedAt = new Date().toISOString();
    },
  },
});

export const { createMission, selectMission, saveMissions } = missionsSlice.actions;
export default missionsSlice.reducer;
