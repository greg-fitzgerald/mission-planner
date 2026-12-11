import { useId, useState } from 'react';
import { Compass, RotateCcw, Save, Settings } from 'lucide-react';
import { Popover, Separator, Switch, Tooltip } from 'radix-ui';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { discardUnsavedChanges, saveMissions } from '../../store/slices/missionsSlice';
import { setAutosave, setDistanceUnit, showToast } from '../../store/slices/uiSlice';
import type { DistanceUnit } from '../../types/mission';
import { formatSavedTime } from '../../utils/geo';
import styles from './Header.module.css';

const DISTANCE_UNITS: readonly { value: DistanceUnit; label: string; ariaLabel: string }[] = [
  { value: 'mi', label: 'mi', ariaLabel: 'Miles' },
  { value: 'km', label: 'km', ariaLabel: 'Kilometers' },
];

export function Header() {
  const dispatch = useAppDispatch();
  const hasUnsavedChanges = useAppSelector((state) => state.missions.hasUnsavedChanges);
  const lastSavedAt = useAppSelector((state) => state.missions.lastSavedAt);
  const distanceUnit = useAppSelector((state) => state.ui.distanceUnit);
  const autosave = useAppSelector((state) => state.ui.autosave);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tooltipNowMs, setTooltipNowMs] = useState(() => Date.now());

  const unitsLabelId = useId();
  const autosaveSwitchId = useId();
  const autosaveHintId = useId();

  const statusText = hasUnsavedChanges
    ? 'Unsaved changes'
    : autosave
      ? 'Autosaved'
      : 'Saved';

  const statusTooltip = hasUnsavedChanges
    ? lastSavedAt
      ? `Unsaved local changes (${formatSavedTime(lastSavedAt, tooltipNowMs)}) — Ctrl+S to save`
      : 'Unsaved local changes — Ctrl+S to save'
    : lastSavedAt
      ? formatSavedTime(lastSavedAt, tooltipNowMs)
      : 'All changes saved';

  const handleDiscardChanges = () => {
    if (!hasUnsavedChanges) return;
    dispatch(discardUnsavedChanges());
    dispatch(showToast({ message: 'Reverted unsaved changes' }));
    setSettingsOpen(false);
  };

  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <span className={styles.brandIcon} aria-hidden="true">
          <Compass size={16} />
        </span>
        <h1 className={styles.title}>Splash Mission Planner</h1>
      </div>

      <div className={styles.actions}>
        <Tooltip.Root
          onOpenChange={(open) => {
            if (open) setTooltipNowMs(Date.now());
          }}
        >
          <Tooltip.Trigger asChild>
            <div
              tabIndex={0}
              className={`${styles.statusPill} ${
                hasUnsavedChanges ? styles.statusUnsaved : styles.statusSaved
              }`}
              role="status"
              aria-live="polite"
            >
              <span className={styles.statusDot} aria-hidden="true" />
              <span className={styles.statusLabel}>{statusText}</span>
            </div>
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content className="radix-tooltip" sideOffset={6}>
              {statusTooltip}
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>

        <button
          type="button"
          className={styles.saveButton}
          disabled={!hasUnsavedChanges}
          aria-keyshortcuts="Control+S"
          onClick={() => dispatch(saveMissions())}
        >
          <Save size={14} aria-hidden="true" />
          <span>Save</span>
        </button>

        <Popover.Root open={settingsOpen} onOpenChange={setSettingsOpen}>
          <Tooltip.Root>
            <Tooltip.Trigger asChild>
              <Popover.Trigger asChild>
                <button
                  type="button"
                  className={styles.iconButton}
                  aria-label="Settings"
                >
                  <Settings size={15} aria-hidden="true" />
                </button>
              </Popover.Trigger>
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content className="radix-tooltip" sideOffset={6}>
                Settings
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>

          <Popover.Portal>
            <Popover.Content
              className={styles.popoverContent}
              align="end"
              sideOffset={8}
              collisionPadding={10}
            >
              <h2 className={styles.popoverTitle}>Settings</h2>
              <Separator.Root className={styles.popoverSeparator} />

              <div className={styles.settingsList}>
                <div className={styles.settingRow}>
                  <span id={unitsLabelId} className={styles.settingLabel}>
                    Distance units
                  </span>
                  <div
                    className={styles.segmentedControl}
                    role="group"
                    aria-labelledby={unitsLabelId}
                  >
                    {DISTANCE_UNITS.map((unit) => {
                      const isActive = distanceUnit === unit.value;
                      return (
                        <button
                          key={unit.value}
                          type="button"
                          className={styles.segmentedButton}
                          data-active={isActive}
                          aria-pressed={isActive}
                          aria-label={unit.ariaLabel}
                          onClick={() => dispatch(setDistanceUnit(unit.value))}
                        >
                          {unit.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className={styles.settingGroup}>
                  <div className={styles.settingRow}>
                    <label htmlFor={autosaveSwitchId} className={styles.settingLabel}>
                      Autosave
                    </label>
                    <Switch.Root
                      id={autosaveSwitchId}
                      className={styles.switchRoot}
                      checked={autosave}
                      aria-describedby={autosaveHintId}
                      onCheckedChange={(checked) => dispatch(setAutosave(checked))}
                    >
                      <Switch.Thumb className={styles.switchThumb} />
                    </Switch.Root>
                  </div>
                  <p id={autosaveHintId} className={styles.settingHint}>
                    Automatically save edits to browser storage
                  </p>
                </div>
              </div>

              <Separator.Root className={styles.popoverSeparator} />

              <button
                type="button"
                className={styles.discardButton}
                disabled={!hasUnsavedChanges}
                onClick={handleDiscardChanges}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Discard unsaved changes</span>
              </button>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
    </header>
  );
}
