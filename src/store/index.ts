import { configureStore, createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit';
import missionsReducer, {
  addWaypoint,
  createMission,
  moveWaypoint,
  removeMission,
  removeWaypoint,
  renameMission,
  renameWaypoint,
  reorderMission,
  reorderWaypoint,
  restoreMission,
  restoreWaypoint,
  saveMissions,
  setMissionColor,
} from './slices/missionsSlice';
import uiReducer, { setAutosave, setDistanceUnit, showToast } from './slices/uiSlice';
import { savePersistedMissions, savePersistedSettings } from '../utils/storage';

const persistenceMiddleware = createListenerMiddleware();

const missionMutationMatcher = isAnyOf(
  createMission,
  renameMission,
  reorderMission,
  removeMission,
  restoreMission,
  addWaypoint,
  renameWaypoint,
  setMissionColor,
  moveWaypoint,
  reorderWaypoint,
  removeWaypoint,
  restoreWaypoint,
);

persistenceMiddleware.startListening({
  actionCreator: saveMissions,
  effect: (_action, api) => {
    const state = api.getState() as RootState;
    const ok = savePersistedMissions({
      items: state.missions.items,
      lastSavedAt: state.missions.lastSavedAt,
    });
    if (!ok) {
      api.dispatch(showToast({ message: 'Unable to save to browser storage' }));
    }
  },
});

persistenceMiddleware.startListening({
  matcher: missionMutationMatcher,
  effect: (_action, api) => {
    const state = api.getState() as RootState;
    if (state.ui.autosave && state.missions.hasUnsavedChanges) {
      api.dispatch(saveMissions());
    }
  },
});

persistenceMiddleware.startListening({
  matcher: isAnyOf(setDistanceUnit, setAutosave),
  effect: (action, api) => {
    const state = api.getState() as RootState;
    savePersistedSettings({
      distanceUnit: state.ui.distanceUnit,
      autosave: state.ui.autosave,
    });
    if (setAutosave.match(action) && action.payload && state.missions.hasUnsavedChanges) {
      api.dispatch(saveMissions());
    }
  },
});

export const store = configureStore({
  reducer: {
    missions: missionsReducer,
    ui: uiReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().prepend(persistenceMiddleware.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
