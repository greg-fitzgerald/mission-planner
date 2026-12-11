export interface Coordinates {
  lng: number;
  lat: number;
}

export interface Waypoint {
  id: string;
  name: string;
  coordinates: Coordinates;
}

export interface Mission {
  id: string;
  name: string;
  waypoints: Waypoint[];
  color?: string;
  updatedAt: string;
  savedAt?: string;
}

export type DistanceUnit = 'mi' | 'km';

export type ThemeMode = 'dark' | 'light';

export type BasemapName = 'Dark' | 'Light' | 'Satellite';

export type MobileSheetHeight = 'collapsed' | 'half' | 'full';

export const DEFAULT_MISSION_COLOR = '#52cbff';

export const MISSION_COLORS = [
  { name: 'Cyan', value: '#52cbff' },
  { name: 'Emerald', value: '#3dd68c' },
  { name: 'Amber', value: '#ffb224' },
  { name: 'Coral', value: '#ff6369' },
  { name: 'Violet', value: '#a78bfa' },
  { name: 'Magenta', value: '#f472b6' },
  { name: 'Lime', value: '#a3e635' },
  { name: 'White', value: '#eeeef0' },
] as const;
