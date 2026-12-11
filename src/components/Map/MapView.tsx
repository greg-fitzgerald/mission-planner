import { useEffect, useEffectEvent, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import { AlertTriangle, ChevronDown, Map as MapIcon } from 'lucide-react';
import { Select } from 'radix-ui';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { addWaypoint } from '../../store/slices/missionsSlice';
import { setAddingWaypoint } from '../../store/slices/uiSlice';
import type { Waypoint } from '../../types/mission';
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

function buildWaypointsGeoJson(waypoints: Waypoint[]) {
  const coords = waypoints.map((wp): [number, number] => [wp.coordinates.lng, wp.coordinates.lat]);
  const features = [
    ...(coords.length >= 2
      ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: coords } }]
      : []),
    ...waypoints.map((wp, i) => ({
      type: 'Feature' as const,
      properties: { id: wp.id, name: wp.name },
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
  const isAddingWaypoint = useAppSelector((state) => state.ui.isAddingWaypoint);
  const waypoints = selectedMission?.waypoints;
  const getWaypointData = useEffectEvent(() => buildWaypointsGeoJson(waypoints ?? []));

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [basemap, setBasemap] = useState<BasemapName>('Dark');
  const [mapError, setMapError] = useState<string | null>(null);

  const mapboxToken =
    (import.meta.env.VITE_MAPBOX_ACCESS_TOKEN ?? import.meta.env.VITE_MAPBOX_TOKEN)?.trim() ?? '';

  useEffect(() => {
    if (!mapboxToken || !containerRef.current) return;

    setMapError(null);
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
        id: 'active-mission-points',
        type: 'circle',
        source: WAYPOINTS_SOURCE_ID,
        filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-radius': 6,
          'circle-color': '#19191b',
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#52cbff',
        },
      });
    });

    map.on('error', (event) => {
      setMapError(event.error?.message ?? 'Unable to load Mapbox tiles.');
    });

    mapRef.current = map;

    return () => {
      mapRef.current = null;
      map.remove();
    };
  }, [mapboxToken]);

  useEffect(() => {
    const source = mapRef.current?.getSource<mapboxgl.GeoJSONSource>(WAYPOINTS_SOURCE_ID);
    source?.setData(buildWaypointsGeoJson(waypoints ?? []));
  }, [waypoints]);

  const selectedMissionId = selectedMission?.id ?? null;

  useEffect(() => {
    if (!isAddingWaypoint || !selectedMissionId) return;

    const map = mapRef.current;
    const handleClick = (event: mapboxgl.MapMouseEvent) => {
      dispatch(
        addWaypoint({
          missionId: selectedMissionId,
          coordinates: { lng: event.lngLat.lng, lat: event.lngLat.lat },
        }),
      );
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        dispatch(setAddingWaypoint(false));
      }
    };

    if (map) {
      map.getCanvas().style.cursor = 'crosshair';
      map.on('click', handleClick);
    }
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (map && mapRef.current === map) {
        map.getCanvas().style.cursor = '';
        map.off('click', handleClick);
      }
    };
  }, [dispatch, isAddingWaypoint, selectedMissionId, mapboxToken]);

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
