import { Save } from '@carbon/icons-react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { saveMissions } from '../../store/missionsSlice';
import { selectHasUnsavedChanges } from '../../store/selectors';
import { formatSavedTime } from '../../utils/geo';
import { Tip } from '../Tip';
import { Settings } from './Settings';
import styles from './Header.module.css';

const SAVE_SHORTCUT = /mac|iphone|ipad|ipod/i.test(navigator.platform) ? '⌘S' : 'Ctrl+S';

// Radix mounts this when the tooltip opens, so relative times stay current.
function SaveTooltip() {
  const dirty = useAppSelector(selectHasUnsavedChanges);
  const lastSavedAt = useAppSelector((state) => state.missions.lastSavedAt);
  const empty = useAppSelector((state) => state.missions.items.length === 0);
  const saved = lastSavedAt && formatSavedTime(lastSavedAt);
  if (dirty) {
    return `Unsaved local changes${saved ? ` (${saved})` : ''} — ${SAVE_SHORTCUT} to save`;
  }
  return saved || (empty ? 'No saved missions yet' : 'All changes saved');
}

export function Header() {
  const dispatch = useAppDispatch();
  const dirty = useAppSelector(selectHasUnsavedChanges);
  const empty = useAppSelector(({ missions }) => !missions.lastSavedAt && !missions.items.length);
  const autosave = useAppSelector((state) => state.ui.settings.autosave);

  const [label, compactLabel, tone] = dirty
    ? ['Unsaved changes', 'Unsaved', styles.statusUnsaved]
    : empty
      ? ['Ready', 'Ready', styles.statusNeutral]
      : autosave
        ? ['Autosaved', 'Auto', styles.statusSaved]
        : ['Saved', 'Saved', styles.statusSaved];

  return (
    <header className={styles.header}>
      <h1 className={styles.title}>Mission Planner</h1>
      <div className={styles.actions}>
        <Tip label={<SaveTooltip />}>
          <div tabIndex={0} className={`${styles.saveStatus} ${tone}`} role="status" aria-live="polite">
            <span className={styles.statusDot} aria-hidden="true" />
            <span className={styles.statusLabelFull}>{label}</span>
            <span className={styles.statusLabelCompact} aria-hidden="true">{compactLabel}</span>
          </div>
        </Tip>

        <button
          type="button"
          className={styles.saveButton}
          disabled={!dirty}
          aria-keyshortcuts="Control+S Meta+S"
          onClick={() => dispatch(saveMissions())}
        >
          <Save size={16} aria-hidden="true" />
          <span>Save</span>
        </button>

        <Settings />
      </div>
    </header>
  );
}
