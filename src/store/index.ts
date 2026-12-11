import { configureStore } from '@reduxjs/toolkit';
import missionsReducer from './slices/missionsSlice';
import uiReducer from './slices/uiSlice';

export const store = configureStore({
  reducer: {
    missions: missionsReducer,
    ui: uiReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
