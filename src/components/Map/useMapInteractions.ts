import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Map as MapboxMap, MapMouseEvent, MapTouchEvent, Point } from 'mapbox-gl';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { addWaypoint, moveWaypoint, selectMission, selectWaypoint } from '../../store/missionsSlice';
import { setAddingWaypoint, setHoveredWaypoint } from '../../store/uiSlice';
import { DEFAULT_MISSION_COLOR, type Coordinates, type Mission, type Waypoint } from '../../types/mission';
import { normalizeCoordinates } from '../../utils/geo';
import { buildPlacementPreviewGeoJson, buildWaypointsGeoJson, getFeatureStringProp } from './geojson';
import {
  OVERVIEW_LAYERS,
  OVERVIEW_POINTS,
  PLACEMENT_PREVIEW_SOURCE_ID,
  WAYPOINTS_LAYER_ID,
  WAYPOINTS_SOURCE_ID,
} from './mapLayers';
import { useGeoJsonSource } from './useGeoJsonSource';

const DRAG_THRESHOLD_PX = 4;
const DOUBLE_CLICK_GUARD_MS = 350;
const DOUBLE_CLICK_GUARD_PX = 6;
const OVERVIEW_HIT_TOLERANCE_PX = 5;
const EMPTY_WAYPOINTS: Waypoint[] = [];

interface PreviewCursor {
  point: Point;
  containerWidth: number;
  coordinates: Coordinates;
}

export interface PlacementPreview extends PreviewCursor {
  from: Coordinates;
}

type ReadyMap = MapboxMap | null;

function useOverviewSelection(map: ReadyMap, missionId?: string) {
  const dispatch = useAppDispatch();
  // Overview routes and points act as one interactive target.
  useEffect(() => {
    if (!map || missionId) return;
    const canvas = map.getCanvas();
    const enter = () => { canvas.style.cursor = 'pointer'; };
    const leave = () => { canvas.style.cursor = ''; };
    const select = ({ point: { x, y } }: MapMouseEvent) => {
      const pad = OVERVIEW_HIT_TOLERANCE_PX;
      const [hit] = map.queryRenderedFeatures(
        [[x - pad, y - pad], [x + pad, y + pad]],
        { layers: OVERVIEW_LAYERS },
      );
      const id = getFeatureStringProp(hit, 'missionId');
      if (id) dispatch(selectMission(id));
    };

    map.on('mouseenter', OVERVIEW_LAYERS, enter);
    map.on('mouseleave', OVERVIEW_LAYERS, leave);
    map.on('click', select);
    return () => {
      leave();
      map.off('mouseenter', OVERVIEW_LAYERS, enter);
      map.off('mouseleave', OVERVIEW_LAYERS, leave);
      map.off('click', select);
    };
  }, [map, missionId, dispatch]);
}

