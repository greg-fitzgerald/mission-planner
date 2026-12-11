import { useEffect, useLayoutEffect } from 'react';
import { Tooltip } from 'radix-ui';
import { Header } from './components/Header/Header';
import { MapView } from './components/Map/MapView';
import { MissionPlanner } from './components/MissionPlanner/MissionPlanner';
import { UndoToast } from './components/Toast/UndoToast';
import { useAppDispatch, useAppSelector } from './store/hooks';
import { saveMissions } from './store/slices/missionsSlice';
import styles from './App.module.css';

export function App() {
  const dispatch = useAppDispatch();
  const isPlannerCollapsed = useAppSelector((state) => state.ui.isPlannerCollapsed);
  const mobileSheetHeight = useAppSelector((state) => state.ui.mobileSheetHeight);
  const theme = useAppSelector((state) => state.ui.theme);
  const hasUnsavedChanges = useAppSelector((state) => state.missions.hasUnsavedChanges);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        dispatch(saveMissions('manual'));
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
        <main
          className={styles.workspace}
          data-planner-collapsed={isPlannerCollapsed}
          data-mobile-sheet={mobileSheetHeight}
        >
          <MapView />
          <MissionPlanner />
          <UndoToast />
        </main>
      </div>
    </Tooltip.Provider>
  );
}

export default App;
