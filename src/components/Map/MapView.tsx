import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from 'react';
import mapboxgl from 'mapbox-gl';
import { ChevronDown, MapBoundary, WarningAlt } from '@carbon/icons-react';
import { Select } from 'radix-ui';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import {
  addWaypoint,
  moveWaypoint,
  selectMission,
  selectWaypoint,
} from '../../store/slices/missionsSlice';
import { setAddingWaypoint, setBasemap, setHoveredWaypoint } from '../../store/slices/uiSlice';
import { DEFAULT_MISSION_COLOR, type BasemapName, type Coordinates, type Waypoint } from '../../types/mission';
import {
  formatDistance,
  getWaypointsBounds,
  haversineDistanceKm,
  normalizeCoordinates,
} from '../../utils/geo';
import {
  ACTIVE_ROUTE_FLOW_LAYER_ID,
  ACTIVE_ROUTE_GLOW_LAYER_ID,
  addMissionLayers,
  BASEMAP_STYLES,
  buildOverviewGeoJson,
  buildPlacementPreviewGeoJson,
  buildRouteBeamGradients,
  buildStaticRouteGradients,
  buildWaypointsGeoJson,
  declutterSatelliteStyle,
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  EMPTY_FEATURE_COLLECTION,
  getFeatureStringProp,
  getFitPadding,
  OVERVIEW_POINTS_LAYER_ID,
  OVERVIEW_ROUTE_LAYER_ID,
  OVERVIEW_SOURCE_ID,
  PLACEMENT_PREVIEW_SOURCE_ID,
  WAYPOINTS_LAYER_ID,
  WAYPOINTS_SOURCE_ID,
} from './mapLayers';
import styles from './MapView.module.css';

const DRAG_THRESHOLD_PX = 4;
const DOUBLE_CLICK_GUARD_MS = 350;
const DOUBLE_CLICK_GUARD_PX = 6;
const OVERVIEW_HIT_TOLERANCE_PX = 5;
const EMPTY_WAYPOINTS: Waypoint[] = [];

interface PreviewCursor {
  point: { x: number; y: number };
  containerWidth: number;
  coordinates: Coordinates;
}

function getPrefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function MapView() {
  const dispatch = useAppDispatch();
  const missions = useAppSelector((state) => state.missions.items);
  const selectedMissionId = useAppSelector((state) => state.missions.selectedMissionId);
  const selectedMission =
    missions.find((mission) => mission.id === selectedMissionId) ?? null;
  const selectedWaypointId = useAppSelector((state) => state.missions.selectedWaypointId);
  const isAddingWaypoint = useAppSelector((state) => state.ui.isAddingWaypoint);
  const hoveredWaypointId = useAppSelector((state) => state.ui.hoveredWaypointId);
  const distanceUnit = useAppSelector((state) => state.ui.distanceUnit);
  const isPlannerCollapsed = useAppSelector((state) => state.ui.isPlannerCollapsed);
  const mobileSheetHeight = useAppSelector((state) => state.ui.mobileSheetHeight);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const scaleControlRef = useRef<mapboxgl.ScaleControl | null>(null);
  const cancelDragRef = useRef<(() => void) | null>(null);
  const lastFittedMissionIdRef = useRef<string | null>(null);
  const lastPlacementClickRef = useRef<{ time: number; x: number; y: number } | null>(null);

  const basemap = useAppSelector((state) => state.ui.basemap);
  const [basemapMenuSide, setBasemapMenuSide] = useState<'top' | 'bottom'>('bottom');
  const basemapRef = useRef(basemap);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [previewCursor, setPreviewCursor] = useState<PreviewCursor | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(getPrefersReducedMotion);

  const waypoints = selectedMission?.waypoints ?? EMPTY_WAYPOINTS;
  const routeColor = selectedMission?.color ?? DEFAULT_MISSION_COLOR;
  const lastWaypoint = waypoints.length > 0 ? waypoints[waypoints.length - 1] : null;
  const hasRoute = waypoints.length >= 2;

  const stateRef = useRef({
    selectedMissionId,
    selectedWaypointId,
    hoveredWaypointId,
    waypoints,
    routeColor,
    isAddingWaypoint,
    isPlannerCollapsed,
    mobileSheetHeight,
  });
  stateRef.current = {
    selectedMissionId,
    selectedWaypointId,
    hoveredWaypointId,
    waypoints,
    routeColor,
    isAddingWaypoint,
    isPlannerCollapsed,
    mobileSheetHeight,
  };

  const getInitialLayerData = useEffectEvent(() => ({
    overview:
      selectedMissionId === null ? buildOverviewGeoJson(missions) : EMPTY_FEATURE_COLLECTION,
    waypoints: buildWaypointsGeoJson(waypoints, routeColor, selectedWaypointId, hoveredWaypointId),
    preview:
      isAddingWaypoint && selectedMissionId && lastWaypoint && previewCursor
        ? buildPlacementPreviewGeoJson(
            lastWaypoint.coordinates,
            previewCursor.coordinates,
            routeColor,
          )
        : EMPTY_FEATURE_COLLECTION,
    routeColor,
  }));
  const getInitialScaleUnit = useEffectEvent(() =>
    distanceUnit === 'km' ? 'metric' : 'imperial',
  );

  const mapboxToken =
    (import.meta.env.VITE_MAPBOX_ACCESS_TOKEN ?? import.meta.env.VITE_MAPBOX_TOKEN)?.trim() ?? '';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setPrefersReducedMotion(mediaQuery.matches);
    handleChange();
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (!mapboxToken || !containerRef.current) return;

    setMapError(null);
    setIsMapLoaded(false);
    mapboxgl.accessToken = mapboxToken;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: BASEMAP_STYLES[basemapRef.current],
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      attributionControl: true,
      logoPosition: 'bottom-right',
    });

    const scaleControl = new mapboxgl.ScaleControl({ unit: getInitialScaleUnit() });
    scaleControlRef.current = scaleControl;

    map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    map.addControl(scaleControl, 'bottom-left');

    map.on('style.load', () => {
      if (mapRef.current !== map) return;
      if (basemapRef.current === 'Satellite') {
        declutterSatelliteStyle(map);
      }
      addMissionLayers(map, getInitialLayerData());
      setIsMapLoaded(true);
    });

    map.on('error', (event) => {
      setMapError(event.error?.message ?? 'Unable to load Mapbox tiles.');
    });

    mapRef.current = map;

    return () => {
      mapRef.current = null;
      scaleControlRef.current = null;
      setIsMapLoaded(false);
      map.remove();
    };
  }, [mapboxToken]);

  // Sync ScaleControl units with settings
  useEffect(() => {
    scaleControlRef.current?.setUnit(distanceUnit === 'km' ? 'metric' : 'imperial');
  }, [distanceUnit]);

  // Sync overview missions source (populated only when no mission is selected)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;
    const source = map.getSource<mapboxgl.GeoJSONSource>(OVERVIEW_SOURCE_ID);
    source?.setData(
      selectedMissionId === null ? buildOverviewGeoJson(missions) : EMPTY_FEATURE_COLLECTION,
    );
  }, [isMapLoaded, missions, selectedMissionId]);

  // Sync active mission waypoints, route color & hover/selection states
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || cancelDragRef.current) return;
    const source = map.getSource<mapboxgl.GeoJSONSource>(WAYPOINTS_SOURCE_ID);
    source?.setData(
      buildWaypointsGeoJson(waypoints, routeColor, selectedWaypointId, hoveredWaypointId),
    );
  }, [isMapLoaded, waypoints, routeColor, selectedWaypointId, hoveredWaypointId]);

  // Sync placement preview leader line
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;
    const source = map.getSource<mapboxgl.GeoJSONSource>(PLACEMENT_PREVIEW_SOURCE_ID);
    if (!isAddingWaypoint || !selectedMissionId || !lastWaypoint || !previewCursor) {
      source?.setData(EMPTY_FEATURE_COLLECTION);
      return;
    }
    source?.setData(
      buildPlacementPreviewGeoJson(
        lastWaypoint.coordinates,
        previewCursor.coordinates,
        routeColor,
      ),
    );
  }, [isMapLoaded, isAddingWaypoint, selectedMissionId, lastWaypoint, previewCursor, routeColor]);

  // Clear preview cursor & duplicate-click state when exiting placement mode or losing anchor
  useEffect(() => {
    if (!isAddingWaypoint || !selectedMissionId || !lastWaypoint) {
      setPreviewCursor(null);
    }
    if (!isAddingWaypoint || !selectedMissionId) {
      lastPlacementClickRef.current = null;
    }
  }, [isAddingWaypoint, selectedMissionId, lastWaypoint]);

  // Fit map bounds when selecting a mission (only on mission transition)
  useEffect(() => {
    if (selectedMissionId === null) {
      lastFittedMissionIdRef.current = null;
      return;
    }
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;
    if (lastFittedMissionIdRef.current === selectedMissionId) return;

    lastFittedMissionIdRef.current = selectedMissionId;
    const {
      waypoints: missionWaypoints,
      isPlannerCollapsed: collapsed,
      mobileSheetHeight: sheetHeight,
    } = stateRef.current;
    if (missionWaypoints.length === 0) return;

    const padding = getFitPadding(containerRef.current, collapsed, sheetHeight);
    const reducedMotion = getPrefersReducedMotion();

    const bounds = getWaypointsBounds(missionWaypoints);
    if (!bounds) return;
    const [[minLng, minLat], [maxLng, maxLat]] = bounds;
    if (missionWaypoints.length === 1 || (minLng === maxLng && minLat === maxLat)) {
      map.easeTo({
        center: [minLng, minLat],
        zoom: Math.max(map.getZoom(), 11),
        padding,
        duration: reducedMotion ? 0 : 550,
      });
    } else {
      map.fitBounds(bounds, {
        padding,
        maxZoom: 14,
        duration: reducedMotion ? 0 : 600,
      });
    }
  }, [isMapLoaded, selectedMissionId]);

  // Animate directional glowing beam along active route via GPU line-gradient (no tile re-bucketing)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || !hasRoute) return;
    if (!map.getLayer(ACTIVE_ROUTE_FLOW_LAYER_ID) || !map.getLayer(ACTIVE_ROUTE_GLOW_LAYER_ID)) {
      return;
    }

    if (prefersReducedMotion) {
      const staticGradients = buildStaticRouteGradients(routeColor);
      map.setPaintProperty(ACTIVE_ROUTE_GLOW_LAYER_ID, 'line-gradient', staticGradients.glow);
      map.setPaintProperty(ACTIVE_ROUTE_FLOW_LAYER_ID, 'line-gradient', staticGradients.core);
      return;
    }

    const CYCLE_DURATION_MS = 2600;
    let frameId = 0;

    const animate = (timestamp: number) => {
      if (
        mapRef.current !== map ||
        !map.getLayer(ACTIVE_ROUTE_FLOW_LAYER_ID) ||
        !map.getLayer(ACTIVE_ROUTE_GLOW_LAYER_ID)
      ) {
        return;
      }
      const phase = (timestamp % CYCLE_DURATION_MS) / CYCLE_DURATION_MS;
      const { glow, core } = buildRouteBeamGradients(phase, routeColor);
      map.setPaintProperty(ACTIVE_ROUTE_GLOW_LAYER_ID, 'line-gradient', glow);
      map.setPaintProperty(ACTIVE_ROUTE_FLOW_LAYER_ID, 'line-gradient', core);
      frameId = window.requestAnimationFrame(animate);
    };

    frameId = window.requestAnimationFrame(animate);
    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [isMapLoaded, hasRoute, prefersReducedMotion, routeColor]);

  // Placement mode cursor & double-click zoom toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;
    if (isAddingWaypoint && selectedMissionId) {
      cancelDragRef.current?.();
      map.doubleClickZoom.disable();
      map.getCanvas().style.cursor = 'crosshair';
      return () => {
        if (mapRef.current === map) {
          map.doubleClickZoom.enable();
        }
      };
    }
    map.doubleClickZoom.enable();
    if (!cancelDragRef.current) {
      map.getCanvas().style.cursor = '';
    }
  }, [isMapLoaded, isAddingWaypoint, selectedMissionId]);

  // Map pointer interactions (overview selection, waypoint drag/hover, placement click/dblclick/preview)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    const canvas = map.getCanvas();
    const setSourceData = (
      nextSelectedId: string | null,
      dragOverride?: { id: string; coordinates: Coordinates },
    ) => {
      const source = map.getSource<mapboxgl.GeoJSONSource>(WAYPOINTS_SOURCE_ID);
      source?.setData(
        buildWaypointsGeoJson(
          stateRef.current.waypoints,
          stateRef.current.routeColor,
          nextSelectedId,
          stateRef.current.hoveredWaypointId,
          dragOverride,
        ),
      );
    };

    const getExistingOverviewLayers = () =>
      [OVERVIEW_POINTS_LAYER_ID, OVERVIEW_ROUTE_LAYER_ID].filter((id) =>
        Boolean(map.getLayer(id)),
      );

    const startDrag = (
      waypointId: string,
      startPoint: mapboxgl.Point,
      isTouch: boolean,
    ) => {
      const missionId = stateRef.current.selectedMissionId;
      if (!missionId) return;

      cancelDragRef.current?.();
      dispatch(selectWaypoint(waypointId));
      setSourceData(waypointId);

      let moved = false;
      let latestCoords: Coordinates | null = null;
      if (!isTouch) canvas.style.cursor = 'grabbing';

      const onMove = (event: mapboxgl.MapMouseEvent | mapboxgl.MapTouchEvent) => {
        if ('touches' in event.originalEvent && event.originalEvent.touches.length !== 1) {
          finish(false);
          return;
        }
        if (!moved) {
          const dx = event.point.x - startPoint.x;
          const dy = event.point.y - startPoint.y;
          if (dx * dx + dy * dy < DRAG_THRESHOLD_PX * DRAG_THRESHOLD_PX) return;
          moved = true;
        }
        latestCoords = normalizeCoordinates({
          lng: event.lngLat.lng,
          lat: event.lngLat.lat,
        });
        setSourceData(waypointId, { id: waypointId, coordinates: latestCoords });
      };

      const finish = (commit: boolean) => {
        if (isTouch) {
          map.off('touchmove', onMove);
          map.off('touchend', onUp);
          map.off('touchcancel', onCancel);
        } else {
          map.off('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
        }
        cancelDragRef.current = null;
        canvas.style.cursor = stateRef.current.isAddingWaypoint ? 'crosshair' : '';

        if (commit && moved && latestCoords) {
          dispatch(moveWaypoint({ missionId, waypointId, coordinates: latestCoords }));
        } else if (moved) {
          setSourceData(stateRef.current.selectedWaypointId);
        }
      };

      const onUp = () => finish(true);
      const onCancel = () => finish(false);
      cancelDragRef.current = onCancel;

      if (isTouch) {
        map.on('touchmove', onMove);
        map.once('touchend', onUp);
        map.once('touchcancel', onCancel);
      } else {
        map.on('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      }
    };

    const handleWaypointHover = (event: mapboxgl.MapMouseEvent) => {
      const id = getFeatureStringProp(event.features?.[0], 'id');
      if (id && id !== stateRef.current.hoveredWaypointId) {
        dispatch(setHoveredWaypoint(id));
      }
      if (!stateRef.current.isAddingWaypoint && !cancelDragRef.current) {
        canvas.style.cursor = 'grab';
      }
    };

    const handleWaypointLeave = () => {
      if (stateRef.current.hoveredWaypointId !== null) {
        dispatch(setHoveredWaypoint(null));
      }
      if (!stateRef.current.isAddingWaypoint && !cancelDragRef.current) {
        canvas.style.cursor = '';
      }
    };

    const handleOverviewEnter = () => {
      if (
        stateRef.current.selectedMissionId === null &&
        !stateRef.current.isAddingWaypoint &&
        !cancelDragRef.current
      ) {
        canvas.style.cursor = 'pointer';
      }
    };

    const handleOverviewLeave = (event: mapboxgl.MapMouseEvent) => {
      if (
        stateRef.current.selectedMissionId !== null ||
        stateRef.current.isAddingWaypoint ||
        cancelDragRef.current
      ) {
        return;
      }
      const layers = getExistingOverviewLayers();
      const stillOverOverview =
        layers.length > 0 &&
        map.queryRenderedFeatures(event.point, { layers }).length > 0;
      if (!stillOverOverview) {
        canvas.style.cursor = '';
      }
    };

    const handleMouseDown = (event: mapboxgl.MapMouseEvent) => {
      if (stateRef.current.isAddingWaypoint || event.originalEvent.button !== 0) return;
      const id = getFeatureStringProp(event.features?.[0], 'id');
      if (!id) return;
      event.preventDefault();
      startDrag(id, event.point, false);
    };

    const handleTouchStart = (event: mapboxgl.MapTouchEvent) => {
      if (stateRef.current.isAddingWaypoint || event.originalEvent.touches.length !== 1) return;
      const id = getFeatureStringProp(event.features?.[0], 'id');
      if (!id) return;
      event.preventDefault();
      startDrag(id, event.point, true);
    };

    const handleMapMouseMove = (event: mapboxgl.MapMouseEvent) => {
      const { isAddingWaypoint: adding, selectedMissionId: missionId, waypoints: currentWaypoints } =
        stateRef.current;
      if (!adding || !missionId || currentWaypoints.length === 0) return;
      setPreviewCursor({
        point: { x: event.point.x, y: event.point.y },
        containerWidth: canvas.clientWidth,
        coordinates: normalizeCoordinates({
          lng: event.lngLat.lng,
          lat: event.lngLat.lat,
        }),
      });
    };

    const handleMapMouseOut = () => {
      setPreviewCursor(null);
    };

    const handleClick = (event: mapboxgl.MapMouseEvent) => {
      const {
        selectedMissionId: missionId,
        isAddingWaypoint: adding,
        selectedWaypointId: currentId,
      } = stateRef.current;

      if (!missionId) {
        const overviewLayers = getExistingOverviewLayers();
        if (overviewLayers.length === 0) return;
        const hitBox: [mapboxgl.PointLike, mapboxgl.PointLike] = [
          [event.point.x - OVERVIEW_HIT_TOLERANCE_PX, event.point.y - OVERVIEW_HIT_TOLERANCE_PX],
          [event.point.x + OVERVIEW_HIT_TOLERANCE_PX, event.point.y + OVERVIEW_HIT_TOLERANCE_PX],
        ];
        const overviewHit = map.queryRenderedFeatures(hitBox, { layers: overviewLayers })[0];
        const hitMissionId = getFeatureStringProp(overviewHit, 'missionId');
        if (hitMissionId) {
          canvas.style.cursor = '';
          dispatch(selectMission(hitMissionId));
        }
        return;
      }

      if (adding) {
        const now = performance.now();
        const last = lastPlacementClickRef.current;
        const isDuplicateClick =
          event.originalEvent.detail >= 2 ||
          (last !== null &&
            now - last.time <= DOUBLE_CLICK_GUARD_MS &&
            Math.hypot(event.point.x - last.x, event.point.y - last.y) <=
              DOUBLE_CLICK_GUARD_PX);
        if (isDuplicateClick) {
          return;
        }
        lastPlacementClickRef.current = { time: now, x: event.point.x, y: event.point.y };
        dispatch(
          addWaypoint({
            missionId,
            coordinates: normalizeCoordinates({
              lng: event.lngLat.lng,
              lat: event.lngLat.lat,
            }),
          }),
        );
        return;
      }

      if (!map.getLayer(WAYPOINTS_LAYER_ID)) return;
      const hitId = getFeatureStringProp(
        map.queryRenderedFeatures(event.point, { layers: [WAYPOINTS_LAYER_ID] })[0],
        'id',
      );
      if (hitId) {
        if (hitId !== currentId) dispatch(selectWaypoint(hitId));
      } else if (currentId !== null) {
        dispatch(selectWaypoint(null));
      }
    };

    const handleDblClick = (event: mapboxgl.MapMouseEvent) => {
      if (!stateRef.current.isAddingWaypoint || !stateRef.current.selectedMissionId) return;
      event.preventDefault();
      lastPlacementClickRef.current = null;
      dispatch(setAddingWaypoint(false));
    };

    map.on('mouseenter', WAYPOINTS_LAYER_ID, handleWaypointHover);
    map.on('mousemove', WAYPOINTS_LAYER_ID, handleWaypointHover);
    map.on('mouseleave', WAYPOINTS_LAYER_ID, handleWaypointLeave);
    map.on('mouseenter', OVERVIEW_ROUTE_LAYER_ID, handleOverviewEnter);
    map.on('mouseenter', OVERVIEW_POINTS_LAYER_ID, handleOverviewEnter);
    map.on('mouseleave', OVERVIEW_ROUTE_LAYER_ID, handleOverviewLeave);
    map.on('mouseleave', OVERVIEW_POINTS_LAYER_ID, handleOverviewLeave);
    map.on('mousedown', WAYPOINTS_LAYER_ID, handleMouseDown);
    map.on('touchstart', WAYPOINTS_LAYER_ID, handleTouchStart);
    map.on('mousemove', handleMapMouseMove);
    map.on('mouseout', handleMapMouseOut);
    map.on('click', handleClick);
    map.on('dblclick', handleDblClick);

    return () => {
      cancelDragRef.current?.();
      map.off('mouseenter', WAYPOINTS_LAYER_ID, handleWaypointHover);
      map.off('mousemove', WAYPOINTS_LAYER_ID, handleWaypointHover);
      map.off('mouseleave', WAYPOINTS_LAYER_ID, handleWaypointLeave);
      map.off('mouseenter', OVERVIEW_ROUTE_LAYER_ID, handleOverviewEnter);
      map.off('mouseenter', OVERVIEW_POINTS_LAYER_ID, handleOverviewEnter);
      map.off('mouseleave', OVERVIEW_ROUTE_LAYER_ID, handleOverviewLeave);
      map.off('mouseleave', OVERVIEW_POINTS_LAYER_ID, handleOverviewLeave);
      map.off('mousedown', WAYPOINTS_LAYER_ID, handleMouseDown);
      map.off('touchstart', WAYPOINTS_LAYER_ID, handleTouchStart);
      map.off('mousemove', handleMapMouseMove);
      map.off('mouseout', handleMapMouseOut);
      map.off('click', handleClick);
      map.off('dblclick', handleDblClick);
    };
  }, [dispatch, isMapLoaded]);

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
      } else if (stateRef.current.isAddingWaypoint) {
        dispatch(setAddingWaypoint(false));
      } else if (stateRef.current.selectedWaypointId !== null) {
        dispatch(selectWaypoint(null));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dispatch]);

  if (!mapboxToken) {
    return (
      <section className={styles.mapWrapper} aria-label="Map">
        <div className={styles.fallback}>
          <div className={styles.fallbackSafeArea}>
            <div className={styles.fallbackCard}>
              <div className={styles.fallbackHeader}>
                <MapBoundary size={16} aria-hidden="true" />
                <h2 className={styles.fallbackTitle}>Mapbox token required</h2>
              </div>
              <p className={styles.fallbackText}>
                Add your Mapbox public token to a <code>.env.local</code> file in the
                project root, then restart the Vite dev server to load the map.
              </p>
              <code className={styles.fallbackCode}>
                VITE_MAPBOX_ACCESS_TOKEN=pk.your_token_here
              </code>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const handleBasemapChange = (value: string) => {
    if (!(value in BASEMAP_STYLES)) return;
    const next = value as BasemapName;
    cancelDragRef.current?.();
    basemapRef.current = next;
    dispatch(setBasemap(next));
    setMapError(null);
    setIsMapLoaded(false);
    // Full reload fires style.load so all mission & preview layers are cleanly recreated.
    mapRef.current?.setStyle(BASEMAP_STYLES[next], {
      diff: false,
      localFontFamily: null,
      localIdeographFontFamily: 'sans-serif',
    });
  };

  let previewDistanceLabel: string | null = null;
  let previewPillStyle: CSSProperties | undefined;
  if (isAddingWaypoint && selectedMission && lastWaypoint && previewCursor) {
    const segmentKm = haversineDistanceKm(lastWaypoint.coordinates, previewCursor.coordinates);
    previewDistanceLabel = formatDistance(segmentKm, distanceUnit);
    const flipLeft =
      previewCursor.containerWidth > 0 && previewCursor.point.x + 108 > previewCursor.containerWidth;
    const flipBelow = previewCursor.point.y < 40;
    const left = flipLeft ? previewCursor.point.x - 14 : previewCursor.point.x + 14;
    const top = flipBelow ? previewCursor.point.y + 18 : previewCursor.point.y - 28;
    previewPillStyle = {
      transform: `translate3d(${left}px, ${top}px, 0)${flipLeft ? ' translateX(-100%)' : ''}`,
    };
  }

  return (
    <section className={styles.mapWrapper} aria-label="Map">
      <div ref={containerRef} className={styles.mapCanvas} />
      <Select.Root
        value={basemap}
        onValueChange={handleBasemapChange}
        onOpenChange={(open) => {
          if (open) setBasemapMenuSide(window.matchMedia('(max-width: 767px)').matches ? 'top' : 'bottom');
        }}
      >
        <Select.Trigger className={styles.basemapTrigger} aria-label="Basemap">
          <Select.Value />
          <Select.Icon className={styles.basemapChevron}>
            <ChevronDown size={14} aria-hidden="true" />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content className={styles.basemapMenu} position="popper" side={basemapMenuSide} align="end" sideOffset={4}>
            <Select.Viewport className={styles.basemapViewport}>
              {Object.keys(BASEMAP_STYLES).map((name) => (
                <Select.Item key={name} value={name} className={styles.basemapItem}>
                  <Select.ItemText>{name}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
      {previewDistanceLabel && previewPillStyle && (
        <div className={styles.distancePill} style={previewPillStyle} aria-hidden="true">
          {previewDistanceLabel}
        </div>
      )}
      {isAddingWaypoint && selectedMission && (
        <div className={styles.placementHint} role="status">
          Click to place · Double-click to finish · Esc to cancel
        </div>
      )}
      {mapError && (
        <div className={styles.errorBanner} role="alert">
          <WarningAlt size={16} aria-hidden="true" />
          <span>Mapbox error: {mapError}</span>
        </div>
      )}
    </section>
  );
}
