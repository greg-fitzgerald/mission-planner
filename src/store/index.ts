import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import missionsReducer, { missionsSaved, saveMissions } from './missionsSlice';
import { selectDirtyMissionIds, selectHasUnsavedChanges } from './selectors';
import uiReducer, { showToast, updateSettings } from './uiSlice';
import { savePersistedMissions, savePersistedSettings } from '../utils/storage';

const persistence = createListenerMiddleware();

export const store = configureStore({
  reducer: { missions: missionsReducer, ui: uiReducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().prepend(persistence.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

function snapshotForSave(state: RootState) {
  const lastSavedAt = new Date().toISOString();
  const dirtyIds = selectDirtyMissionIds(state);
  const items = state.missions.items.map((mission) =>
    mission.savedAt && !dirtyIds.has(mission.id) ? mission : { ...mission, savedAt: lastSavedAt },
  );
  return { items, lastSavedAt };
}

const listen = persistence.startListening.withTypes<RootState, AppDispatch>();

listen({
  actionCreator: updateSettings,
  effect: (_, api) => {
    savePersistedSettings(api.getState().ui.settings);
  },
});

listen({
  predicate: (action, state, previous) =>
    saveMissions.match(action) ||
    (state.ui.settings.autosave &&
      (!previous.ui.settings.autosave || state.missions.items !== previous.missions.items)),
  effect: (action, api) => {
    const state = api.getState();
    if (!selectHasUnsavedChanges(state)) return;
    const snapshot = snapshotForSave(state);
    if (!savePersistedMissions(snapshot)) {
      api.dispatch(showToast({ message: 'Unable to save to browser storage', isError: true }));
      return;
    }
    api.dispatch(missionsSaved(snapshot));
    if (saveMissions.match(action)) api.dispatch(showToast({ message: 'Missions saved' }));
  },
});
