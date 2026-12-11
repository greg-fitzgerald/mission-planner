import { Compass, Save, Settings } from 'lucide-react';
import { Popover, Separator, Tooltip } from 'radix-ui';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { saveMissions } from '../../store/slices/missionsSlice';
import styles from './Header.module.css';

export function Header() {
  const dispatch = useAppDispatch();
  const hasUnsavedChanges = useAppSelector((state) => state.missions.hasUnsavedChanges);

  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <span className={styles.brandIcon} aria-hidden="true">
          <Compass size={16} />
        </span>
        <h1 className={styles.title}>Splash Mission Planner</h1>
      </div>

      <div className={styles.actions}>
        <div
          className={`${styles.statusPill} ${
            hasUnsavedChanges ? styles.statusUnsaved : styles.statusSaved
          }`}
          role="status"
          aria-live="polite"
        >
          <span className={styles.statusDot} aria-hidden="true" />
          <span className={styles.statusLabel}>
            {hasUnsavedChanges ? 'Unsaved changes' : 'Saved'}
          </span>
        </div>

        <button
          type="button"
          className={styles.saveButton}
          disabled={!hasUnsavedChanges}
          onClick={() => dispatch(saveMissions())}
        >
          <Save size={14} aria-hidden="true" />
          <span>Save</span>
        </button>

        <Popover.Root>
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
            >
              <h2 className={styles.popoverTitle}>Settings</h2>
              <Separator.Root className={styles.popoverSeparator} />
              <p className={styles.popoverBody}>
                Units, autosave, and theme preferences will be configured here.
              </p>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
    </header>
  );
}
