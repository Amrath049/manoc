export interface GeocodingSearchResult {
  placeId: string;
  displayName: string;
  lat: number;
  lng: number;
  city?: string;
  state?: string;
  postalCode?: string;
  road?: string;
}

export const MAP_CONFIG = {
  tileUrl:
    import.meta.env.VITE_MAP_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttribution:
    import.meta.env.VITE_MAP_ATTRIBUTION ||
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  defaultCenter: [13.3409, 74.7421] as [number, number], // Udupi / Brahmavara region
  defaultZoom: 12,
};

const GEOCODER_URL =
  (import.meta.env.VITE_GEOCODER_URL || 'https://nominatim.openstreetmap.org').replace(/\/+$/, '');

export async function searchLocations(
  query: string,
  signal?: AbortSignal,
): Promise<GeocodingSearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const params = new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '6',
    countrycodes: 'in',
  });

  const res = await fetch(`${GEOCODER_URL}/search?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) {
    throw new Error('Location search service is temporarily unavailable.');
  }

  const rows = (await res.json()) as Array<{
    place_id: number | string;
    display_name: string;
    lat: string;
    lon: string;
    address?: Record<string, string>;
  }>;

  return rows.map((row) => {
    const addr = row.address ?? {};
    return {
      placeId: String(row.place_id),
      displayName: row.display_name,
      lat: Number(row.lat),
      lng: Number(row.lon),
      city: addr.city || addr.town || addr.village || addr.county || '',
      state: addr.state || '',
      postalCode: addr.postcode || '',
      road: addr.road || addr.suburb || addr.neighbourhood || '',
    };
  });
}
