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
  missionsSaved,
  snapshotForSave,
  setMissionColor,
} from './slices/missionsSlice';
import uiReducer, {
  setAutosave,
  setBasemap,
  setDistanceUnit,
  setTheme,
  showToast,
} from './slices/uiSlice';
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
  effect: (action, api) => {
    const state = api.getState() as RootState;
    if (!state.missions.hasUnsavedChanges) return;
    const snapshot = snapshotForSave(state.missions);
    if (!savePersistedMissions(snapshot)) {
      api.dispatch(showToast({ message: 'Unable to save to browser storage', isError: true }));
      return;
    }
    api.dispatch(missionsSaved(snapshot));
    if (action.payload === 'manual') api.dispatch(showToast({ message: 'Missions saved' }));
  },
});

persistenceMiddleware.startListening({
  matcher: missionMutationMatcher,
  effect: (_action, api) => {
    const state = api.getState() as RootState;
    if (state.ui.autosave && state.missions.hasUnsavedChanges) {
      api.dispatch(saveMissions('auto'));
    }
  },
});

persistenceMiddleware.startListening({
  matcher: isAnyOf(setDistanceUnit, setAutosave, setTheme, setBasemap),
  effect: (action, api) => {
    const state = api.getState() as RootState;
    savePersistedSettings({
      distanceUnit: state.ui.distanceUnit,
      autosave: state.ui.autosave,
      theme: state.ui.theme,
      basemap: state.ui.basemap,
    });
    if (setAutosave.match(action) && action.payload && state.missions.hasUnsavedChanges) {
      api.dispatch(saveMissions('auto'));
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
