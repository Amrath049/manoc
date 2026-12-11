import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import type { AdminDeliveryLocation, BoundaryGeoJson } from '../lib/deliveryLocations';
import { MAP_CONFIG, searchLocations, type GeocodingSearchResult } from '../lib/geocoding';

// Leaflet-Geoman expects global L before module initialization under Vite ESM.
(globalThis as unknown as { L: typeof L }).L = L;

function layerToGeoJsonPolygon(layer: L.Polygon): BoundaryGeoJson | null {
  const geo = layer.toGeoJSON();
  if (geo.geometry.type !== 'Polygon' || !geo.geometry.coordinates?.[0]?.length) {
    return null;
  }
  return {
    type: 'Polygon',
    coordinates: geo.geometry.coordinates as number[][][],
  };
}

function geoJsonToLatLngs(boundary: BoundaryGeoJson): L.LatLngExpression[][] {
  return boundary.coordinates.map((ring) =>
    ring.map(([lng, lat]) => [lat, lng] as [number, number]),
  );
}

export function DeliveryBoundaryMap({
  value,
  onChange,
  existingLocations,
  editingId,
  conflictId,
}: {
  value: BoundaryGeoJson | null;
  onChange: (next: BoundaryGeoJson | null) => void;
  existingLocations: AdminDeliveryLocation[];
  editingId?: string | null;
  conflictId?: string | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const existingLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const editableLayerRef = useRef<L.Polygon | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<GeocodingSearchResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let disposed = false;

    const initMap = async () => {
      (globalThis as unknown as { L: typeof L }).L = L;
      await import('@geoman-io/leaflet-geoman-free');
      if (disposed || !containerRef.current || mapRef.current) return;

      const map = L.map(containerRef.current, {
        center: MAP_CONFIG.defaultCenter,
        zoom: MAP_CONFIG.defaultZoom,
      });

      L.tileLayer(MAP_CONFIG.tileUrl, {
        attribution: MAP_CONFIG.tileAttribution,
        maxZoom: 19,
      }).addTo(map);

      const existingGroup = L.layerGroup().addTo(map);
      existingLayerGroupRef.current = existingGroup;

      map.pm.addControls({
        position: 'topleft',
        drawMarker: false,
        drawCircleMarker: false,
        drawPolyline: false,
        drawRectangle: false,
        drawCircle: false,
        drawText: false,
        cutPolygon: false,
        rotateMode: false,
        drawPolygon: true,
        editMode: true,
        dragMode: true,
        removalMode: true,
      });

      map.on('pm:create', (e) => {
        if (editableLayerRef.current && editableLayerRef.current !== e.layer) {
          map.removeLayer(editableLayerRef.current);
        }
        const poly = e.layer as L.Polygon;
        editableLayerRef.current = poly;
        poly.setStyle({ color: '#4f46e5', fillColor: '#4f46e5', fillOpacity: 0.22, weight: 2.5 });
        onChangeRef.current(layerToGeoJsonPolygon(poly));

        const syncLayer = () => {
          if (editableLayerRef.current === poly) {
            onChangeRef.current(layerToGeoJsonPolygon(poly));
          }
        };
        poly.on('pm:edit', syncLayer);
        poly.on('pm:dragend', syncLayer);
        poly.on('pm:remove', () => {
          if (editableLayerRef.current === poly) {
            editableLayerRef.current = null;
            onChangeRef.current(null);
          }
        });
      });

      map.on('pm:remove', (e) => {
        if (editableLayerRef.current === e.layer) {
          editableLayerRef.current = null;
          onChangeRef.current(null);
        }
      });

      mapRef.current = map;
      setMapReady(true);
    };

    void initMap();

    return () => {
      disposed = true;
      setMapReady(false);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      existingLayerGroupRef.current = null;
      editableLayerRef.current = null;
    };
  }, []);

  // Render all existing areas (excluding the one currently being edited)
  useEffect(() => {
    const map = mapRef.current;
    const group = existingLayerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    for (const loc of existingLocations) {
      if (loc.id === editingId) continue;
      const isConflict = conflictId === loc.id;
      const polygon = L.polygon(geoJsonToLatLngs(loc.boundaryGeoJson), {
        color: isConflict ? '#dc2626' : loc.isActive ? '#0f766e' : '#94a3b8',
        fillColor: isConflict ? '#ef4444' : loc.isActive ? '#14b8a6' : '#cbd5e1',
        fillOpacity: isConflict ? 0.3 : loc.isActive ? 0.16 : 0.12,
        weight: isConflict ? 3 : 1.8,
        dashArray: loc.isActive ? undefined : '5 5',
        pmIgnore: true,
      });
      polygon.bindTooltip(
        `${loc.name}${loc.isActive ? '' : ' (Inactive)'} · ₹${loc.totalDeliveryCharge}`,
        { sticky: true },
      );
      polygon.addTo(group);
    }
  }, [existingLocations, editingId, conflictId, mapReady]);

  // Sync external polygon value (e.g., when selecting a location to edit or clearing)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (!value) {
      if (editableLayerRef.current) {
        map.removeLayer(editableLayerRef.current);
        editableLayerRef.current = null;
      }
      return;
    }

    const currentGeo = editableLayerRef.current
      ? JSON.stringify(layerToGeoJsonPolygon(editableLayerRef.current)?.coordinates)
      : null;
    const nextGeo = JSON.stringify(value.coordinates);
    if (currentGeo === nextGeo) {
      editableLayerRef.current?.setStyle({
        color: conflictId ? '#dc2626' : '#4f46e5',
        fillColor: conflictId ? '#ef4444' : '#4f46e5',
      });
      return;
    }

    if (editableLayerRef.current) {
      map.removeLayer(editableLayerRef.current);
    }
    const poly = L.polygon(geoJsonToLatLngs(value), {
      color: conflictId ? '#dc2626' : '#4f46e5',
      fillColor: conflictId ? '#ef4444' : '#4f46e5',
      fillOpacity: 0.22,
      weight: 2.5,
    }).addTo(map);

    const syncLayer = () => {
      if (editableLayerRef.current === poly) {
        onChangeRef.current(layerToGeoJsonPolygon(poly));
      }
    };
    poly.on('pm:edit', syncLayer);
    poly.on('pm:dragend', syncLayer);
    poly.on('pm:remove', () => {
      if (editableLayerRef.current === poly) {
        editableLayerRef.current = null;
        onChangeRef.current(null);
      }
    });

    editableLayerRef.current = poly;
    map.fitBounds(poly.getBounds(), { padding: [36, 36], maxZoom: 15 });
  }, [value, conflictId, mapReady]);

  const handleSearch = async () => {
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    setSearchError(null);
    try {
      const results = await searchLocations(searchQuery);
      setSearchResults(results);
      if (results.length === 0) {
        setSearchError('No matching locations found. Try a nearby town or landmark.');
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Unable to search location');
    } finally {
      setSearching(false);
    }
  };

  const handleSelectSearchResult = (res: GeocodingSearchResult) => {
    setSearchResults([]);
    setSearchQuery(res.displayName);
    mapRef.current?.setView([res.lat, res.lng], 13, { animate: true });
  };

  const handleClearPolygon = () => {
    if (editableLayerRef.current && mapRef.current) {
      mapRef.current.removeLayer(editableLayerRef.current);
      editableLayerRef.current = null;
    }
    onChange(null);
  };

  return (
    <div className="space-y-2.5">
      <div className="relative flex flex-wrap gap-2">
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleSearch();
            }
          }}
          placeholder="Search town, area, or landmark (e.g. Brahmavara, Udupi)…"
          className="h-9 min-w-[220px] flex-1 rounded-md border border-border bg-white px-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-indigo-100"
        />
        <button
          type="button"
          disabled={searching}
          onClick={() => void handleSearch()}
          className="h-9 rounded-md border border-border bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {searching ? 'Searching…' : 'Search map'}
        </button>
        {value && (
          <button
            type="button"
            onClick={handleClearPolygon}
            className="h-9 rounded-md border border-red-200 bg-white px-3 text-xs font-semibold text-danger hover:bg-red-50"
          >
            Clear boundary
          </button>
        )}

        {searchResults.length > 0 && (
          <div className="absolute left-0 right-0 top-10 z-[1000] max-h-56 overflow-y-auto rounded-md border border-border bg-white shadow-lg">
            {searchResults.map((res) => (
              <button
                key={res.placeId}
                type="button"
                onClick={() => handleSelectSearchResult(res)}
                className="block w-full border-b border-slate-100 px-3 py-2 text-left text-xs hover:bg-slate-50 last:border-0"
              >
                {res.displayName}
              </button>
            ))}
          </div>
        )}
      </div>

      {searchError && <p className="text-[11px] text-amber-700">{searchError}</p>}

      <div
        ref={containerRef}
        className="h-[420px] w-full overflow-hidden rounded-lg border border-border bg-slate-100"
      />

      <p className="text-[11px] text-muted">
        Use the polygon tool on the top-left of the map to draw the delivery boundary, or use the edit tool to adjust vertices. Teal polygons show existing active delivery areas.
      </p>
    </div>
  );
}
