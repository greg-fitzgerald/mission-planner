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

const DEFAULT_SETTINGS: PersistedSettings = {
  distanceUnit: 'mi',
  autosave: false,
  theme: 'dark',
  basemap: 'Satellite',
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isValidWaypoint(value: unknown): value is Waypoint {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  const coords = candidate.coordinates as Record<string, unknown> | undefined;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    Boolean(coords) &&
    typeof coords === 'object' &&
    isFiniteNumber(coords.lng) &&
    isFiniteNumber(coords.lat)
  );
}

function isValidMission(value: unknown): value is Mission {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.updatedAt === 'string' &&
    (candidate.color === undefined || typeof candidate.color === 'string') &&
    (candidate.savedAt === undefined || typeof candidate.savedAt === 'string') &&
    Array.isArray(candidate.waypoints) &&
    candidate.waypoints.every(isValidWaypoint)
  );
}

export function loadPersistedMissions(): PersistedMissionsPayload {
  try {
    const raw = window.localStorage.getItem(MISSIONS_STORAGE_KEY);
    if (!raw) return { items: [], lastSavedAt: null };
    const parsed = JSON.parse(raw) as unknown;

    if (Array.isArray(parsed)) {
      const items = parsed.filter(isValidMission);
      return { items, lastSavedAt: null };
    }

    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      const items = Array.isArray(obj.items) ? obj.items.filter(isValidMission) : [];
      const lastSavedAt = typeof obj.lastSavedAt === 'string' ? obj.lastSavedAt : null;
      return { items, lastSavedAt };
    }
  } catch {
    // Ignore storage access errors or corrupt payloads.
  }

  return { items: [], lastSavedAt: null };
}

export function savePersistedMissions(payload: PersistedMissionsPayload): boolean {
  try {
    window.localStorage.setItem(MISSIONS_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadPersistedSettings(): PersistedSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_SETTINGS;

    const distanceUnit: DistanceUnit =
      parsed.distanceUnit === 'km' || parsed.distanceUnit === 'mi'
        ? parsed.distanceUnit
        : DEFAULT_SETTINGS.distanceUnit;
    const autosave = typeof parsed.autosave === 'boolean' ? parsed.autosave : DEFAULT_SETTINGS.autosave;
    const theme: ThemeMode =
      parsed.theme === 'light' || parsed.theme === 'dark'
        ? parsed.theme
        : DEFAULT_SETTINGS.theme;
    const basemap: BasemapName =
      parsed.basemap === 'Dark' || parsed.basemap === 'Light' || parsed.basemap === 'Satellite'
        ? parsed.basemap
        : DEFAULT_SETTINGS.basemap;

    return { distanceUnit, autosave, theme, basemap };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function savePersistedSettings(settings: PersistedSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage write errors (e.g. private browsing quota).
  }
}
