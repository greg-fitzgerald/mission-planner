import { useEffect, useLayoutEffect } from 'react';
import { Tooltip } from 'radix-ui';
import { Header } from './components/Header/Header';
import { MapView } from './components/Map/MapView';
import { MissionPlanner } from './components/MissionPlanner/MissionPlanner';
import { UndoToast } from './components/UndoToast';
import { useAppDispatch, useAppSelector } from './store/hooks';
import { saveMissions } from './store/missionsSlice';
import { selectHasUnsavedChanges } from './store/selectors';
import styles from './App.module.css';

export function App() {
  const dispatch = useAppDispatch();
  const mobileSheetHeight = useAppSelector((state) => state.ui.mobileSheetHeight);
  const theme = useAppSelector((state) => state.ui.settings.theme);
  const hasUnsavedChanges = useAppSelector(selectHasUnsavedChanges);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        dispatch(saveMissions());
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dispatch]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className={styles.app}>
        <Header />
        <main className={styles.workspace} data-mobile-sheet={mobileSheetHeight}>
          <MapView />
          <MissionPlanner />
          <UndoToast />
        </main>
      </div>
    </Tooltip.Provider>
  );
}
