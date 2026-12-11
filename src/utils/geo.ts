import type { Coordinates, DistanceUnit, Waypoint } from '../types/mission';

const EARTH_RADIUS_KM = 6371.0088;
const KM_TO_MILES = 0.6213711922;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Wraps longitude into [-180, 180] and clamps latitude into Web Mercator safe bounds [-85, 85].
 */
export function normalizeCoordinates(coords: Coordinates): Coordinates {
  let lng = ((coords.lng + 180) % 360 + 360) % 360 - 180;
  if (lng === -180 && coords.lng > 0) lng = 180;
  const lat = Math.max(-85, Math.min(85, coords.lat));
  return { lng, lat };
}

/**
 * Great-circle distance between two coordinates in kilometers.
 */
export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLng = Math.sin(dLng / 2);
  const h =
    sinHalfLat * sinHalfLat +
    Math.cos(lat1) * Math.cos(lat2) * sinHalfLng * sinHalfLng;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Total path length in kilometers across an ordered list of waypoints.
 */
export function calculateRouteDistanceKm(waypoints: readonly Waypoint[]): number {
  let total = 0;
  for (let i = 1; i < waypoints.length; i += 1) {
    total += haversineDistanceKm(waypoints[i - 1].coordinates, waypoints[i].coordinates);
  }
  return total;
}

/**
 * Formats a distance in kilometers into the user's preferred unit ('mi' or 'km').
 */
export function formatDistance(distanceKm: number, unit: DistanceUnit): string {
  const value = unit === 'mi' ? distanceKm * KM_TO_MILES : distanceKm;
  if (value === 0) return `0 ${unit}`;
  if (value < 0.1) return `${value.toFixed(2)} ${unit}`;
  if (value < 100) return `${value.toFixed(1)} ${unit}`;
  return `${Math.round(value).toLocaleString()} ${unit}`;
}

/**
 * Computes [[minLng, minLat], [maxLng, maxLat]] bounds for a list of waypoints, or null if empty.
 */
export function getWaypointsBounds(
  waypoints: readonly Waypoint[],
): [[number, number], [number, number]] | null {
  if (waypoints.length === 0) return null;
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  for (const wp of waypoints) {
    if (wp.coordinates.lng < minLng) minLng = wp.coordinates.lng;
    if (wp.coordinates.lat < minLat) minLat = wp.coordinates.lat;
    if (wp.coordinates.lng > maxLng) maxLng = wp.coordinates.lng;
    if (wp.coordinates.lat > maxLat) maxLat = wp.coordinates.lat;
  }

  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

/**
 * Formats an ISO timestamp into a concise human-readable relative string.
 */
export function formatSavedTime(iso: string | null | undefined, nowMs = Date.now()): string {
  if (!iso) return 'Unsaved';
  const timeMs = Date.parse(iso);
  if (Number.isNaN(timeMs)) return 'Unsaved';

  const diffSec = Math.max(0, Math.floor((nowMs - timeMs) / 1000));
  if (diffSec < 45) return 'Saved just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Saved ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Saved ${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `Saved ${diffDay}d ago`;

  const date = new Date(timeMs);
  return `Saved ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}
