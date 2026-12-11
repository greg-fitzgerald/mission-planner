import type { GeoJSONFeature } from 'mapbox-gl';
import { DEFAULT_MISSION_COLOR, type Coordinates, type Mission, type Waypoint } from '../../types/mission';
import { getRouteBaseColor } from './routeAnimation';

export const EMPTY_FEATURE_COLLECTION = {
  type: 'FeatureCollection' as const,
  features: [],
};

export function getFeatureStringProp(feature: GeoJSONFeature | undefined, key: string) {
  const properties = (feature as { properties?: Record<string, unknown> } | undefined)?.properties;
  const value = properties?.[key];
  return typeof value === 'string' ? value : null;
}

function position({ lng, lat }: Coordinates): [number, number] {
  return [lng, lat];
}

function line(coordinates: number[][], properties: Record<string, string>) {
  return {
    type: 'Feature' as const,
    properties,
    geometry: { type: 'LineString' as const, coordinates },
  };
}

function point(coordinates: number[], properties: Record<string, string | boolean>) {
  return {
    type: 'Feature' as const,
    properties,
    geometry: { type: 'Point' as const, coordinates },
  };
}

export function buildOverviewGeoJson(missions: Mission[]) {
  const lines = [];
  const points = [];
  for (const mission of missions) {
    const color = mission.color || DEFAULT_MISSION_COLOR;
    const coordinates = mission.waypoints.map((wp) => position(wp.coordinates));
    if (coordinates.length >= 2) {
      lines.push(line(coordinates, { missionId: mission.id, name: mission.name, color }));
    }
    for (const [i, { id, name }] of mission.waypoints.entries()) {
      points.push(point(coordinates[i], { missionId: mission.id, id, name, color }));
    }
  }
  return { type: 'FeatureCollection' as const, features: [...lines, ...points] };
}

export function buildWaypointsGeoJson(
  waypoints: Waypoint[],
  color: string,
  selectedId: string | null,
  hoveredId: string | null,
  drag?: { id: string; coordinates: Coordinates },
) {
  const coordinates = waypoints.map((wp) =>
    position(drag?.id === wp.id ? drag.coordinates : wp.coordinates),
  );
  const features = [];
  if (coordinates.length >= 2) {
    features.push(line(coordinates, { color, baseColor: getRouteBaseColor(color) }));
  }
  for (const [i, { id, name }] of waypoints.entries()) {
    features.push(point(coordinates[i], {
      id,
      name,
      color,
      label: String(i + 1),
      selected: id === selectedId,
      hovered: id === hoveredId,
    }));
  }
  return { type: 'FeatureCollection' as const, features };
}

export function buildPlacementPreviewGeoJson(
  from: Coordinates | undefined,
  to: Coordinates | undefined,
  color: string,
) {
  return {
    type: 'FeatureCollection' as const,
    features: from && to ? [line([position(from), position(to)], { color })] : [],
  };
}