function usePlacement(map: ReadyMap, mission: Mission | undefined, isAddingWaypoint: boolean) {
  const dispatch = useAppDispatch();
  const [previewCursor, setPreviewCursor] = useState<PreviewCursor | null>(null);
  const missionId = mission?.id;
  const lastWaypoint = mission?.waypoints.at(-1);
  const routeColor = mission?.color ?? DEFAULT_MISSION_COLOR;
  const setPreview = useGeoJsonSource(map, PLACEMENT_PREVIEW_SOURCE_ID);

  useEffect(() => {
    const cursor = isAddingWaypoint ? previewCursor?.coordinates : undefined;
    setPreview(buildPlacementPreviewGeoJson(lastWaypoint?.coordinates, cursor, routeColor));
    if (!isAddingWaypoint || !lastWaypoint) setPreviewCursor(null);
  }, [setPreview, isAddingWaypoint, lastWaypoint, previewCursor, routeColor]);

  const preview = useEffectEvent((event: MapMouseEvent) => {
    if (!lastWaypoint) return;
    setPreviewCursor({
      point: event.point,
      containerWidth: event.target.getCanvas().clientWidth,
      coordinates: normalizeCoordinates(event.lngLat),
    });
  });

  useEffect(() => {
    if (!map || !missionId || !isAddingWaypoint) return;
    const canvas = map.getCanvas();
    canvas.style.cursor = 'crosshair';
    map.doubleClickZoom.disable();
    let last: { time: number; point: Point } | undefined;

    const clearPreview = () => setPreviewCursor(null);
    const place = (event: MapMouseEvent) => {
      const time = performance.now();
      if (event.originalEvent.detail >= 2) return;
      if (
        last && time - last.time <= DOUBLE_CLICK_GUARD_MS &&
        event.point.dist(last.point) <= DOUBLE_CLICK_GUARD_PX
      ) return;
      last = { time, point: event.point };
      dispatch(addWaypoint({ missionId, coordinates: normalizeCoordinates(event.lngLat) }));
    };
    const finish = (event: MapMouseEvent) => {
      event.preventDefault();
      dispatch(setAddingWaypoint(false));
    };

    map.on('mousemove', preview);
    map.on('mouseout', clearPreview);
    map.on('click', place);
    map.on('dblclick', finish);
    return () => {
      canvas.style.cursor = '';
      map.doubleClickZoom.enable();
      map.off('mousemove', preview);
      map.off('mouseout', clearPreview);
      map.off('click', place);
      map.off('dblclick', finish);
    };
  }, [map, missionId, isAddingWaypoint, dispatch]);

  return isAddingWaypoint && lastWaypoint && previewCursor
    ? { ...previewCursor, from: lastWaypoint.coordinates }
    : null;
}

