import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';
import {
  AddLarge,
  ArrowLeft,
  CenterCircle,
  ChevronDown,
  ChevronUp,
  Edit,
  FlowData,
  MapIdentify,
  SidePanelClose,
  SidePanelOpen,
} from '@carbon/icons-react';
import { ScrollArea, Separator, Tooltip } from 'radix-ui';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import {
  createMission,
  isMissionDirty,
  removeMission,
  removeWaypoint,
  renameMission,
  renameWaypoint,
  reorderMission,
  reorderWaypoint,
  selectMission,
  selectWaypoint,
  setMissionColor,
} from '../../store/slices/missionsSlice';
import {
  cycleMobileSheetHeight,
  setHoveredWaypoint,
  setMobileSheetHeight,
  showToast,
  toggleAddingWaypoint,
  togglePlannerCollapsed,
} from '../../store/slices/uiSlice';
import {
  DEFAULT_MISSION_COLOR,
  type Mission,
  type MobileSheetHeight,
} from '../../types/mission';
import {
  calculateRouteDistanceKm,
  formatDistance,
  formatSavedTime,
  haversineDistanceKm,
} from '../../utils/geo';
import { PlannerList, RouteColorPicker } from './PlannerList';
import styles from './MissionPlanner.module.css';

const SHEET_STATE_LABELS: Record<MobileSheetHeight, string> = {
  collapsed: 'collapsed',
  half: 'half open',
  full: 'fully open',
};

const SHEET_COLLAPSED_HEIGHT_PX = 54;
const SHEET_DRAG_THRESHOLD_PX = 6;
const SHEET_SNAP_DELTA_PX = 40;

function PlannerScrollArea({ children }: { children: ReactNode }) {
  return (
    <ScrollArea.Root className={styles.scrollRoot}>
      <ScrollArea.Viewport className={styles.scrollViewport}>{children}</ScrollArea.Viewport>
      <ScrollArea.Scrollbar className={styles.scrollbar} orientation="vertical">
        <ScrollArea.Thumb className={styles.scrollThumb} />
      </ScrollArea.Scrollbar>
    </ScrollArea.Root>
  );
}

