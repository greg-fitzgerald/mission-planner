import { useEffect, useEffectEvent, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import { AlertTriangle, ChevronDown, Map as MapIcon } from 'lucide-react';
import { Select } from 'radix-ui';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { addWaypoint, moveWaypoint, selectWaypoint } from '../../store/slices/missionsSlice';
import { setAddingWaypoint } from '../../store/slices/uiSlice';
import type { Coordinates, Waypoint } from '../../types/mission';
import styles from './MapView.module.css';

const DEFAULT_CENTER: [number, number] = [-123.0, 44.0];
const DEFAULT_ZOOM = 9;
const BASEMAP_STYLES = {
  Dark: 'mapbox://styles/mapbox/dark-v11',
  Light: 'mapbox://styles/mapbox/light-v11',
  Satellite: 'mapbox://styles/mapbox/satellite-streets-v12',
} as const;
type BasemapName = keyof typeof BASEMAP_STYLES;
const WAYPOINTS_SOURCE_ID = 'active-mission-waypoints';
const WAYPOINTS_LAYER_ID = 'active-mission-points';
const DRAG_THRESHOLD_PX = 4;
const EMPTY_WAYPOINTS: Waypoint[] = [];

function getWaypointId(feature?: mapboxgl.GeoJSONFeature): string | null {
  const id = (feature as { properties?: { id?: unknown } } | undefined)?.properties?.id;
  return typeof id === 'string' ? id : null;
}

function buildWaypointsGeoJson(
  waypoints: Waypoint[],
  selectedWaypointId: string | null = null,
  dragOverride?: { id: string; coordinates: Coordinates },
) {
  const coords = waypoints.map((wp): [number, number] => {
    const pos = dragOverride?.id === wp.id ? dragOverride.coordinates : wp.coordinates;
    return [pos.lng, pos.lat];
  });
  const features = [
    ...(coords.length >= 2
      ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: coords } }]
      : []),
    ...waypoints.map((wp, i) => ({
      type: 'Feature' as const,
      properties: { id: wp.id, name: wp.name, selected: wp.id === selectedWaypointId },
      geometry: { type: 'Point' as const, coordinates: coords[i] },
    })),
  ];
  return { type: 'FeatureCollection' as const, features };
}

