import type {
  ExpressionSpecification,
  GeoJSONFeature,
  Map as MapboxMap,
  PaddingOptions,
} from 'mapbox-gl';
import {
  DEFAULT_MISSION_COLOR,
  type BasemapName,
  type Coordinates,
  type Mission,
  type MobileSheetHeight,
  type Waypoint,
} from '../../types/mission';

export const DEFAULT_CENTER: [number, number] = [-118.415, 33.958];
export const DEFAULT_ZOOM = 11;

export const BASEMAP_STYLES = {
  Satellite: 'mapbox://styles/mapbox/satellite-streets-v12',
  Dark: 'mapbox://styles/mapbox/dark-v11',
  Light: 'mapbox://styles/mapbox/light-v11',
} as const satisfies Record<BasemapName, string>;

const SATELLITE_KEPT_LABEL_IDS = new Set([
  'continent-label',
  'country-label',
  'state-label',
  'settlement-major-label',
]);

/**
 * Strips roads, borders, POIs, and minor labels from Mapbox's satellite-streets style,
 * keeping only the satellite raster imagery and subdued major geographic place labels.
 */
export function declutterSatelliteStyle(map: MapboxMap): void {
  const layers = map.getStyle()?.layers ?? [];
  for (const layer of layers) {
    if (layer.type === 'background') {
      continue;
    }
    if (layer.type === 'raster') {
      map.setPaintProperty(layer.id, 'raster-brightness-max', 0.78);
      map.setPaintProperty(layer.id, 'raster-saturation', -0.22);
      map.setPaintProperty(layer.id, 'raster-contrast', 0.08);
      continue;
    }
    if (SATELLITE_KEPT_LABEL_IDS.has(layer.id)) {
      if (layer.type === 'symbol') {
        map.setPaintProperty(layer.id, 'text-opacity', 0.78);
      }
      continue;
    }
    map.setLayoutProperty(layer.id, 'visibility', 'none');
  }
}

export const OVERVIEW_SOURCE_ID = 'overview-missions';
export const OVERVIEW_ROUTE_CASING_LAYER_ID = 'overview-missions-route-casing';
export const OVERVIEW_ROUTE_LAYER_ID = 'overview-missions-route';
export const OVERVIEW_POINTS_LAYER_ID = 'overview-missions-points';

export const WAYPOINTS_SOURCE_ID = 'active-mission-waypoints';
export const ACTIVE_ROUTE_SHADOW_LAYER_ID = 'active-mission-route-shadow';
export const ACTIVE_ROUTE_CASING_LAYER_ID = 'active-mission-route-casing';
export const ACTIVE_ROUTE_LAYER_ID = 'active-mission-route';
export const ACTIVE_ROUTE_GLOW_LAYER_ID = 'active-mission-route-glow';
export const ACTIVE_ROUTE_FLOW_LAYER_ID = 'active-mission-route-flow';
export const WAYPOINTS_HALO_LAYER_ID = 'active-mission-points-halo';
export const WAYPOINTS_CASING_LAYER_ID = 'active-mission-points-casing';
export const WAYPOINTS_LAYER_ID = 'active-mission-points';
export const WAYPOINTS_LABEL_LAYER_ID = 'active-mission-points-label';

export const PLACEMENT_PREVIEW_SOURCE_ID = 'placement-preview';
export const PLACEMENT_PREVIEW_CASING_LAYER_ID = 'placement-preview-casing';
export const PLACEMENT_PREVIEW_LAYER_ID = 'placement-preview-line';

export const EMPTY_FEATURE_COLLECTION = {
  type: 'FeatureCollection' as const,
  features: [],
};

const BEAM_STOP_COUNT = 64;
const BEAM_PULSE_COUNT = 2;
const BEAM_HEAD_SPAN = 0.12;
const BEAM_TAIL_SPAN = 0.42;

function parseHexRgb(hex: string): [number, number, number] {
  const normalized = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(normalized)) {
    return [
      Number.parseInt(normalized.slice(0, 2), 16),
      Number.parseInt(normalized.slice(2, 4), 16),
      Number.parseInt(normalized.slice(4, 6), 16),
    ];
  }
  return [82, 203, 255];
}