function Tip({
  label,
  side = 'bottom',
  children,
}: {
  label: string;
  side?: 'bottom' | 'right';
  children: ReactNode;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="radix-tooltip" side={side} sideOffset={side === 'right' ? 8 : 6}>
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function MissionPlanner() {
  const dispatch = useAppDispatch();
  const missions = useAppSelector((state) => state.missions.items);
  const savedItems = useAppSelector((state) => state.missions.savedItems);
  const selectedMissionId = useAppSelector((state) => state.missions.selectedMissionId);
  const selectedWaypointId = useAppSelector((state) => state.missions.selectedWaypointId);
  const isCollapsed = useAppSelector((state) => state.ui.isPlannerCollapsed);
  const isAddingWaypoint = useAppSelector((state) => state.ui.isAddingWaypoint);
  const hoveredWaypointId = useAppSelector((state) => state.ui.hoveredWaypointId);
  const distanceUnit = useAppSelector((state) => state.ui.distanceUnit);
  const mobileSheetHeight = useAppSelector((state) => state.ui.mobileSheetHeight);

  const selectedMission = missions.find((mission) => mission.id === selectedMissionId) ?? null;

  // Retain the last selected mission so its header and content remain visible while sliding out.
  const [lastMission, setLastMission] = useState<Mission | null>(selectedMission);
  if (selectedMission && selectedMission !== lastMission) {
    setLastMission(selectedMission);
  }

  // Periodically refresh relative saved timestamps ("Saved 1m ago", etc.).
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Inline rename state for the active mission title in the detail header bar.
  const [editingHeaderMissionId, setEditingHeaderMissionId] = useState<string | null>(null);
  const [headerDraft, setHeaderDraft] = useState('');
  const headerInputRef = useRef<HTMLInputElement>(null);
  const headerEditActionRef = useRef<'commit' | 'cancel' | null>(null);

  const isEditingHeader =
    !isCollapsed && selectedMission !== null && editingHeaderMissionId === selectedMission.id;

  useEffect(() => {
    if (isEditingHeader && headerInputRef.current) {
      headerInputRef.current.focus();
      headerInputRef.current.select();
    }
  }, [isEditingHeader]);

  useEffect(() => {
    setEditingHeaderMissionId(null);
  }, [selectedMissionId, isCollapsed]);

  const startHeaderEdit = () => {
    if (!selectedMission) return;
    headerEditActionRef.current = null;
    setHeaderDraft(selectedMission.name);
    setEditingHeaderMissionId(selectedMission.id);
  };

  const commitHeaderEdit = () => {
    const trimmed = headerDraft.trim();
    setEditingHeaderMissionId(null);
    if (trimmed && selectedMission) {
      dispatch(renameMission({ missionId: selectedMission.id, name: trimmed }));
    }
  };

  const cancelHeaderEdit = () => {
    headerEditActionRef.current = 'cancel';
    setEditingHeaderMissionId(null);
  };

  // Mobile bottom-sheet drag state.
  const panelRef = useRef<HTMLElement>(null);
  const sheetDragRef = useRef<{
    pointerId: number;
    startY: number;
    startHeight: number;
    collapsedHeight: number;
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

    sheetDragRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startHeight: panelEl.getBoundingClientRect().height,
      collapsedHeight: SHEET_COLLAPSED_HEIGHT_PX + parseFloat(getComputedStyle(panelEl).paddingBottom),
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
    const maxHeight = panelRef.current?.parentElement?.clientHeight ?? window.innerHeight;
    const nextHeight = Math.max(
      drag.collapsedHeight,
      Math.min(maxHeight, drag.startHeight + deltaY),
    );
    setDragHeightPx(nextHeight);
  };

  const finishSheetDrag = (e: PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const drag = sheetDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    sheetDragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragHeightPx(null);

    if (!drag.moved) return;

    suppressSheetClickRef.current = true;
    if (cancelled) return;

    const deltaY = drag.startY - e.clientY;
    const fullHeight = panelRef.current?.parentElement?.clientHeight ?? window.innerHeight;
    const halfHeight = Math.min(fullHeight - 40, Math.round(window.innerHeight * 0.44));
    const finalHeight = Math.max(
      drag.collapsedHeight,
      Math.min(fullHeight, drag.startHeight + deltaY),
    );

    let nextSheet: MobileSheetHeight;
    if (deltaY >= SHEET_SNAP_DELTA_PX) {
      if (finalHeight >= (halfHeight + fullHeight) / 2 || mobileSheetHeight === 'half') {
        nextSheet = 'full';
      } else {
        nextSheet = 'half';
      }
    } else if (deltaY <= -SHEET_SNAP_DELTA_PX) {
      if (finalHeight <= (drag.collapsedHeight + halfHeight) / 2 || mobileSheetHeight === 'half') {
        nextSheet = 'collapsed';
      } else {
        nextSheet = 'half';
      }
    } else {
      const candidates: Array<{ height: MobileSheetHeight; px: number }> = [
        { height: 'collapsed', px: drag.collapsedHeight },
        { height: 'half', px: halfHeight },
        { height: 'full', px: fullHeight },
      ];
      nextSheet = candidates.reduce((best, current) =>
        Math.abs(current.px - finalHeight) < Math.abs(best.px - finalHeight) ? current : best,
      ).height;
    }

    dispatch(setMobileSheetHeight(nextSheet));
  };

  const handleSheetClick = () => {
    if (suppressSheetClickRef.current) {
      suppressSheetClickRef.current = false;
      return;
    }
    dispatch(cycleMobileSheetHeight());
  };

  const isMissionView = selectedMission !== null;
  const activeDetailMission = selectedMission ?? lastMission;

  const handleRemoveMission = (id: string) => {
    const index = missions.findIndex((mission) => mission.id === id);
    if (index === -1) return;
    const mission = missions[index];
    dispatch(removeMission(id));
    dispatch(
      showToast({
        message: `Deleted "${mission.name}"`,
        undo: { type: 'restoreMission', mission, index },
      }),
    );
  };

  const handleRemoveWaypoint = (waypointId: string) => {
    if (!selectedMission) return;
    const index = selectedMission.waypoints.findIndex((wp) => wp.id === waypointId);
    if (index === -1) return;
    const waypoint = selectedMission.waypoints[index];
    dispatch(removeWaypoint({ missionId: selectedMission.id, waypointId }));
    dispatch(
      showToast({
        message: `Removed "${waypoint.name}"`,
        undo: {
          type: 'restoreWaypoint',
          missionId: selectedMission.id,
          waypoint,
          index,
        },
      }),
    );
  };

  const renderCollapsedAddButton = () =>
    selectedMission ? (
      <Tip label={isAddingWaypoint ? 'Done adding waypoints (Esc)' : 'Add waypoint'} side="right">
        <button
          type="button"
          className={`${styles.railAddButton} ${isAddingWaypoint ? styles.activeIconButton : ''}`}
          onClick={() => dispatch(toggleAddingWaypoint())}
          aria-label={isAddingWaypoint ? 'Stop adding waypoints' : 'Add waypoint'}
          aria-pressed={isAddingWaypoint}
        >
          <MapIdentify size={15} aria-hidden="true" />
        </button>
      </Tip>
    ) : (
      <Tip label="Add mission" side="right">
        <button
          type="button"
          className={styles.railAddButton}
          onClick={() => {
            dispatch(createMission());
            if (isCollapsed) dispatch(togglePlannerCollapsed());
          }}
          aria-label="Add mission"
        >
          <AddLarge size={15} aria-hidden="true" />
        </button>
      </Tip>
    );

  const missionItems = missions.map((mission) => {
    const dirty = isMissionDirty(mission, savedItems);
    const savedLabel = !mission.savedAt
      ? 'Unsaved'
      : dirty
        ? 'Modified'
        : formatSavedTime(mission.savedAt, nowMs);
    const routeLabel = formatDistance(calculateRouteDistanceKm(mission.waypoints), distanceUnit);

    return {
      id: mission.id,
      title: mission.name,
      meta: `${routeLabel} · ${savedLabel}`,
      color: mission.color,
    };
  });

  const activeMissionColor = activeDetailMission?.color ?? DEFAULT_MISSION_COLOR;
  const activeMissionDistance = activeDetailMission
    ? formatDistance(calculateRouteDistanceKm(activeDetailMission.waypoints), distanceUnit)
    : null;

  const activeWaypoints = activeDetailMission?.waypoints ?? [];
  const waypointItems = activeWaypoints.map((wp, index) => {
    const coords = `${wp.coordinates.lat.toFixed(4)}, ${wp.coordinates.lng.toFixed(4)}`;
    const previous = activeWaypoints[index - 1];
    const legDistance = previous && haversineDistanceKm(previous.coordinates, wp.coordinates);
    const legLabel = legDistance === undefined ? '' :
      ` ·\u00a0+${formatDistance(legDistance, distanceUnit).replace(' ', '\u00a0')}`;
    return {
      id: wp.id,
      title: wp.name,
      meta: `${coords}${legLabel}`,
      color: activeMissionColor,
    };
  });

  return (
    <aside
      ref={panelRef}
      className={`${styles.panel} ${isCollapsed ? styles.panelCollapsed : ''}`}
      data-mobile-sheet={mobileSheetHeight}
      data-sheet-dragging={dragHeightPx !== null || undefined}
      style={dragHeightPx !== null ? { height: `${dragHeightPx}px` } : undefined}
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
        aria-label={`Resize planner sheet (${SHEET_STATE_LABELS[mobileSheetHeight]})`}
      >
        <span className={styles.sheetHandleBar} aria-hidden="true" />
      </button>

      <div className={styles.panelHeader}>
        {!isCollapsed ? (
          <>
            <div className={styles.headerStage}>
              <div
                className={`${styles.headerPane} ${isMissionView ? styles.slidePaneLeft : ''}`}
                aria-hidden={isMissionView}
                inert={isMissionView}
              >
                <div className={styles.headerLeft}>
                  <h2 className={styles.panelTitle}>Missions</h2>
                  <span className={styles.countBadge}>{missions.length}</span>
                </div>
              </div>

              <div
                className={`${styles.headerPane} ${!isMissionView ? styles.slidePaneRight : ''}`}
                aria-hidden={!isMissionView}
                inert={!isMissionView}
              >
                <div className={styles.headerLeft}>
                  <Tip label="All missions">
                    <button
                      type="button"
                      className={styles.iconButton}
                      onClick={() => dispatch(selectMission(null))}
                      aria-label="Back to missions"
                    >
                      <ArrowLeft size={16} aria-hidden="true" />
                    </button>
                  </Tip>

                  {selectedMission && (
                    <RouteColorPicker
                      color={selectedMission.color ?? DEFAULT_MISSION_COLOR}
                      label={selectedMission.name}
                      side="bottom"
                      onChange={(color) =>
                        dispatch(setMissionColor({ missionId: selectedMission.id, color }))
                      }
                    />
                  )}

                  {isEditingHeader ? (
                    <input
                      ref={headerInputRef}
                      type="text"
                      maxLength={80}
                      className={styles.headerRenameInput}
                      value={headerDraft}
                      aria-label="Rename mission"
                      onChange={(e) => setHeaderDraft(e.target.value)}
                      onBlur={() => {
                        if (headerEditActionRef.current !== null) return;
                        headerEditActionRef.current = 'commit';
                        commitHeaderEdit();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          e.stopPropagation();
                          headerEditActionRef.current = 'commit';
                          commitHeaderEdit();
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          e.stopPropagation();
                          e.nativeEvent.stopPropagation();
                          cancelHeaderEdit();
                        }
                      }}
                    />
                  ) : (
                    <div className={styles.headerTitleGroup}>
                      <h2
                        className={styles.panelTitle}
                        onDoubleClick={startHeaderEdit}
                        title={activeDetailMission?.name ?? ''}
                      >
                        {activeDetailMission?.name ?? ''}
                      </h2>
                      {selectedMission && (
                        <button
                          type="button"
                          className={styles.headerRenameButton}
                          onClick={startHeaderEdit}
                          aria-label={`Rename ${selectedMission.name}`}
                          title="Rename mission"
                        >
                          <Edit size={13} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {!isEditingHeader && activeMissionDistance && (
                  <span
                    className={styles.distanceBadge}
                    title={`Total route distance: ${activeMissionDistance}`}
                  >
                    {activeMissionDistance}
                  </span>
                )}
              </div>
            </div>

            <Tip label="Collapse panel">
              <button
                type="button"
                className={styles.iconButton}
                onClick={() => dispatch(togglePlannerCollapsed())}
                aria-label="Collapse mission planner"
              >
                <SidePanelClose size={16} className={styles.desktopOnlyIcon} aria-hidden="true" />
                <ChevronDown size={16} className={styles.mobileOnlyIcon} aria-hidden="true" />
              </button>
            </Tip>
          </>
        ) : (
          <>
            <span className={styles.collapsedMobileTitle}>
              {selectedMission ? selectedMission.name : `Missions (${missions.length})`}
            </span>
            <div className={styles.collapsedHeaderButtons}>
              <Tip label="Expand panel" side="right">
                <button
                  type="button"
                  className={styles.iconButton}
                  onClick={() => dispatch(togglePlannerCollapsed())}
                  aria-label="Expand mission planner"
                >
                  <SidePanelOpen size={16} className={styles.desktopOnlyIcon} aria-hidden="true" />
                  <ChevronUp size={16} className={styles.mobileOnlyIcon} aria-hidden="true" />
                </button>
              </Tip>
            </div>
          </>
        )}
      </div>

      <Separator.Root className={styles.separator} />

      {isCollapsed ? (
        <PlannerScrollArea>
          <div className={styles.railList}>
            {selectedMission ? (
              <>
                <Tip label="All missions" side="right">
                  <button
                    type="button"
                    className={styles.iconButton}
                    onClick={() => {
                      dispatch(setHoveredWaypoint(null));
                      dispatch(selectMission(null));
                    }}
                    aria-label="Back to missions"
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                  </button>
                </Tip>
                {selectedMission.waypoints.length > 0 && (
                  <ul
                    className={styles.railWaypointList}
                    aria-label={`${selectedMission.name} waypoints`}
                    onMouseLeave={() => dispatch(setHoveredWaypoint(null))}
                  >
                    {selectedMission.waypoints.map((wp, index) => {
                      const isSelected = wp.id === selectedWaypointId;
                      const isHovered = wp.id === hoveredWaypointId;
                      const coordsLabel = `${wp.coordinates.lat.toFixed(3)}, ${wp.coordinates.lng.toFixed(3)}`;
                      return (
                        <li key={wp.id} className={styles.railWaypointItem}>
                          <Tip label={`${wp.name} · ${coordsLabel}`} side="right">
                            <button
                              type="button"
                              className={styles.railWaypointButton}
                              data-selected={isSelected || undefined}
                              data-hovered={isHovered || undefined}
                              style={
                                {
                                  '--marker-color':
                                    selectedMission.color ?? DEFAULT_MISSION_COLOR,
                                } as CSSProperties
                              }
                              onMouseEnter={() => dispatch(setHoveredWaypoint(wp.id))}
                              onMouseLeave={() => {
                                if (hoveredWaypointId === wp.id) {
                                  dispatch(setHoveredWaypoint(null));
                                }
                              }}
                              onFocus={() => dispatch(setHoveredWaypoint(wp.id))}
                              onBlur={() => {
                                if (hoveredWaypointId === wp.id) {
                                  dispatch(setHoveredWaypoint(null));
                                }
                              }}
                              onClick={() =>
                                dispatch(selectWaypoint(isSelected ? null : wp.id))
                              }
                              aria-label={`${wp.name} (${coordsLabel})`}
                              aria-pressed={isSelected}
                            >
                              {index + 1}
                            </button>
                          </Tip>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            ) : (
              missions.map((mission, index) => (
                <Tip key={mission.id} label={mission.name} side="right">
                  <button
                    type="button"
                    className={styles.railMissionButton}
                    style={
                      {
                        '--marker-color': mission.color ?? DEFAULT_MISSION_COLOR,
                      } as CSSProperties
                    }
                    onClick={() => {
                      dispatch(selectMission(mission.id));
                      dispatch(togglePlannerCollapsed());
                    }}
                    aria-label={mission.name}
                  >
                    <span className={styles.railMissionDot} aria-hidden="true" />
                    <span>{index + 1}</span>
                  </button>
                </Tip>
              ))
            )}
            {renderCollapsedAddButton()}
          </div>
        </PlannerScrollArea>
      ) : (
        <div className={styles.bodyStage}>
          <div
            className={`${styles.bodyPane} ${isMissionView ? styles.slidePaneLeft : ''}`}
            aria-hidden={isMissionView}
            inert={isMissionView}
          >
            <PlannerScrollArea>
              {missionItems.length === 0 ? (
                <div className={styles.emptyState}>
                  <div className={styles.emptyHeading}>
                    <FlowData size={18} className={styles.emptyGlyph} aria-hidden="true" />
                    <h3 className={styles.emptyTitle}>No missions yet</h3>
                  </div>
                  <p className={styles.emptyDescription}>
                    Create a mission to begin planning waypoints on the map.
                  </p>
                  <button
                    type="button"
                    className={styles.primaryButton}
                    onClick={() => dispatch(createMission())}
                  >
                    <AddLarge size={14} aria-hidden="true" />
                    <span>Add mission</span>
                  </button>
                </div>
              ) : (
                <div className={styles.listSection}>
                  <PlannerList
                    items={missionItems}
                    onSelect={(id) => dispatch(selectMission(id))}
                    onRename={(missionId, name) => dispatch(renameMission({ missionId, name }))}
                    onColorChange={(missionId, color) =>
                      dispatch(setMissionColor({ missionId, color }))
                    }
                    onReorder={(fromIndex, toIndex) =>
                      dispatch(reorderMission({ fromIndex, toIndex }))
                    }
                    onRemove={handleRemoveMission}
                  />
                </div>
              )}
            </PlannerScrollArea>
            {missionItems.length > 0 && (
              <div className={styles.panelFooter}>
                <button
                  type="button"
                  className={styles.listAddButton}
                  onClick={() => dispatch(createMission())}
                >
                  <AddLarge size={14} aria-hidden="true" />
                  <span>Add mission</span>
                </button>
              </div>
            )}
          </div>

          <div
            className={`${styles.bodyPane} ${!isMissionView ? styles.slidePaneRight : ''}`}
            aria-hidden={!isMissionView}
            inert={!isMissionView}
          >
            <PlannerScrollArea>
              {activeDetailMission &&
                (waypointItems.length === 0 ? (
                  <div className={styles.emptyState}>
                    <div className={styles.emptyHeading}>
                      <CenterCircle size={18} className={styles.emptyGlyph} aria-hidden="true" />
                      <h3 className={styles.emptyTitle}>No waypoints yet</h3>
                    </div>
                    <p className={styles.emptyDescription}>
                      {isAddingWaypoint
                        ? 'Click anywhere on the map to drop a waypoint.'
                        : 'Click Add waypoint, then click on the map to drop points.'}
                    </p>
                    <button
                      type="button"
                      className={styles.primaryButton}
                      onClick={() => dispatch(toggleAddingWaypoint())}
                    >
                      <MapIdentify size={14} aria-hidden="true" />
                      <span>{isAddingWaypoint ? 'Done adding' : 'Add waypoint'}</span>
                    </button>
                  </div>
                ) : (
                  <div className={styles.listSection}>
                    <PlannerList
                      key={activeDetailMission.id}
                      items={waypointItems}
                      selectedId={selectedWaypointId}
                      hoveredId={hoveredWaypointId}
                      showConnectors
                      onSelect={(id) =>
                        dispatch(selectWaypoint(id === selectedWaypointId ? null : id))
                      }
                      onHoverChange={(id) => dispatch(setHoveredWaypoint(id))}
                      onRename={(waypointId, name) => {
                        if (selectedMission) {
                          dispatch(renameWaypoint({ missionId: selectedMission.id, waypointId, name }));
                        }
                      }}
                      onReorder={(fromIndex, toIndex) => {
                        if (selectedMission) {
                          dispatch(
                            reorderWaypoint({ missionId: selectedMission.id, fromIndex, toIndex }),
                          );
                        }
                      }}
                      onRemove={handleRemoveWaypoint}
                    />
                  </div>
                ))}
            </PlannerScrollArea>
            {activeDetailMission && waypointItems.length > 0 && (
              <div className={styles.panelFooter}>
                <button
                  type="button"
                  className={`${styles.listAddButton} ${
                    isAddingWaypoint ? styles.listAddButtonActive : ''
                  }`}
                  onClick={() => dispatch(toggleAddingWaypoint())}
                  aria-pressed={isAddingWaypoint}
                  title={isAddingWaypoint ? 'Done adding waypoints (Esc)' : 'Add waypoint'}
                >
                  <MapIdentify size={14} aria-hidden="true" />
                  <span>{isAddingWaypoint ? 'Done adding' : 'Add waypoint'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