function useWaypointEditing(map: ReadyMap, mission: Mission | undefined, isAddingWaypoint: boolean) {
  const dispatch = useAppDispatch();
  const selectedWaypointId = useAppSelector((state) => state.missions.selectedWaypointId);
  const hoveredWaypointId = useAppSelector((state) => state.ui.hoveredWaypointId);
  const cancelDragRef = useRef<(() => void) | null>(null);
  const missionId = mission?.id;
  const waypoints = mission?.waypoints ?? EMPTY_WAYPOINTS;
  const routeColor = mission?.color ?? DEFAULT_MISSION_COLOR;
  const setWaypoints = useGeoJsonSource(map, WAYPOINTS_SOURCE_ID);

  // Drag previews update the source directly. Only the final position goes into Redux.
  const drawWaypoints = useEffectEvent((selectedId = selectedWaypointId, coordinates?: Coordinates) => {
    const drag = selectedId && coordinates ? { id: selectedId, coordinates } : undefined;
    setWaypoints(buildWaypointsGeoJson(waypoints, routeColor, selectedId, hoveredWaypointId, drag));
  });

  useEffect(() => {
    if (!cancelDragRef.current) drawWaypoints();
  }, [map, waypoints, routeColor, selectedWaypointId, hoveredWaypointId]);

  const hover = useEffectEvent((id: string | null) => {
    if (id !== hoveredWaypointId) dispatch(setHoveredWaypoint(id));
    if (map && missionId && !isAddingWaypoint && !cancelDragRef.current) {
      map.getCanvas().style.cursor = id ? 'grab' : '';
    }
  });

  useEffect(() => {
    if (!map) return;
    const layer = missionId ? WAYPOINTS_LAYER_ID : OVERVIEW_POINTS;
    // A dragged point may move out from under the cursor without a layer leave event.
    const move = (event: MapMouseEvent) => {
      if (cancelDragRef.current) return;
      const [hit] = map.queryRenderedFeatures(event.point, { layers: [layer] });
      hover(getFeatureStringProp(hit, 'id'));
    };
    const leave = () => hover(null);
    map.on('mousemove', move);
    map.on('mouseout', leave);
    return () => {
      map.off('mousemove', move);
      map.off('mouseout', leave);
    };
  }, [map, missionId]);

  useEffect(() => {
    if (!map || !missionId || isAddingWaypoint) return;
    const canvas = map.getCanvas();
    const select = (event: MapMouseEvent) => {
      const [hit] = map.queryRenderedFeatures(event.point, { layers: [WAYPOINTS_LAYER_ID] });
      dispatch(selectWaypoint(getFeatureStringProp(hit, 'id')));
    };

    const startDrag = (event: MapMouseEvent | MapTouchEvent) => {
      const { originalEvent, point: startPoint } = event;
      const isTouch = 'touches' in originalEvent;
      if (isTouch ? originalEvent.touches.length !== 1 : originalEvent.button !== 0) return;
      const waypointId = getFeatureStringProp(event.features?.[0], 'id');
      if (!waypointId) return;
      event.preventDefault();
      cancelDragRef.current?.();
      dispatch(selectWaypoint(waypointId));
      drawWaypoints(waypointId);

      let coordinates: Coordinates | undefined;
      if (!isTouch) canvas.style.cursor = 'grabbing';

      const onMove = (event: MapMouseEvent | MapTouchEvent) => {
        if ('touches' in event.originalEvent && event.originalEvent.touches.length !== 1) {
          onCancel();
          return;
        }
        if (!coordinates) {
          if (event.point.dist(startPoint) < DRAG_THRESHOLD_PX) return;
          dispatch(setHoveredWaypoint(null));
        }
        coordinates = normalizeCoordinates(event.lngLat);
        drawWaypoints(waypointId, coordinates);
      };

      const finish = (commit: boolean) => {
        map.off('touchmove', onMove);
        map.off('touchend', onUp);
        map.off('touchcancel', onCancel);
        map.off('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        cancelDragRef.current = null;
        canvas.style.cursor = '';
        if (commit && coordinates) {
          dispatch(moveWaypoint({ missionId, waypointId, coordinates }));
          if (!isTouch && canvas.matches(':hover')) hover(waypointId);
        } else if (coordinates) {
          drawWaypoints();
        }
      };

      const onUp = () => finish(true);
      const onCancel = () => finish(false);
      cancelDragRef.current = onCancel;
      if (isTouch) {
        map.on('touchmove', onMove);
        map.on('touchend', onUp);
        map.on('touchcancel', onCancel);
      } else {
        map.on('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      }
    };

    map.on('mousedown', WAYPOINTS_LAYER_ID, startDrag);
    map.on('touchstart', WAYPOINTS_LAYER_ID, startDrag);
    map.on('click', select);
    return () => {
      cancelDragRef.current?.();
      canvas.style.cursor = '';
      map.off('mousedown', WAYPOINTS_LAYER_ID, startDrag);
      map.off('touchstart', WAYPOINTS_LAYER_ID, startDrag);
      map.off('click', select);
    };
  }, [map, missionId, isAddingWaypoint, dispatch]);

  return { cancelDragRef, selectedWaypointId };
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function useMapInteractions(map: ReadyMap, mission?: Mission) {
  const dispatch = useAppDispatch();
  const isAddingWaypoint = useAppSelector((state) => state.ui.isAddingWaypoint);
  useOverviewSelection(map, mission?.id);
  const preview = usePlacement(map, mission, isAddingWaypoint);
  const { cancelDragRef, selectedWaypointId } = useWaypointEditing(map, mission, isAddingWaypoint);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      // Don't hijack Escape while editing an input or dismissing an open Radix popover/menu.
      if (
        isEditableElement(event.target) ||
        document.querySelector('[data-radix-popper-content-wrapper]')
      ) {
        return;
      }
      if (cancelDragRef.current) {
        cancelDragRef.current();
      } else if (isAddingWaypoint) {
        dispatch(setAddingWaypoint(false));
      } else if (selectedWaypointId !== null) {
        dispatch(selectWaypoint(null));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dispatch, isAddingWaypoint, cancelDragRef, selectedWaypointId]);

  return { preview, isAddingWaypoint, cancelDrag: () => cancelDragRef.current?.() };
}
