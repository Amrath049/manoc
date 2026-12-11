import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import type { ActiveDeliveryLocationSummary } from '../lib/commerce';
import {
  MAP_CONFIG,
  reverseGeocodePoint,
  searchCustomerAddress,
  type GeocodedPlace,
} from '../lib/geocoding';

const PIN_ICON = L.divIcon({
  className: 'manoc-map-pin',
  html: `<div style="width:28px;height:28px;border-radius:9999px 9999px 9999px 0;background:#292d26;border:2px solid #faf9f6;transform:rotate(-45deg);box-shadow:0 4px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#faf9f6;"></div></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});

export function CustomerDeliveryMap({
  latitude,
  longitude,
  activeZones = [],
  onSelectLocation,
}: {
  latitude: number | null;
  longitude: number | null;
  activeZones?: ActiveDeliveryLocationSummary[];
  onSelectLocation: (loc: {
    lat: number;
    lng: number;
    placeId?: string;
    formattedAddress?: string;
    road?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    fromSearch?: boolean;
  }) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const zonesLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<GeocodedPlace[]>([]);
  const [searchError, setSearchError] = useState('');
  const [locating, setLocating] = useState(false);

  const handlePinMoved = async (lat: number, lng: number) => {
    onSelectRef.current({ lat, lng, fromSearch: false });
    try {
      const rev = await reverseGeocodePoint(lat, lng);
      if (rev) {
        onSelectRef.current({
          lat,
          lng,
          placeId: rev.placeId,
          formattedAddress: rev.displayName,
          road: rev.road,
          city: rev.city,
          state: rev.state,
          postalCode: rev.postalCode,
          fromSearch: false,
        });
      }
    } catch {
      // Coordinate selection still succeeds if reverse geocoding fails
    }
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      typeof latitude === 'number' && typeof longitude === 'number'
        ? [latitude, longitude]
        : activeZones[0]?.center
          ? [activeZones[0].center.lat, activeZones[0].center.lng]
          : MAP_CONFIG.defaultCenter;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: typeof latitude === 'number' ? 15 : MAP_CONFIG.defaultZoom,
    });

    L.tileLayer(MAP_CONFIG.tileUrl, {
      attribution: MAP_CONFIG.tileAttribution,
      maxZoom: 19,
    }).addTo(map);

    zonesLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e) => {
      void handlePinMoved(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      zonesLayerRef.current = null;
    };
  }, []);

  // Draw active serviceable areas subtly so customers see where MANOC delivers
  useEffect(() => {
    const map = mapRef.current;
    const group = zonesLayerRef.current;
    if (!map || !group) return;
    group.clearLayers();

    for (const zone of activeZones) {
      if (!zone.boundaryGeoJson?.coordinates?.[0]?.length) continue;
      const latLngs = zone.boundaryGeoJson.coordinates.map((ring) =>
        ring.map(([lng, lat]) => [lat, lng] as [number, number]),
      );
      const poly = L.polygon(latLngs, {
        color: '#4b5043',
        fillColor: '#4b5043',
        fillOpacity: 0.08,
        weight: 1.5,
        dashArray: '4 4',
        interactive: false,
      });
      poly.addTo(group);
    }

    if (typeof latitude !== 'number' && activeZones.length > 0) {
      const bounds = L.latLngBounds(
        activeZones.flatMap((z) =>
          (z.boundaryGeoJson?.coordinates?.[0] ?? []).map(
            ([lng, lat]) => [lat, lng] as [number, number],
          ),
        ),
      );
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [24, 24], maxZoom: 13 });
      }
    }
  }, [activeZones]);

  // Sync marker position
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      if (markerRef.current) {
        map.removeLayer(markerRef.current);
        markerRef.current = null;
      }
      return;
    }

    if (!markerRef.current) {
      const marker = L.marker([latitude, longitude], {
        icon: PIN_ICON,
        draggable: true,
      }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        void handlePinMoved(pos.lat, pos.lng);
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([latitude, longitude]);
    }
    map.setView([latitude, longitude], Math.max(map.getZoom(), 14), { animate: true });
  }, [latitude, longitude]);

  const handleSearch = async () => {
    if (query.trim().length < 2) return;
    setSearching(true);
    setSearchError('');
    try {
      const rows = await searchCustomerAddress(query);
      setResults(rows);
      if (rows.length === 0) {
        setSearchError('No matching address found. Try another town, road, or pin directly on the map.');
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Unable to search location right now.');
    } finally {
      setSearching(false);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setSearchError('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    setSearchError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        void handlePinMoved(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setLocating(false);
        setSearchError('Unable to access your current location. Search or click the map instead.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  return (
    <div className="space-y-3 border border-stone-300 bg-[#f6f5f0] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-stone-700">
            Pin delivery location
          </p>
          <p className="mt-0.5 text-xs text-stone-600">
            Search your area or click / drag the pin on the map to check delivery availability and charges.
          </p>
        </div>
        <button
          type="button"
          disabled={locating}
          onClick={handleUseMyLocation}
          className="min-h-9 border border-stone-400 bg-white px-3 text-xs font-medium text-stone-800 hover:bg-stone-100 disabled:opacity-50"
        >
          {locating ? 'Locating…' : 'Use current location'}
        </button>
      </div>

      <div className="relative flex flex-wrap gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleSearch();
            }
          }}
          placeholder="Search street, area, or town (e.g. Brahmavara, Udupi)…"
          className="min-h-11 min-w-[200px] flex-1 border border-stone-300 bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-stone-600"
        />
        <button
          type="button"
          disabled={searching}
          onClick={() => void handleSearch()}
          className="min-h-11 bg-[#292d26] px-4 text-xs font-medium text-white hover:bg-[#3f443b] disabled:opacity-50"
        >
          {searching ? 'Searching…' : 'Search'}
        </button>

        {results.length > 0 && (
          <div className="absolute left-0 right-0 top-12 z-[1000] max-h-56 overflow-y-auto border border-stone-300 bg-white shadow-lg">
            {results.map((r) => (
              <button
                key={r.placeId}
                type="button"
                onClick={() => {
                  setResults([]);
                  setQuery(r.displayName);
                  onSelectLocation({
                    lat: r.lat,
                    lng: r.lng,
                    placeId: r.placeId,
                    formattedAddress: r.displayName,
                    road: r.road,
                    city: r.city,
                    state: r.state,
                    postalCode: r.postalCode,
                    fromSearch: true,
                  });
                }}
                className="block w-full border-b border-stone-100 px-3 py-2.5 text-left text-xs leading-5 text-stone-800 hover:bg-stone-100 last:border-0"
              >
                {r.displayName}
              </button>
            ))}
          </div>
        )}
      </div>

      {searchError && <p className="text-xs text-red-800">{searchError}</p>}

      <div
        ref={containerRef}
        className="h-64 w-full border border-stone-300 bg-stone-200 sm:h-72"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-600">
        <span>
          {typeof latitude === 'number' && typeof longitude === 'number'
            ? `Pinned coordinates: ${latitude.toFixed(5)}, ${longitude.toFixed(5)} (drag pin to fine-tune)`
            : 'Click anywhere on the map or search above to place your delivery pin.'}
        </span>
        {activeZones.length > 0 && (
          <span>
            Active zones: {activeZones.map((z) => z.name).join(', ')}
          </span>
        )}
      </div>
    </div>
  );
}
