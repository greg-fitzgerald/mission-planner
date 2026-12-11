import { ChevronDown, ChevronUp, Edit, SidePanelClose, SidePanelOpen } from '@carbon/icons-react';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { renameMission, setMissionColor } from '../../store/missionsSlice';
import { togglePlannerCollapsed } from '../../store/uiSlice';
import { DEFAULT_MISSION_COLOR, type Mission } from '../../types/mission';
import { calculateRouteDistanceKm, formatDistance } from '../../utils/geo';
import { Tip } from '../Tip';
import { BackButton, RenameInput, RouteColorPicker } from './PlannerControls';
import controls from './PlannerControls.module.css';
import styles from './MissionPlanner.module.css';

function MissionHeader({ mission }: { mission: Mission }) {
  const dispatch = useAppDispatch();
  const unit = useAppSelector((state) => state.ui.settings.distanceUnit);
  const [editing, setEditing] = useState(false);
  const distance = formatDistance(calculateRouteDistanceKm(mission.waypoints), unit);
  const missionId = mission.id;

  return (
    <>
      <div className={styles.headerLeft}>
        <BackButton />
        <RouteColorPicker
          color={mission.color ?? DEFAULT_MISSION_COLOR}
          label={mission.name}
          side="bottom"
          onChange={(color) => dispatch(setMissionColor({ missionId, color }))}
        />
        {editing ? (
          <RenameInput
            name={mission.name}
            label="Rename mission"
            className={styles.headerRenameInput}
            onFinish={(name) => {
              setEditing(false);
              if (name) dispatch(renameMission({ missionId, name }));
            }}
          />
        ) : (
          <div className={styles.headerTitleGroup}>
            <h2 className={styles.panelTitle} onDoubleClick={() => setEditing(true)} title={mission.name}>
              {mission.name}
            </h2>
            <button
              type="button"
              className={`${controls.actionButton} ${styles.headerRenameButton}`}
              onClick={() => setEditing(true)}
              aria-label={`Rename ${mission.name}`}
              title="Rename mission"
            >
              <Edit size={13} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      {!editing && (
        <span className={styles.distanceBadge} title={`Total route distance: ${distance}`}>
          {distance}
        </span>
      )}
    </>
  );
}

interface PlannerHeaderProps {
  collapsed: boolean;
  mission?: Mission;
  detail?: Mission;
}

export function PlannerHeader({ collapsed, mission, detail }: PlannerHeaderProps) {
  const dispatch = useAppDispatch();
  const count = useAppSelector((state) => state.missions.items.length);
  const DesktopIcon = collapsed ? SidePanelOpen : SidePanelClose;
  const MobileIcon = collapsed ? ChevronUp : ChevronDown;
  const action = collapsed ? 'Expand' : 'Collapse';

  return (
    <div className={styles.panelHeader}>
      {collapsed ? (
        <span className={styles.collapsedMobileTitle}>{mission?.name ?? `Missions (${count})`}</span>
      ) : (
        <div className={styles.headerStage}>
          <div className={styles.headerPane} aria-hidden={!!mission} inert={!!mission}>
            <div className={styles.headerLeft}>
              <h2 className={styles.panelTitle}>Missions</h2>
              <span className={styles.countBadge}>{count}</span>
            </div>
          </div>
          <div className={styles.headerPane} aria-hidden={!mission} inert={!mission}>
            {detail && <MissionHeader key={mission?.id} mission={detail} />}
          </div>
        </div>
      )}
      <Tip label={`${action} panel`} side={collapsed ? 'right' : 'bottom'}>
        <button
          type="button"
          className={controls.iconButton}
          onClick={() => dispatch(togglePlannerCollapsed())}
          aria-label={`${action} mission planner`}
        >
          <DesktopIcon size={16} className={styles.desktopOnlyIcon} aria-hidden="true" />
          <MobileIcon size={16} className={styles.mobileOnlyIcon} aria-hidden="true" />
        </button>
      </Tip>
    </div>
  );
}