export function getRouteBaseColor(color: string = DEFAULT_MISSION_COLOR): string {
  const [r, g, b] = parseHexRgb(color);
  const factor = 0.84;
  return `rgb(${Math.round(r * factor)}, ${Math.round(g * factor)}, ${Math.round(b * factor)})`;
}

function sampleBeamIntensity(u: number, wrappedPhase: number): number {
  const d = (((wrappedPhase - u * BEAM_PULSE_COUNT) % 1) + 1) % 1;
  if (d >= 1 - BEAM_HEAD_SPAN) {
    return (d - (1 - BEAM_HEAD_SPAN)) / BEAM_HEAD_SPAN;
  }
  if (d <= BEAM_TAIL_SPAN) {
    const decay = 1 - d / BEAM_TAIL_SPAN;
    return Math.pow(decay, 1.35);
  }
  return 0;
}

/**
 * Builds GPU-evaluated `line-gradient` expressions for a two-pass directional glowing beam
 * (wide route-colored outer halo + crisp route-to-white core) traveling from start (`0`) to finish (`1`).
 * Updating `line-gradient` only refreshes a 1D color ramp texture without re-bucketing tiles.
 */
export function buildRouteBeamGradients(
  phase: number,
  color: string = DEFAULT_MISSION_COLOR,
): {
  glow: ExpressionSpecification;
  core: ExpressionSpecification;
} {
  const [baseR, baseG, baseB] = parseHexRgb(color);
  const glowStops: Array<number | string> = [];
  const coreStops: Array<number | string> = [];
  const wrappedPhase = ((phase % 1) + 1) % 1;

  for (let i = 0; i <= BEAM_STOP_COUNT; i += 1) {
    const u = i / BEAM_STOP_COUNT;
    const intensity = sampleBeamIntensity(u, wrappedPhase);

    const glowAlpha = +(intensity * 0.65).toFixed(3);
    glowStops.push(u, `rgba(${baseR}, ${baseG}, ${baseB}, ${glowAlpha})`);

    // Core transitions from route color tail to crisp white leading head (#ffffff)
    const tip = intensity * intensity;
    const r = Math.round(baseR + (255 - baseR) * tip);
    const g = Math.round(baseG + (255 - baseG) * tip);
    const b = Math.round(baseB + (255 - baseB) * tip);
    const coreAlpha = +Math.min(1, intensity * 1.15).toFixed(3);
    coreStops.push(u, `rgba(${r}, ${g}, ${b}, ${coreAlpha})`);
  }

  return {
    glow: ['interpolate', ['linear'], ['line-progress'], ...glowStops] as ExpressionSpecification,
    core: ['interpolate', ['linear'], ['line-progress'], ...coreStops] as ExpressionSpecification,
  };
}

export function buildStaticRouteGradients(color: string = DEFAULT_MISSION_COLOR): {
  glow: ExpressionSpecification;
  core: ExpressionSpecification;
} {
  const [r, g, b] = parseHexRgb(color);
  const midR = Math.round(r + (255 - r) * 0.4);
  const midG = Math.round(g + (255 - g) * 0.4);
  const midB = Math.round(b + (255 - b) * 0.4);

  return {
    glow: [
      'interpolate',
      ['linear'],
      ['line-progress'],
      0,
      `rgba(${r}, ${g}, ${b}, 0.08)`,
      1,
      `rgba(${r}, ${g}, ${b}, 0.48)`,
    ] as ExpressionSpecification,
    core: [
      'interpolate',
      ['linear'],
      ['line-progress'],
      0,
      `rgba(${r}, ${g}, ${b}, 0.1)`,
      0.6,
      `rgba(${midR}, ${midG}, ${midB}, 0.6)`,
      1,
      'rgba(255, 255, 255, 0.95)',
    ] as ExpressionSpecification,
  };
}

export function getFeatureStringProp(
  feature: GeoJSONFeature | undefined,
  key: string,
): string | null {
  const value = (feature as { properties?: Record<string, unknown> } | undefined)?.properties?.[key];
  return typeof value === 'string' ? value : null;
}

