import { Tooltip } from 'radix-ui';
import { Header } from './components/Header/Header';
import { MapView } from './components/Map/MapView';
import { MissionPlanner } from './components/MissionPlanner/MissionPlanner';
import styles from './App.module.css';

export function App() {
  return (
    <Tooltip.Provider delayDuration={300}>
      <div className={styles.app}>
        <Header />
        <main className={styles.workspace}>
          <MapView />
          <MissionPlanner />
        </main>
      </div>
    </Tooltip.Provider>
  );
}

export default App;
