import { useId, useState } from 'react';
import { Reset, Save, SettingsAdjust } from '@carbon/icons-react';
import { Popover, Separator, Switch, Tooltip } from 'radix-ui';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { discardUnsavedChanges, saveMissions } from '../../store/slices/missionsSlice';
import { setAutosave, setDistanceUnit, setTheme, showToast } from '../../store/slices/uiSlice';
import type { DistanceUnit, ThemeMode } from '../../types/mission';
import { formatSavedTime } from '../../utils/geo';
import styles from './Header.module.css';

const DISTANCE_UNITS: readonly { value: DistanceUnit; label: string; ariaLabel: string }[] = [
  { value: 'mi', label: 'mi', ariaLabel: 'Miles' },
  { value: 'km', label: 'km', ariaLabel: 'Kilometers' },
];

const THEME_MODES: readonly { value: ThemeMode; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
];

const SAVE_SHORTCUT_LABEL =
  typeof navigator !== 'undefined' && /mac|iphone|ipad|ipod/i.test(navigator.platform)
    ? '⌘S'
    : 'Ctrl+S';

export function Header() {
  const dispatch = useAppDispatch();
  const missionCount = useAppSelector((state) => state.missions.items.length);
  const hasUnsavedChanges = useAppSelector((state) => state.missions.hasUnsavedChanges);
  const lastSavedAt = useAppSelector((state) => state.missions.lastSavedAt);
  const distanceUnit = useAppSelector((state) => state.ui.distanceUnit);
  const autosave = useAppSelector((state) => state.ui.autosave);
  const theme = useAppSelector((state) => state.ui.theme);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tooltipNowMs, setTooltipNowMs] = useState(() => Date.now());

  const unitsLabelId = useId();
  const themeLabelId = useId();
  const autosaveSwitchId = useId();
  const autosaveHintId = useId();

  const isEmptyClean = !hasUnsavedChanges && lastSavedAt === null && missionCount === 0;

  const statusText = hasUnsavedChanges
    ? 'Unsaved changes'
    : isEmptyClean
      ? 'Ready'
      : autosave
        ? 'Autosaved'
        : 'Saved';

  const compactStatusText = hasUnsavedChanges
    ? 'Unsaved'
    : isEmptyClean
      ? 'Ready'
      : autosave
        ? 'Auto'
        : 'Saved';

  const statusToneClass = hasUnsavedChanges
    ? styles.statusUnsaved
    : isEmptyClean
      ? styles.statusNeutral
      : styles.statusSaved;

  const statusTooltip = hasUnsavedChanges
    ? lastSavedAt
      ? `Unsaved local changes (${formatSavedTime(lastSavedAt, tooltipNowMs)}) — ${SAVE_SHORTCUT_LABEL} to save`
      : `Unsaved local changes — ${SAVE_SHORTCUT_LABEL} to save`
    : isEmptyClean
      ? 'No saved missions yet'
      : lastSavedAt
        ? formatSavedTime(lastSavedAt, tooltipNowMs)
        : 'All changes saved';

  const handleSave = () => {
    if (!hasUnsavedChanges) return;
    dispatch(saveMissions('manual'));
  };

  const handleDiscardChanges = () => {
    if (!hasUnsavedChanges) return;
    dispatch(discardUnsavedChanges());
    dispatch(showToast({ message: 'Reverted unsaved changes' }));
    setSettingsOpen(false);
  };

  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <h1 className={styles.title}>Mission Planner</h1>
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
              className={`${styles.saveStatus} ${statusToneClass}`}
              role="status"
              aria-live="polite"
            >
              <span className={styles.statusDot} aria-hidden="true" />
              <span className={styles.statusLabelFull}>{statusText}</span>
              <span className={styles.statusLabelCompact} aria-hidden="true">
                {compactStatusText}
              </span>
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
          aria-keyshortcuts="Control+S Meta+S"
          onClick={handleSave}
        >
          <Save size={16} aria-hidden="true" />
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
                  <SettingsAdjust size={16} aria-hidden="true" />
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
                  <span id={themeLabelId} className={styles.settingLabel}>
                    Theme
                  </span>
                  <div
                    className={styles.segmentedControl}
                    role="group"
                    aria-labelledby={themeLabelId}
                  >
                    {THEME_MODES.map((mode) => {
                      const isActive = theme === mode.value;
                      return (
                        <button
                          key={mode.value}
                          type="button"
                          className={styles.segmentedButton}
                          data-active={isActive}
                          aria-pressed={isActive}
                          onClick={() => dispatch(setTheme(mode.value))}
                        >
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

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
                <Reset size={14} aria-hidden="true" />
                <span>Discard unsaved changes</span>
              </button>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
    </header>
  );
}
