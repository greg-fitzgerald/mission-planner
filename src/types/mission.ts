export interface Coordinates {
  lng: number;
  lat: number;
}

export interface Waypoint {
  id: string;
  name: string;
  coordinates: Coordinates;
  color?: string;
}

export interface Mission {
  id: string;
  name: string;
  waypoints: Waypoint[];
  updatedAt: string;
}
