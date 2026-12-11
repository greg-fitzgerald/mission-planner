import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import { AlertTriangle, Map as MapIcon } from 'lucide-react';
import styles from './MapView.module.css';

const DEFAULT_CENTER: [number, number] = [-123.0, 44.0];
const DEFAULT_ZOOM = 9;
const MAPBOX_STYLE = 'mapbox://styles/mapbox/dark-v11';

export function MapView() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);

  const mapboxToken =
    (import.meta.env.VITE_MAPBOX_ACCESS_TOKEN ?? import.meta.env.VITE_MAPBOX_TOKEN)?.trim() ??
    '';

  useEffect(() => {
    if (!mapboxToken || !containerRef.current) {
      return;
    }

    setMapError(null);
    mapboxgl.accessToken = mapboxToken;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: MAPBOX_STYLE,
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      attributionControl: true,
      logoPosition: 'bottom-right',
    });

    map.addControl(new mapboxgl.NavigationControl(), 'top-right');
    map.addControl(new mapboxgl.ScaleControl({ unit: 'imperial' }), 'bottom-left');

    map.on('error', (event) => {
      const message = event.error?.message ?? 'Unable to load Mapbox tiles.';
      setMapError(message);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [mapboxToken]);

  if (!mapboxToken) {
    return (
      <section className={styles.mapWrapper} aria-label="Map">
        <div className={styles.fallback}>
          <div className={styles.fallbackSafeArea}>
            <div className={styles.fallbackCard}>
              <div className={styles.fallbackHeader}>
                <MapIcon size={16} aria-hidden="true" />
                <h2 className={styles.fallbackTitle}>Mapbox token required</h2>
              </div>
              <p className={styles.fallbackText}>
                Add your Mapbox public token to a <code>.env.local</code> file in the
                project root, then restart the Vite dev server to load the map.
              </p>
              <code className={styles.fallbackCode}>
                VITE_MAPBOX_ACCESS_TOKEN=pk.your_token_here
              </code>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.mapWrapper} aria-label="Map">
      <div ref={containerRef} className={styles.mapCanvas} />
      {mapError && (
        <div className={styles.errorBanner} role="alert">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>Mapbox error: {mapError}</span>
        </div>
      )}
    </section>
  );
}
