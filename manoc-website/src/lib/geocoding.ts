export interface GeocodedPlace {
  placeId: string;
  displayName: string;
  lat: number;
  lng: number;
  road?: string;
  city?: string;
  state?: string;
  postalCode?: string;
}

export const MAP_CONFIG = {
  tileUrl:
    import.meta.env.VITE_MAP_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttribution:
    import.meta.env.VITE_MAP_ATTRIBUTION ||
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  defaultCenter: [13.3409, 74.7421] as [number, number],
  defaultZoom: 12,
};

const GEOCODER_URL =
  (import.meta.env.VITE_GEOCODER_URL || 'https://nominatim.openstreetmap.org').replace(/\/+$/, '');

function parseNominatimAddress(
  placeId: string | number,
  displayName: string,
  lat: string | number,
  lon: string | number,
  addr?: Record<string, string>,
): GeocodedPlace {
  const a = addr ?? {};
  const streetParts = [a.house_number, a.road, a.neighbourhood || a.suburb].filter(Boolean);
  return {
    placeId: String(placeId),
    displayName,
    lat: Number(lat),
    lng: Number(lon),
    road: streetParts.join(', ') || displayName.split(',')[0] || '',
    city: a.city || a.town || a.village || a.county || '',
    state: a.state || '',
    postalCode: a.postcode || '',
  };
}

export async function searchCustomerAddress(
  query: string,
  signal?: AbortSignal,
): Promise<GeocodedPlace[]> {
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
    throw new Error('Address search is temporarily unavailable.');
  }

  const rows = (await res.json()) as Array<{
    place_id: number | string;
    display_name: string;
    lat: string;
    lon: string;
    address?: Record<string, string>;
  }>;

  return rows.map((row) =>
    parseNominatimAddress(row.place_id, row.display_name, row.lat, row.lon, row.address),
  );
}

export async function reverseGeocodePoint(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<GeocodedPlace | null> {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lng),
    format: 'jsonv2',
    addressdetails: '1',
  });

  const res = await fetch(`${GEOCODER_URL}/reverse?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) return null;

  const row = (await res.json()) as {
    place_id?: number | string;
    display_name?: string;
    lat?: string;
    lon?: string;
    address?: Record<string, string>;
  };

  if (!row.display_name) return null;
  return parseNominatimAddress(
    row.place_id ?? `${lat},${lng}`,
    row.display_name,
    lat,
    lng,
    row.address,
  );
}