export function buildOverviewGeoJson(missions: Mission[]) {
  const features = [
    ...missions.flatMap((mission) => {
      const routeColor = mission.color || DEFAULT_MISSION_COLOR;
      return mission.waypoints.length >= 2
        ? [
            {
              type: 'Feature' as const,
              properties: { missionId: mission.id, name: mission.name, color: routeColor },
              geometry: {
                type: 'LineString' as const,
                coordinates: mission.waypoints.map((wp): [number, number] => [
                  wp.coordinates.lng,
                  wp.coordinates.lat,
                ]),
              },
            },
          ]
        : [];
    }),
    ...missions.flatMap((mission) => {
      const routeColor = mission.color || DEFAULT_MISSION_COLOR;
      return mission.waypoints.map((wp) => ({
        type: 'Feature' as const,
        properties: {
          missionId: mission.id,
          id: wp.id,
          name: wp.name,
          color: routeColor,
        },
        geometry: {
          type: 'Point' as const,
          coordinates: [wp.coordinates.lng, wp.coordinates.lat] as [number, number],
        },
      }));
    }),
  ];
  return { type: 'FeatureCollection' as const, features };
}

export function buildWaypointsGeoJson(
  waypoints: Waypoint[],
  routeColor: string = DEFAULT_MISSION_COLOR,
  selectedWaypointId: string | null = null,
  hoveredWaypointId: string | null = null,
  dragOverride?: { id: string; coordinates: Coordinates },
) {
  const coords = waypoints.map((wp): [number, number] => {
    const pos = dragOverride?.id === wp.id ? dragOverride.coordinates : wp.coordinates;
    return [pos.lng, pos.lat];
  });
  const baseColor = getRouteBaseColor(routeColor);
  const features = [
    ...(coords.length >= 2
      ? [
          {
            type: 'Feature' as const,
            properties: { color: routeColor, baseColor },
            geometry: { type: 'LineString' as const, coordinates: coords },
          },
        ]
      : []),
    ...waypoints.map((wp, i) => ({
      type: 'Feature' as const,
      properties: {
        id: wp.id,
        name: wp.name,
        label: String(i + 1),
        color: routeColor,
        selected: wp.id === selectedWaypointId,
        hovered: wp.id === hoveredWaypointId,
      },
      geometry: { type: 'Point' as const, coordinates: coords[i] },
    })),
  ];
  return { type: 'FeatureCollection' as const, features };
}

export function buildPlacementPreviewGeoJson(
  from: Coordinates | null,
  to: Coordinates | null,
  color: string = DEFAULT_MISSION_COLOR,
) {
  if (!from || !to) return EMPTY_FEATURE_COLLECTION;
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: { color },
        geometry: {
          type: 'LineString' as const,
          coordinates: [
            [from.lng, from.lat],
            [to.lng, to.lat],
          ],
        },
      },
    ],
  };
}

