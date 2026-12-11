import { useId } from 'react';
import { Reset, SettingsAdjust } from '@carbon/icons-react';
import { Popover, Separator, Switch } from 'radix-ui';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { discardUnsavedChanges } from '../../store/missionsSlice';
import { selectHasUnsavedChanges } from '../../store/selectors';
import { showToast, updateSettings } from '../../store/uiSlice';
import { Tip } from '../Tip';
import styles from './Settings.module.css';

interface SegmentedSettingProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string; ariaLabel?: string }[];
  onChange: (value: T) => void;
}

function SegmentedSetting<T extends string>({ label, value, options, onChange }: SegmentedSettingProps<T>) {
  const id = useId();
  return (
    <div className={styles.settingRow}>
      <span id={id} className={styles.settingLabel}>{label}</span>
      <div className={styles.segmentedControl} role="group" aria-labelledby={id}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={styles.segmentedButton}
            aria-pressed={value === option.value}
            aria-label={option.ariaLabel}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Settings() {
  const dispatch = useAppDispatch();
  const dirty = useAppSelector(selectHasUnsavedChanges);
  const { distanceUnit, autosave, theme } = useAppSelector((state) => state.ui.settings);
  const autosaveSwitchId = useId();
  const autosaveHintId = useId();

  return (
    <Popover.Root>
      <Tip label="Settings">
        <Popover.Trigger className={styles.iconButton} aria-label="Settings">
          <SettingsAdjust size={16} aria-hidden="true" />
        </Popover.Trigger>
      </Tip>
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
            <SegmentedSetting
              label="Theme"
              value={theme}
              options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]}
              onChange={(theme) => dispatch(updateSettings({ theme }))}
            />
            <SegmentedSetting
              label="Distance units"
              value={distanceUnit}
              options={[
                { value: 'mi', label: 'mi', ariaLabel: 'Miles' },
                { value: 'km', label: 'km', ariaLabel: 'Kilometers' },
              ]}
              onChange={(distanceUnit) => dispatch(updateSettings({ distanceUnit }))}
            />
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
                  onCheckedChange={(autosave) => dispatch(updateSettings({ autosave }))}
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
          <Popover.Close
            className={styles.discardButton}
            disabled={!dirty}
            onClick={() => {
              dispatch(discardUnsavedChanges());
              dispatch(showToast({ message: 'Reverted unsaved changes' }));
            }}
          >
            <Reset size={14} aria-hidden="true" />
            <span>Discard unsaved changes</span>
          </Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
