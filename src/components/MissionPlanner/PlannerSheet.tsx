import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { ScrollArea } from 'radix-ui';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { setMobileSheetHeight } from '../../store/uiSlice';
import type { MobileSheetHeight } from '../../types/mission';
import { readPlannerLayout } from './plannerLayout';
import styles from './MissionPlanner.module.css';

const SHEET_STATES = {
  collapsed: { label: 'collapsed', next: 'half' },
  half: { label: 'half open', next: 'full' },
  full: { label: 'fully open', next: 'collapsed' },
} as const;

const SHEET_DRAG_THRESHOLD_PX = 6;
const SHEET_SNAP_DELTA_PX = 40;

export function PlannerSheet({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const mobileSheetHeight = useAppSelector((state) => state.ui.mobileSheetHeight);
  const panelRef = useRef<HTMLElement>(null);
  const sheetDragRef = useRef<{
    pointerId: number;
    startY: number;
    startHeight: number;
    collapsedHeight: number;
    halfHeight: number;
    fullHeight: number;
    moved: boolean;
  } | null>(null);
  const suppressSheetClickRef = useRef(false);
  const [dragHeightPx, setDragHeightPx] = useState<number | null>(null);

  // Keep the map controls at the sheet edge during both dragging and snapping.
  useEffect(() => {
    const panel = panelRef.current;
    const workspace = panel?.parentElement;
    if (!panel || !workspace) return;
    const observer = new ResizeObserver(() => {
      workspace.style.setProperty('--sheet-height', `${panel.offsetHeight}px`);
    });
    observer.observe(panel, { box: 'border-box' });
    return () => {
      observer.disconnect();
      workspace.style.removeProperty('--sheet-height');
    };
  }, []);

  const handleSheetPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const panelEl = panelRef.current;
    if (!panelEl) return;

    suppressSheetClickRef.current = false;
    const { collapsedHeight, halfHeight } = readPlannerLayout(panelEl);
    const fullHeight = panelEl.parentElement?.clientHeight ?? window.innerHeight;
    sheetDragRef.current = {
      collapsedHeight,
      halfHeight: Math.min(fullHeight - 40, halfHeight),
      fullHeight,
      pointerId: e.pointerId,
      startY: e.clientY,
      startHeight: panelEl.getBoundingClientRect().height,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSheetPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const drag = sheetDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const deltaY = drag.startY - e.clientY;
    if (!drag.moved && Math.abs(deltaY) < SHEET_DRAG_THRESHOLD_PX) return;

    drag.moved = true;
    setDragHeightPx(Math.max(drag.collapsedHeight, Math.min(drag.fullHeight, drag.startHeight + deltaY)));
  };

  const finishSheetDrag = (e: PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const drag = sheetDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    sheetDragRef.current = null;
    setDragHeightPx(null);

    if (!drag.moved || cancelled) return;
    suppressSheetClickRef.current = true;

    const deltaY = drag.startY - e.clientY;
    const { fullHeight, collapsedHeight, halfHeight } = drag;
    const finalHeight = drag.startHeight + deltaY;
    const nearTop = finalHeight >= (halfHeight + fullHeight) / 2;
    const nearBottom = finalHeight <= (collapsedHeight + halfHeight) / 2;

    // A deliberate swipe advances at least one stop. Short drags snap to the nearest one.
    let next: MobileSheetHeight = 'half';
    if (deltaY >= SHEET_SNAP_DELTA_PX) {
      if (mobileSheetHeight === 'half' || nearTop) next = 'full';
    } else if (deltaY <= -SHEET_SNAP_DELTA_PX) {
      if (mobileSheetHeight === 'half' || nearBottom) next = 'collapsed';
    } else if (nearBottom) {
      next = 'collapsed';
    } else if (finalHeight > (halfHeight + fullHeight) / 2) {
      next = 'full';
    }

    dispatch(setMobileSheetHeight(next));
  };

  const handleSheetClick = () => {
    if (suppressSheetClickRef.current) {
      suppressSheetClickRef.current = false;
      return;
    }
    dispatch(setMobileSheetHeight(SHEET_STATES[mobileSheetHeight].next));
  };

  return (
    <aside
      ref={panelRef}
      className={styles.panel}
      data-mobile-sheet={mobileSheetHeight}
      data-sheet-dragging={dragHeightPx !== null || undefined}
      style={{ height: dragHeightPx ?? undefined }}
      aria-label="Mission planner"
    >
      <button
        type="button"
        className={styles.sheetHandle}
        onPointerDown={handleSheetPointerDown}
        onPointerMove={handleSheetPointerMove}
        onPointerUp={(e) => finishSheetDrag(e, false)}
        onPointerCancel={(e) => finishSheetDrag(e, true)}
        onClick={handleSheetClick}
        aria-label={`Resize planner sheet (${SHEET_STATES[mobileSheetHeight].label})`}
      >
        <span className={styles.sheetHandleBar} aria-hidden="true" />
      </button>

      {children}
    </aside>
  );
}


export function PlannerScrollArea({ children }: { children: ReactNode }) {
  return (
    <ScrollArea.Root className={styles.scrollRoot}>
      <ScrollArea.Viewport className={styles.scrollViewport}>{children}</ScrollArea.Viewport>
      <ScrollArea.Scrollbar className={styles.scrollbar} orientation="vertical">
        <ScrollArea.Thumb className={styles.scrollThumb} />
      </ScrollArea.Scrollbar>
    </ScrollArea.Root>
  );
}
