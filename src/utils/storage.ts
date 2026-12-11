import type { BasemapName, DistanceUnit, Mission, ThemeMode, Waypoint } from '../types/mission';

const MISSIONS_STORAGE_KEY = 'splash-mission-planner:missions:v1';
const SETTINGS_STORAGE_KEY = 'splash-mission-planner:settings:v1';

export interface PersistedMissionsPayload {
  items: Mission[];
  lastSavedAt: string | null;
}

export interface PersistedSettings {
  distanceUnit: DistanceUnit;
  autosave: boolean;
  theme: ThemeMode;
  basemap: BasemapName;
}

function readStorage(key: string): Record<string, unknown> {
  try {
    const raw = window.localStorage.getItem(key);
    const data = raw && JSON.parse(raw);
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function writeStorage(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function isValidWaypoint(value: unknown): value is Waypoint {
  if (!value || typeof value !== 'object') return false;
  const { id, name, coordinates } = value as Partial<Waypoint>;
  return (
    typeof id === 'string' &&
    typeof name === 'string' &&
    Number.isFinite(coordinates?.lng) &&
    Number.isFinite(coordinates?.lat)
  );
}

function isValidMission(value: unknown): value is Mission {
  if (!value || typeof value !== 'object') return false;
  const { id, name, updatedAt, color, savedAt, waypoints } = value as Partial<Mission>;
  return (
    typeof id === 'string' &&
    typeof name === 'string' &&
    typeof updatedAt === 'string' &&
    (color === undefined || typeof color === 'string') &&
    (savedAt === undefined || typeof savedAt === 'string') &&
    Array.isArray(waypoints) &&
    waypoints.every(isValidWaypoint)
  );
}

export function loadPersistedMissions(): PersistedMissionsPayload {
  const data = readStorage(MISSIONS_STORAGE_KEY);
  // Older saves stored the mission array directly.
  const items = Array.isArray(data) ? data : data.items;
  return {
    items: Array.isArray(items) ? items.filter(isValidMission) : [],
    lastSavedAt: typeof data.lastSavedAt === 'string' ? data.lastSavedAt : null,
  };
}

export function savePersistedMissions(payload: PersistedMissionsPayload) {
  return writeStorage(MISSIONS_STORAGE_KEY, payload);
}

export function loadPersistedSettings(): PersistedSettings {
  const { distanceUnit, autosave, theme, basemap } = readStorage(SETTINGS_STORAGE_KEY);
  return {
    distanceUnit: distanceUnit === 'km' ? 'km' : 'mi',
    autosave: autosave === true,
    theme: theme === 'light' ? 'light' : 'dark',
    basemap: basemap === 'Dark' || basemap === 'Light' ? basemap : 'Satellite',
  };
}

export function savePersistedSettings(settings: PersistedSettings) {
  return writeStorage(SETTINGS_STORAGE_KEY, settings);
}