export function MapView() {
  const dispatch = useAppDispatch();
  const selectedMission = useAppSelector(
    (state) => state.missions.items.find((m) => m.id === state.missions.selectedMissionId) ?? null,
  );
  const selectedWaypointId = useAppSelector((state) => state.missions.selectedWaypointId);
  const isAddingWaypoint = useAppSelector((state) => state.ui.isAddingWaypoint);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [basemap, setBasemap] = useState<BasemapName>('Dark');
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const selectedMissionId = selectedMission?.id ?? null;
  const waypoints = selectedMission?.waypoints ?? EMPTY_WAYPOINTS;
  const stateRef = useRef({ selectedMissionId, selectedWaypointId, waypoints, isAddingWaypoint });
  stateRef.current = { selectedMissionId, selectedWaypointId, waypoints, isAddingWaypoint };
  const cancelDragRef = useRef<(() => void) | null>(null);
  const getWaypointData = useEffectEvent(() => buildWaypointsGeoJson(waypoints, selectedWaypointId));

  const mapboxToken =
    (import.meta.env.VITE_MAPBOX_ACCESS_TOKEN ?? import.meta.env.VITE_MAPBOX_TOKEN)?.trim() ?? '';

  useEffect(() => {
    if (!mapboxToken || !containerRef.current) return;

    setMapError(null);
    setIsMapLoaded(false);
    mapboxgl.accessToken = mapboxToken;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: BASEMAP_STYLES.Dark,
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      attributionControl: true,
      logoPosition: 'bottom-right',
    });

    map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    map.addControl(new mapboxgl.ScaleControl({ unit: 'imperial' }), 'bottom-left');

    map.on('style.load', () => {
      if (mapRef.current !== map) return;

      map.addSource(WAYPOINTS_SOURCE_ID, { type: 'geojson', data: getWaypointData() });
      map.addLayer({
        id: 'active-mission-route',
        type: 'line',
        source: WAYPOINTS_SOURCE_ID,
        filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#52cbff',
          'line-width': 2.5,
          'line-opacity': 0.85,
          'line-border-color': '#19191b',
          'line-border-width': 1,
        },
      });
      map.addLayer({
        id: WAYPOINTS_LAYER_ID,
        type: 'circle',
        source: WAYPOINTS_SOURCE_ID,
        filter: ['==', ['geometry-type'], 'Point'],
        layout: {
          'circle-sort-key': ['case', ['boolean', ['get', 'selected'], false], 1, 0],
        },
        paint: {
          'circle-radius': ['case', ['boolean', ['get', 'selected'], false], 8, 6],
          'circle-color': ['case', ['boolean', ['get', 'selected'], false], '#52cbff', '#19191b'],
          'circle-stroke-width': 2.5,
          'circle-stroke-color': ['case', ['boolean', ['get', 'selected'], false], '#eeeef0', '#52cbff'],
        },
      });
      setIsMapLoaded(true);
    });

    map.on('error', (event) => {
      setMapError(event.error?.message ?? 'Unable to load Mapbox tiles.');
    });

    mapRef.current = map;

    return () => {
      mapRef.current = null;
      setIsMapLoaded(false);
      map.remove();
    };
  }, [mapboxToken]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded || cancelDragRef.current) return;
    const source = map.getSource<mapboxgl.GeoJSONSource>(WAYPOINTS_SOURCE_ID);
    source?.setData(buildWaypointsGeoJson(waypoints, selectedWaypointId));
  }, [isMapLoaded, waypoints, selectedWaypointId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;
    if (isAddingWaypoint && selectedMissionId) {
      cancelDragRef.current?.();
      map.getCanvas().style.cursor = 'crosshair';
    } else if (!cancelDragRef.current) {
      map.getCanvas().style.cursor = '';
    }
  }, [isMapLoaded, isAddingWaypoint, selectedMissionId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    const canvas = map.getCanvas();
    const setSourceData = (
      nextSelectedId: string | null,
      dragOverride?: { id: string; coordinates: Coordinates },
    ) => {
      const source = map.getSource<mapboxgl.GeoJSONSource>(WAYPOINTS_SOURCE_ID);
      source?.setData(buildWaypointsGeoJson(stateRef.current.waypoints, nextSelectedId, dragOverride));
    };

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
        const wrapped = event.lngLat.wrap();
        latestCoords = { lng: wrapped.lng, lat: Math.max(-85, Math.min(85, wrapped.lat)) };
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

    const handleMouseEnter = () => {
      if (!stateRef.current.isAddingWaypoint && !cancelDragRef.current) {
        canvas.style.cursor = 'grab';
      }
    };
    const handleMouseLeave = () => {
      if (!stateRef.current.isAddingWaypoint && !cancelDragRef.current) {
        canvas.style.cursor = '';
      }
    };
    const handleMouseDown = (event: mapboxgl.MapMouseEvent) => {
      if (stateRef.current.isAddingWaypoint || event.originalEvent.button !== 0) return;
      const id = getWaypointId(event.features?.[0]);
      if (!id) return;
      event.preventDefault();
      startDrag(id, event.point, false);
    };
    const handleTouchStart = (event: mapboxgl.MapTouchEvent) => {
      if (stateRef.current.isAddingWaypoint || event.originalEvent.touches.length !== 1) return;
      const id = getWaypointId(event.features?.[0]);
      if (!id) return;
      event.preventDefault();
      startDrag(id, event.point, true);
    };
    const handleClick = (event: mapboxgl.MapMouseEvent) => {
      const { selectedMissionId: missionId, isAddingWaypoint: adding, selectedWaypointId: currentId } =
        stateRef.current;
      if (!missionId) return;
      if (adding) {
        dispatch(
          addWaypoint({
            missionId,
            coordinates: { lng: event.lngLat.lng, lat: event.lngLat.lat },
          }),
        );
        return;
      }
      if (!map.getLayer(WAYPOINTS_LAYER_ID)) return;
      const hitId = getWaypointId(
        map.queryRenderedFeatures(event.point, { layers: [WAYPOINTS_LAYER_ID] })[0],
      );
      if (hitId) {
        if (hitId !== currentId) dispatch(selectWaypoint(hitId));
      } else if (currentId !== null) {
        dispatch(selectWaypoint(null));
      }
    };

    map.on('mouseenter', WAYPOINTS_LAYER_ID, handleMouseEnter);
    map.on('mouseleave', WAYPOINTS_LAYER_ID, handleMouseLeave);
    map.on('mousedown', WAYPOINTS_LAYER_ID, handleMouseDown);
    map.on('touchstart', WAYPOINTS_LAYER_ID, handleTouchStart);
    map.on('click', handleClick);

    return () => {
      cancelDragRef.current?.();
      map.off('mouseenter', WAYPOINTS_LAYER_ID, handleMouseEnter);
      map.off('mouseleave', WAYPOINTS_LAYER_ID, handleMouseLeave);
      map.off('mousedown', WAYPOINTS_LAYER_ID, handleMouseDown);
      map.off('touchstart', WAYPOINTS_LAYER_ID, handleTouchStart);
      map.off('click', handleClick);
    };
  }, [dispatch, isMapLoaded]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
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
                <MapIcon size={16} aria-hidden="true" />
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
    setBasemap(next);
    setMapError(null);
    // Full reload fires style.load so mission layers are restored.
    mapRef.current?.setStyle(BASEMAP_STYLES[next], {
      diff: false,
      localFontFamily: null,
      localIdeographFontFamily: 'sans-serif',
    });
  };

  return (
    <section className={styles.mapWrapper} aria-label="Map">
      <div ref={containerRef} className={styles.mapCanvas} />
      <Select.Root value={basemap} onValueChange={handleBasemapChange}>
        <Select.Trigger className={styles.basemapTrigger} aria-label="Basemap">
          <Select.Value />
          <Select.Icon className={styles.basemapChevron}>
            <ChevronDown size={13} aria-hidden="true" />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content className={styles.basemapMenu} position="popper" align="end" sideOffset={4}>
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
      {isAddingWaypoint && selectedMission && (
        <div className={styles.placementHint} role="status">
          Click the map to drop a waypoint · Esc to finish
        </div>
      )}
      {mapError && (
        <div className={styles.errorBanner} role="alert">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>Mapbox error: {mapError}</span>
        </div>
      )}
    </section>
  );
}
