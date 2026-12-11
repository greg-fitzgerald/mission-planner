import { useCallback, useEffect, useRef } from 'react';
import type { GeoJSONSource, Map as MapboxMap } from 'mapbox-gl';

type SourceData = Parameters<GeoJSONSource['setData']>[0];

// Overlapping setData calls can leave Mapbox rendering empty tiles mid-drag.
// Keep the latest geometry until the previous update has loaded.
export function useGeoJsonSource(map: MapboxMap | null, id: string) {
  const pending = useRef<SourceData | null>(null);

  useEffect(() => {
    if (!map) return;
    const flush = () => {
      if (pending.current === null) return;
      const source = map.getSource<GeoJSONSource>(id);
      if (!source || !map.isSourceLoaded(id)) return;
      source.setData(pending.current);
      pending.current = null;
    };
    map.on('render', flush);
    return () => {
      map.off('render', flush);
      pending.current = null;
    };
  }, [map, id]);

  return useCallback((data: SourceData) => {
    pending.current = data;
    map?.triggerRepaint();
  }, [map]);
}
