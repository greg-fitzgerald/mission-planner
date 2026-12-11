import type {
  ExpressionSpecification,
  FilterSpecification,
  LineLayerSpecification,
  Map as MapboxMap,
} from 'mapbox-gl';
import { DEFAULT_MISSION_COLOR, type BasemapName } from '../../types/mission';
import { EMPTY_FEATURE_COLLECTION } from './geojson';
import {
  buildStaticRouteGradients,
  FLOW_LAYER_ID,
  getRouteBaseColor,
  GLOW_LAYER_ID,
} from './routeAnimation';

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
    if (layer.type === 'background') continue;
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
export const OVERVIEW_POINTS = 'overview-missions-points';
const OVERVIEW_ROUTE = 'overview-missions-route';
export const OVERVIEW_LAYERS = [OVERVIEW_POINTS, OVERVIEW_ROUTE];
export const WAYPOINTS_SOURCE_ID = 'active-mission-waypoints';
export const WAYPOINTS_LAYER_ID = 'active-mission-points';
export const PLACEMENT_PREVIEW_SOURCE_ID = 'placement-preview';

export function addMissionLayers(map: MapboxMap, routeColor: string) {
  const color: ExpressionSpecification = ['coalesce', ['get', 'color'], DEFAULT_MISSION_COLOR];
  const hovered: ExpressionSpecification = ['boolean', ['get', 'hovered'], false];
  const selected: ExpressionSpecification = ['boolean', ['get', 'selected'], false];
  const priority: ExpressionSpecification = ['case', hovered, 2, selected, 1, 0];
  const points: FilterSpecification = ['==', ['geometry-type'], 'Point'];

  function addLine(source: string, id: string, paint: LineLayerSpecification['paint']) {
    map.addLayer({
      id,
      source,
      type: 'line',
      filter: ['==', ['geometry-type'], 'LineString'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint,
    });
  }

  for (const id of [OVERVIEW_SOURCE_ID, WAYPOINTS_SOURCE_ID, PLACEMENT_PREVIEW_SOURCE_ID]) {
    map.addSource(id, {
      type: 'geojson',
      data: EMPTY_FEATURE_COLLECTION,
      lineMetrics: id === WAYPOINTS_SOURCE_ID,
    });
  }

  // Separate casings keep thin diagonal strokes from appearing dashed.
  addLine(OVERVIEW_SOURCE_ID, 'overview-missions-route-casing', {
    'line-color': '#090b0f',
    'line-width': 6,
    'line-opacity': 0.72,
  });
  addLine(OVERVIEW_SOURCE_ID, OVERVIEW_ROUTE, {
    'line-color': color,
    'line-width': 3,
    'line-opacity': 0.78,
  });
  map.addLayer({
    id: OVERVIEW_POINTS,
    type: 'circle',
    source: OVERVIEW_SOURCE_ID,
    filter: points,
    paint: {
      'circle-radius': 5.5,
      'circle-color': '#090b0f',
      'circle-opacity': 0.85,
      'circle-stroke-width': 2,
      'circle-stroke-color': color,
      'circle-stroke-opacity': 0.82,
    },
  });

  const gradients = buildStaticRouteGradients(routeColor);
  addLine(WAYPOINTS_SOURCE_ID, 'active-mission-route-shadow', {
    'line-color': '#000000',
    'line-width': 14,
    'line-blur': 6,
    'line-opacity': 0.48,
  });
  addLine(WAYPOINTS_SOURCE_ID, 'active-mission-route-casing', {
    'line-color': '#090b0f',
    'line-width': 7.5,
    'line-opacity': 0.94,
  });
  addLine(WAYPOINTS_SOURCE_ID, 'active-mission-route', {
    'line-color': ['coalesce', ['get', 'baseColor'], getRouteBaseColor(DEFAULT_MISSION_COLOR)],
    'line-width': 3.5,
    'line-opacity': 0.98,
  });
  addLine(WAYPOINTS_SOURCE_ID, GLOW_LAYER_ID, {
    'line-width': 12,
    'line-blur': 6,
    'line-gradient': gradients.glow,
  });
  addLine(WAYPOINTS_SOURCE_ID, FLOW_LAYER_ID, {
    'line-width': 3.8,
    'line-gradient': gradients.core,
  });

  addLine(PLACEMENT_PREVIEW_SOURCE_ID, 'placement-preview-casing', {
    'line-color': '#090b0f',
    'line-width': 5.5,
    'line-blur': 1,
    'line-opacity': 0.58,
  });
  addLine(PLACEMENT_PREVIEW_SOURCE_ID, 'placement-preview-line', {
    'line-color': color,
    'line-width': 2.5,
    'line-opacity': 0.92,
    'line-dasharray': [4, 3],
  });

  map.addLayer({
    id: 'active-mission-points-halo',
    type: 'circle',
    source: WAYPOINTS_SOURCE_ID,
    filter: ['all', points, ['any', hovered, selected]],
    paint: {
      'circle-radius': ['case', hovered, 18, 16],
      'circle-color': color,
      'circle-opacity': ['case', hovered, 0.34, 0.22],
      'circle-blur': 0.45,
      'circle-stroke-width': ['case', hovered, 1.5, 0],
      'circle-stroke-color': color,
      'circle-stroke-opacity': 0.65,
    },
  });
  map.addLayer({
    id: 'active-mission-points-casing',
    type: 'circle',
    source: WAYPOINTS_SOURCE_ID,
    filter: points,
    layout: { 'circle-sort-key': priority },
    paint: {
      'circle-radius': ['case', hovered, 13.5, selected, 13, 11.5],
      'circle-color': '#090b0f',
      'circle-opacity': 0.9,
      'circle-blur': 0.12,
    },
  });
  map.addLayer({
    id: WAYPOINTS_LAYER_ID,
    type: 'circle',
    source: WAYPOINTS_SOURCE_ID,
    filter: points,
    layout: { 'circle-sort-key': priority },
    paint: {
      'circle-radius': ['case', hovered, 10.5, selected, 10, 8.5],
      'circle-color': ['case', selected, color, '#111216'],
      'circle-stroke-width': ['case', hovered, 2.5, 2.2],
      'circle-stroke-color': ['case', selected, '#ffffff', color],
    },
  });
  map.addLayer({
    id: 'active-mission-points-label',
    type: 'symbol',
    source: WAYPOINTS_SOURCE_ID,
    filter: points,
    layout: {
      'text-field': ['get', 'label'],
      'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'],
      'text-size': 10,
      'text-allow-overlap': true,
      'text-ignore-placement': true,
      'symbol-sort-key': priority,
    },
    paint: { 'text-color': ['case', selected, '#091318', '#f4f5f7'] },
  });
}