export function addMissionLayers(
  map: MapboxMap,
  initialData: {
    overview: ReturnType<typeof buildOverviewGeoJson> | typeof EMPTY_FEATURE_COLLECTION;
    waypoints: ReturnType<typeof buildWaypointsGeoJson>;
    preview: ReturnType<typeof buildPlacementPreviewGeoJson>;
    routeColor: string;
  },
) {
  const staticGradients = buildStaticRouteGradients(initialData.routeColor);
  const defaultBaseColor = getRouteBaseColor(DEFAULT_MISSION_COLOR);

  // 1. Overview mode layers (below active mission layers)
  // Use a separate dark casing layer rather than `line-border-width`, which narrows thin
  // strokes into subpixel cores and can make diagonal segments appear dashed.
  map.addSource(OVERVIEW_SOURCE_ID, { type: 'geojson', data: initialData.overview });
  map.addLayer({
    id: OVERVIEW_ROUTE_CASING_LAYER_ID,
    type: 'line',
    source: OVERVIEW_SOURCE_ID,
    filter: ['==', ['geometry-type'], 'LineString'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#090b0f',
      'line-width': 6,
      'line-opacity': 0.72,
    },
  });
  map.addLayer({
    id: OVERVIEW_ROUTE_LAYER_ID,
    type: 'line',
    source: OVERVIEW_SOURCE_ID,
    filter: ['==', ['geometry-type'], 'LineString'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['coalesce', ['get', 'color'], DEFAULT_MISSION_COLOR],
      'line-width': 3,
      'line-opacity': 0.78,
    },
  });
  map.addLayer({
    id: OVERVIEW_POINTS_LAYER_ID,
    type: 'circle',
    source: OVERVIEW_SOURCE_ID,
    filter: ['==', ['geometry-type'], 'Point'],
    paint: {
      'circle-radius': 5.5,
      'circle-color': '#090b0f',
      'circle-opacity': 0.85,
      'circle-stroke-width': 2,
      'circle-stroke-color': ['coalesce', ['get', 'color'], DEFAULT_MISSION_COLOR],
      'circle-stroke-opacity': 0.82,
    },
  });

  // 2. Active mission route + directional glowing beam (lineMetrics enables line-gradient)
  map.addSource(WAYPOINTS_SOURCE_ID, {
    type: 'geojson',
    data: initialData.waypoints,
    lineMetrics: true,
  });
  map.addLayer({
    id: ACTIVE_ROUTE_SHADOW_LAYER_ID,
    type: 'line',
    source: WAYPOINTS_SOURCE_ID,
    filter: ['==', ['geometry-type'], 'LineString'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#000000',
      'line-width': 14,
      'line-blur': 6,
      'line-opacity': 0.48,
    },
  });
  map.addLayer({
    id: ACTIVE_ROUTE_CASING_LAYER_ID,
    type: 'line',
    source: WAYPOINTS_SOURCE_ID,
    filter: ['==', ['geometry-type'], 'LineString'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#090b0f',
      'line-width': 7.5,
      'line-opacity': 0.94,
    },
  });
  map.addLayer({
    id: ACTIVE_ROUTE_LAYER_ID,
    type: 'line',
    source: WAYPOINTS_SOURCE_ID,
    filter: ['==', ['geometry-type'], 'LineString'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['coalesce', ['get', 'baseColor'], defaultBaseColor],
      'line-width': 3.5,
      'line-opacity': 0.98,
    },
  });
  map.addLayer({
    id: ACTIVE_ROUTE_GLOW_LAYER_ID,
    type: 'line',
    source: WAYPOINTS_SOURCE_ID,
    filter: ['==', ['geometry-type'], 'LineString'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-width': 12,
      'line-blur': 6,
      'line-gradient': staticGradients.glow,
    },
  });
  map.addLayer({
    id: ACTIVE_ROUTE_FLOW_LAYER_ID,
    type: 'line',
    source: WAYPOINTS_SOURCE_ID,
    filter: ['==', ['geometry-type'], 'LineString'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-width': 3.8,
      'line-gradient': staticGradients.core,
    },
  });

  // 3. Interactive placement preview leader line
  map.addSource(PLACEMENT_PREVIEW_SOURCE_ID, { type: 'geojson', data: initialData.preview });
  map.addLayer({
    id: PLACEMENT_PREVIEW_CASING_LAYER_ID,
    type: 'line',
    source: PLACEMENT_PREVIEW_SOURCE_ID,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#090b0f',
      'line-width': 5.5,
      'line-blur': 1,
      'line-opacity': 0.58,
    },
  });
  map.addLayer({
    id: PLACEMENT_PREVIEW_LAYER_ID,
    type: 'line',
    source: PLACEMENT_PREVIEW_SOURCE_ID,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['coalesce', ['get', 'color'], DEFAULT_MISSION_COLOR],
      'line-width': 2.5,
      'line-opacity': 0.92,
      'line-dasharray': [4, 3],
    },
  });

  // 4. Active mission waypoint halos, dark casings, markers & sequence labels (topmost)
  map.addLayer({
    id: WAYPOINTS_HALO_LAYER_ID,
    type: 'circle',
    source: WAYPOINTS_SOURCE_ID,
    filter: [
      'all',
      ['==', ['geometry-type'], 'Point'],
      ['any', ['boolean', ['get', 'hovered'], false], ['boolean', ['get', 'selected'], false]],
    ],
    paint: {
      'circle-radius': ['case', ['boolean', ['get', 'hovered'], false], 18, 16],
      'circle-color': ['coalesce', ['get', 'color'], DEFAULT_MISSION_COLOR],
      'circle-opacity': ['case', ['boolean', ['get', 'hovered'], false], 0.34, 0.22],
      'circle-blur': 0.45,
      'circle-stroke-width': ['case', ['boolean', ['get', 'hovered'], false], 1.5, 0],
      'circle-stroke-color': ['coalesce', ['get', 'color'], DEFAULT_MISSION_COLOR],
      'circle-stroke-opacity': 0.65,
    },
  });
  map.addLayer({
    id: WAYPOINTS_CASING_LAYER_ID,
    type: 'circle',
    source: WAYPOINTS_SOURCE_ID,
    filter: ['==', ['geometry-type'], 'Point'],
    layout: {
      'circle-sort-key': [
        'case',
        ['boolean', ['get', 'hovered'], false],
        2,
        ['boolean', ['get', 'selected'], false],
        1,
        0,
      ],
    },
    paint: {
      'circle-radius': [
        'case',
        ['boolean', ['get', 'hovered'], false],
        13.5,
        ['boolean', ['get', 'selected'], false],
        13,
        11.5,
      ],
      'circle-color': '#090b0f',
      'circle-opacity': 0.9,
      'circle-blur': 0.12,
    },
  });
  map.addLayer({
    id: WAYPOINTS_LAYER_ID,
    type: 'circle',
    source: WAYPOINTS_SOURCE_ID,
    filter: ['==', ['geometry-type'], 'Point'],
    layout: {
      'circle-sort-key': [
        'case',
        ['boolean', ['get', 'hovered'], false],
        2,
        ['boolean', ['get', 'selected'], false],
        1,
        0,
      ],
    },
    paint: {
      'circle-radius': [
        'case',
        ['boolean', ['get', 'hovered'], false],
        10.5,
        ['boolean', ['get', 'selected'], false],
        10,
        8.5,
      ],
      'circle-color': [
        'case',
        ['boolean', ['get', 'selected'], false],
        ['coalesce', ['get', 'color'], DEFAULT_MISSION_COLOR],
        '#111216',
      ],
      'circle-stroke-width': ['case', ['boolean', ['get', 'hovered'], false], 2.5, 2.2],
      'circle-stroke-color': [
        'case',
        ['boolean', ['get', 'selected'], false],
        '#ffffff',
        ['coalesce', ['get', 'color'], DEFAULT_MISSION_COLOR],
      ],
    },
  });
  map.addLayer({
    id: WAYPOINTS_LABEL_LAYER_ID,
    type: 'symbol',
    source: WAYPOINTS_SOURCE_ID,
    filter: ['==', ['geometry-type'], 'Point'],
    layout: {
      'text-field': ['get', 'label'],
      'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'],
      'text-size': 10,
      'text-allow-overlap': true,
      'text-ignore-placement': true,
      'symbol-sort-key': [
        'case',
        ['boolean', ['get', 'hovered'], false],
        2,
        ['boolean', ['get', 'selected'], false],
        1,
        0,
      ],
    },
    paint: {
      'text-color': [
        'case',
        ['boolean', ['get', 'selected'], false],
        '#091318',
        '#f4f5f7',
      ],
    },
  });
}

