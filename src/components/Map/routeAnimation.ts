import type { ExpressionSpecification, Map as MapboxMap } from 'mapbox-gl';

export const GLOW_LAYER_ID = 'active-mission-route-glow';
export const FLOW_LAYER_ID = 'active-mission-route-flow';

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

export function getRouteBaseColor(color: string): string {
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

function gradient(...stops: (number | string)[]): ExpressionSpecification {
  return ['interpolate', ['linear'], ['line-progress'], ...stops] as ExpressionSpecification;
}

// A wide halo and a white-tipped core travel along the same line-progress ramp.
function buildRouteBeamGradients(phase: number, color: string) {
  const [baseR, baseG, baseB] = parseHexRgb(color);
  const glowStops: Array<number | string> = [];
  const coreStops: Array<number | string> = [];

  for (let i = 0; i <= BEAM_STOP_COUNT; i += 1) {
    const u = i / BEAM_STOP_COUNT;
    const intensity = sampleBeamIntensity(u, phase);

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

  return { glow: gradient(...glowStops), core: gradient(...coreStops) };
}

export function buildStaticRouteGradients(color: string) {
  const rgb = parseHexRgb(color);
  const mid = rgb.map((value) => Math.round(value + (255 - value) * 0.4));
  return {
    glow: gradient(0, `rgba(${rgb}, 0.08)`, 1, `rgba(${rgb}, 0.48)`),
    core: gradient(0, `rgba(${rgb}, 0.1)`, 0.6, `rgba(${mid}, 0.6)`, 1, 'rgba(255, 255, 255, 0.95)'),
  };
}

export function animateRoute(map: MapboxMap, color: string) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cycleMs = 2600;

  // Gradient changes also reload route tiles. Give geometry updates priority.
  const draw = () => {
    const layer = map.getLayer(FLOW_LAYER_ID);
    if (layer?.type !== 'line' || !map.isSourceLoaded(layer.source)) return;
    const { glow, core } = motion.matches
      ? buildStaticRouteGradients(color)
      : buildRouteBeamGradients((performance.now() % cycleMs) / cycleMs, color);
    map.setPaintProperty(GLOW_LAYER_ID, 'line-gradient', glow);
    map.setPaintProperty(FLOW_LAYER_ID, 'line-gradient', core);
    if (motion.matches) map.off('render', draw);
  };

  const restart = () => {
    map.on('render', draw);
    map.triggerRepaint();
  };
  restart();
  motion.addEventListener('change', restart);
  return () => {
    map.off('render', draw);
    motion.removeEventListener('change', restart);
  };
}
