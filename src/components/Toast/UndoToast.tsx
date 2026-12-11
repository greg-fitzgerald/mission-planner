import { useCallback, useEffect, useRef, useState, type FocusEvent } from 'react';
import { Close, Undo } from '@carbon/icons-react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { restoreMission, restoreWaypoint } from '../../store/slices/missionsSlice';
import { dismissToast } from '../../store/slices/uiSlice';
import styles from './UndoToast.module.css';

const TOAST_DURATION_MS = 5000;
const RESUME_MIN_MS = 1000;

export function UndoToast() {
  const dispatch = useAppDispatch();
  const toast = useAppSelector((state) => state.ui.toast);
  const toastId = toast?.id ?? null;

  const remainingMsRef = useRef<number>(TOAST_DURATION_MS);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    remainingMsRef.current = TOAST_DURATION_MS;
    setIsPaused(false);
  }, [toastId]);

  useEffect(() => {
    if (!toastId || isPaused) return;

    const startedAt = Date.now();
    const timeoutId = window.setTimeout(() => {
      dispatch(dismissToast(toastId));
    }, remainingMsRef.current);

    return () => {
      window.clearTimeout(timeoutId);
      const elapsed = Date.now() - startedAt;
      remainingMsRef.current = Math.max(RESUME_MIN_MS, remainingMsRef.current - elapsed);
    };
  }, [dispatch, isPaused, toastId]);

  const handleUndo = useCallback(() => {
    if (!toast?.undo) return;
    if (toast.undo.type === 'restoreMission') {
      dispatch(
        restoreMission({
          mission: toast.undo.mission,
          index: toast.undo.index,
        }),
      );
    } else if (toast.undo.type === 'restoreWaypoint') {
      dispatch(
        restoreWaypoint({
          missionId: toast.undo.missionId,
          waypoint: toast.undo.waypoint,
          index: toast.undo.index,
        }),
      );
    }
    dispatch(dismissToast(toast.id));
  }, [dispatch, toast]);

  useEffect(() => {
    if (!toast?.undo) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'z') {
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
        ) {
          return;
        }
        event.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, toast?.undo]);

  if (!toast) {
    return null;
  }

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setIsPaused(false);
    }
  };

  return (
    <div className={styles.toastRegion}>
      <div
        key={toast.id}
        className={styles.toast}
        role="status"
        aria-live="polite"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocus={() => setIsPaused(true)}
        onBlur={handleBlur}
      >
        <span className={styles.message}>{toast.message}</span>

        <div className={styles.actions}>
          {toast.undo && (
            <button
              type="button"
              className={styles.undoButton}
              onClick={handleUndo}
            >
              <Undo size={14} aria-hidden="true" />
              <span>Undo</span>
            </button>
          )}

          <button
            type="button"
            className={styles.dismissButton}
            aria-label="Dismiss notification"
            onClick={() => dispatch(dismissToast(toast.id))}
          >
            <Close size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