export function getFitPadding(
  container: HTMLElement | null,
  isPlannerCollapsed: boolean,
  mobileSheetHeight: MobileSheetHeight,
): PaddingOptions {
  const width = container?.clientWidth || window.innerWidth;
  const height = container?.clientHeight || window.innerHeight;
  const isDesktop = window.innerWidth >= 768;

  if (isDesktop) {
    const plannerWidth = isPlannerCollapsed ? 52 : 320;
    const rawLeft = plannerWidth + 10 + 48;
    const left = Math.min(rawLeft, Math.max(48, Math.floor(width * 0.65)));
    const right = Math.min(64, Math.max(24, width - left - 120));
    const vertical = Math.min(64, Math.max(24, Math.floor(height * 0.15)));
    return { top: vertical, bottom: vertical, left, right };
  }

  let sheetPx = 64; // --planner-mobile-collapsed-height (54px) + --map-padding (10px)
  if (mobileSheetHeight === 'half') {
    sheetPx = Math.round(height * 0.44) + 10;
  } else if (mobileSheetHeight === 'full') {
    sheetPx = Math.round(height * 0.85) + 10;
  }
  const top = 64;
  const bottom = Math.min(sheetPx + 48, Math.max(48, height - top - 100));
  const horizontal = Math.min(48, Math.max(20, Math.floor(width * 0.12)));
  return { top, bottom, left: horizontal, right: horizontal };
}
