import mapboxgl from 'mapbox-gl';
import type { MobileSheetHeight, Waypoint } from '../../types/mission';
import { readPlannerLayout } from '../MissionPlanner/plannerLayout';

function getFitPadding(container: HTMLElement, sheet: MobileSheetHeight): mapboxgl.PaddingOptions {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const layout = readPlannerLayout(container);

  if (!layout.docked) {
    const rawLeft = layout.width + layout.padding + 48;
    const left = Math.min(rawLeft, Math.max(48, Math.floor(width * 0.65)));
    const right = Math.min(64, Math.max(24, width - left - 120));
    const vertical = Math.min(64, Math.max(24, Math.floor(height * 0.15)));
    return { top: vertical, bottom: vertical, left, right };
  }

  const sheetHeight = { collapsed: layout.collapsedHeight, half: layout.halfHeight, full: height }[sheet];
  const top = 64;
  const bottom = Math.min(sheetHeight + 48, Math.max(48, height - top - 100));
  const horizontal = Math.min(48, Math.max(20, Math.floor(width * 0.12)));
  return { top, bottom, left: horizontal, right: horizontal };
}

export function fitMission(map: mapboxgl.Map, waypoints: Waypoint[], sheet: MobileSheetHeight) {
  if (!waypoints.length) return;
  const padding = getFitPadding(map.getContainer(), sheet);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bounds = new mapboxgl.LngLatBounds();
  for (const waypoint of waypoints) bounds.extend(waypoint.coordinates);

  if (bounds.getWest() === bounds.getEast() && bounds.getSouth() === bounds.getNorth()) {
    map.easeTo({
      center: bounds.getCenter(),
      zoom: Math.max(map.getZoom(), 11),
      padding,
      duration: reducedMotion ? 0 : 550,
    });
  } else {
    map.fitBounds(bounds, { padding, maxZoom: 14, duration: reducedMotion ? 0 : 600 });
  }
}
