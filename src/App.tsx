import { Tooltip } from 'radix-ui';
import { Header } from './components/Header/Header';
import { MapView } from './components/Map/MapView';
import { MissionPlanner } from './components/MissionPlanner/MissionPlanner';
import { useAppSelector } from './store/hooks';
import styles from './App.module.css';

export function App() {
  const isPlannerCollapsed = useAppSelector((state) => state.ui.isPlannerCollapsed);

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className={styles.app}>
        <Header />
        <main
          className={styles.workspace}
          data-planner-collapsed={isPlannerCollapsed}
        >
          <MapView />
          <MissionPlanner />
        </main>
      </div>
    </Tooltip.Provider>
  );
}

export default App;
