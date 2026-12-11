import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import { ChevronDown, MapBoundary, WarningAlt } from '@carbon/icons-react';
import { Select } from 'radix-ui';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { selectActiveMission, selectHoveredWaypoint } from '../../store/selectors';
import { updateSettings } from '../../store/uiSlice';
import { DEFAULT_MISSION_COLOR, type BasemapName } from '../../types/mission';
import { formatDistance, haversineDistanceKm } from '../../utils/geo';
import { readPlannerLayout } from '../MissionPlanner/plannerLayout';
import { buildOverviewGeoJson, EMPTY_FEATURE_COLLECTION } from './geojson';
import { fitMission } from './mapCamera';
import {
  addMissionLayers,
  BASEMAP_STYLES,
  declutterSatelliteStyle,
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  OVERVIEW_SOURCE_ID,
} from './mapLayers';
import { animateRoute } from './routeAnimation';
import { useGeoJsonSource } from './useGeoJsonSource';
import { useMapInteractions, type PlacementPreview } from './useMapInteractions';
import styles from './MapView.module.css';

const mapboxToken =
  (import.meta.env.VITE_MAPBOX_ACCESS_TOKEN ?? import.meta.env.VITE_MAPBOX_TOKEN)?.trim();

export function MapView() {
  const dispatch = useAppDispatch();
  const overview = useAppSelector(({ missions }) =>
    missions.selectedMissionId === null ? missions.items : null,
  );
  const mission = useAppSelector(selectActiveMission);
  const mobileSheetHeight = useAppSelector((state) => state.ui.mobileSheetHeight);
  const { distanceUnit, basemap } = useAppSelector((state) => state.ui.settings);

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const scaleControlRef = useRef<mapboxgl.ScaleControl | null>(null);
  const lastFittedMissionId = useRef<string | null>(null);
  const basemapRef = useRef(basemap);
  const [basemapMenuSide, setBasemapMenuSide] = useState<'top' | 'bottom'>('bottom');
  // Only expose the map to layer effects once the current style is ready.
  const [map, setMap] = useState<mapboxgl.Map | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const { preview, isAddingWaypoint, cancelDrag } = useMapInteractions(map, mission);

  const routeColor = mission?.color ?? DEFAULT_MISSION_COLOR;
  const hasRoute = (mission?.waypoints.length ?? 0) >= 2;
  const scaleUnit = distanceUnit === 'km' ? 'metric' : 'imperial';

  const loadLayers = useEffectEvent((instance: mapboxgl.Map) => {
    if (mapRef.current !== instance) return;
    if (basemapRef.current === 'Satellite') declutterSatelliteStyle(instance);
    addMissionLayers(instance, routeColor);
    setMap(instance);
  });

  useEffect(() => {
    if (!mapboxToken || !containerRef.current) return;
    const instance = new mapboxgl.Map({
      accessToken: mapboxToken,
      container: containerRef.current,
      style: BASEMAP_STYLES[basemapRef.current],
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      logoPosition: 'bottom-right',
    });
    mapRef.current = instance;
    const scaleControl = new mapboxgl.ScaleControl();
    scaleControlRef.current = scaleControl;
    instance.addControl(new mapboxgl.NavigationControl(), 'top-right');
    instance.addControl(scaleControl, 'bottom-left');
    instance.on('style.load', () => loadLayers(instance));
    instance.on('error', (event) => {
      setMapError(event.error?.message ?? 'Unable to load Mapbox tiles.');
    });

    return () => {
      mapRef.current = null;
      scaleControlRef.current = null;
      instance.remove();
    };
  }, []);

  useEffect(() => {
    scaleControlRef.current?.setUnit(scaleUnit);
  }, [scaleUnit]);

  const setOverview = useGeoJsonSource(map, OVERVIEW_SOURCE_ID);
  useEffect(() => {
    setOverview(overview ? buildOverviewGeoJson(overview) : EMPTY_FEATURE_COLLECTION);
  }, [setOverview, overview]);

  useEffect(() => {
    if (map && hasRoute) return animateRoute(map, routeColor);
  }, [map, hasRoute, routeColor]);

  // Fit only on selection, never on waypoint edits or basemap changes.
  useEffect(() => {
    if (!mission) {
      lastFittedMissionId.current = null;
      return;
    }
    if (!map || lastFittedMissionId.current === mission.id) return;
    lastFittedMissionId.current = mission.id;
    fitMission(map, mission.waypoints, mobileSheetHeight);
  }, [map, mission, mobileSheetHeight]);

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
    cancelDrag();
    basemapRef.current = next;
    dispatch(updateSettings({ basemap: next }));
    setMapError(null);
    setMap(null);
    // Full reload fires style.load so all mission & preview layers are cleanly recreated.
    mapRef.current?.setStyle(BASEMAP_STYLES[next], {
      diff: false,
      localFontFamily: null,
      localIdeographFontFamily: 'sans-serif',
    });
  };

  return (
    <section className={styles.mapWrapper} aria-label="Map">
      <div ref={containerRef} className={styles.mapCanvas} />
      <Select.Root
        value={basemap}
        onValueChange={handleBasemapChange}
        onOpenChange={(open) => {
          if (open && containerRef.current) {
            setBasemapMenuSide(readPlannerLayout(containerRef.current).docked ? 'top' : 'bottom');
          }
        }}
      >
        <Select.Trigger className={styles.basemapTrigger} aria-label="Basemap">
          <Select.Value />
          <Select.Icon className={styles.basemapChevron}>
            <ChevronDown size={14} aria-hidden="true" />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content
            className={styles.basemapMenu}
            position="popper"
            side={basemapMenuSide}
            align="end"
            sideOffset={4}
          >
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
      {map && <WaypointTitle map={map} />}
      {preview && <DistancePill preview={preview} />}
      {isAddingWaypoint && mission && (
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

function WaypointTitle({ map }: { map: mapboxgl.Map }) {
  const waypoint = useAppSelector(selectHoveredWaypoint);
  const titleRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const title = titleRef.current;
    if (!waypoint || !title) return;
    const container = map.getContainer();
    const offset = 24; // Clear the marker's hover halo.
    const position = () => {
      const { x, y } = map.project(waypoint.coordinates);
      const { docked, width, padding } = readPlannerLayout(container);
      const inset = docked ? 0 : width + padding;
      const right = container.clientWidth;
      title.hidden = x < inset || x > right || y < 0 || y > container.clientHeight;
      if (title.hidden) return;

      // Keep the full name clear of the planner and the edges of the map.
      const centered = x - title.offsetWidth / 2;
      const left = Math.max(inset + padding, Math.min(centered, right - padding - title.offsetWidth));
      const above = y - offset - title.offsetHeight;
      const top = above < padding ? y + offset : above;
      title.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
    };
    position();
    map.on('move', position);
    return () => { map.off('move', position); };
  }, [map, waypoint]);

  return waypoint && (
    <div ref={titleRef} className={styles.waypointTitle} aria-hidden="true">
      {waypoint.name}
    </div>
  );
}

function DistancePill({ preview }: { preview: PlacementPreview }) {
  const unit = useAppSelector((state) => state.ui.settings.distanceUnit);
  const { from, coordinates, point, containerWidth } = preview;
  const flipLeft = containerWidth > 0 && point.x + 108 > containerWidth;
  const left = point.x + (flipLeft ? -14 : 14);
  const top = point.y + (point.y < 40 ? 18 : -28);
  const transform = `translate3d(${left}px, ${top}px, 0)${flipLeft ? ' translateX(-100%)' : ''}`;

  return (
    <div className={styles.distancePill} style={{ transform }} aria-hidden="true">
      {formatDistance(haversineDistanceKm(from, coordinates), unit)}
    </div>
  );
}
