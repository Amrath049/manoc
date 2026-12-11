import * as turf from '@turf/turf';
import { apiRequest } from './api';

export interface BoundaryGeoJson {
  type: 'Polygon';
  coordinates: number[][][];
}

export interface DeliveryLocationCharge {
  id?: string;
  name: string;
  amount: number;
  description?: string | null;
  isEnabled: boolean;
  sortOrder?: number;
}

export interface DeliveryChargeBreakdownLine {
  label: string;
  amount: number;
  type: 'DEFAULT' | 'CUSTOM';
  description: string | null;
}

export interface AdminDeliveryLocation {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  boundaryGeoJson: BoundaryGeoJson;
  bbox: { minLat: number; maxLat: number; minLng: number; maxLng: number };
  center: { lat: number; lng: number };
  defaultDeliveryCharge: number;
  isActive: boolean;
  charges: DeliveryLocationCharge[];
  breakdown: DeliveryChargeBreakdownLine[];
  totalDeliveryCharge: number;
  ordersCount?: number;
  addressesCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface BoundaryOverlapCheck {
  valid: boolean;
  conflictId: string | null;
  conflictName: string | null;
  message: string;
}

export function checkClientBoundaryOverlap(
  candidateGeoJson: BoundaryGeoJson | null,
  existingLocations: AdminDeliveryLocation[],
  excludeId?: string | null,
): BoundaryOverlapCheck {
  if (!candidateGeoJson || !candidateGeoJson.coordinates?.[0]?.length) {
    return {
      valid: false,
      conflictId: null,
      conflictName: null,
      message: 'Draw a delivery boundary polygon on the map.',
    };
  }

  type PolygonFeature = ReturnType<typeof turf.polygon>;
  let candidatePoly: PolygonFeature;
  try {
    candidatePoly = turf.rewind(turf.polygon(candidateGeoJson.coordinates)) as PolygonFeature;
  } catch {
    return {
      valid: false,
      conflictId: null,
      conflictName: null,
      message: 'Invalid polygon coordinates.',
    };
  }

  if (turf.kinks(candidatePoly).features.length > 0) {
    return {
      valid: false,
      conflictId: null,
      conflictName: null,
      message: 'Boundary polygon edges cannot cross or self-intersect.',
    };
  }

  if (turf.area(candidatePoly) < 100) {
    return {
      valid: false,
      conflictId: null,
      conflictName: null,
      message: 'Drawn delivery area is too small. Please draw a valid zone.',
    };
  }

  const [minLng, minLat, maxLng, maxLat] = turf.bbox(candidatePoly);

  for (const existing of existingLocations) {
    if (!existing.isActive || existing.id === excludeId) continue;
    if (
      maxLng < existing.bbox.minLng ||
      minLng > existing.bbox.maxLng ||
      maxLat < existing.bbox.minLat ||
      minLat > existing.bbox.maxLat
    ) {
      continue;
    }

    try {
      const otherPoly = turf.rewind(
        turf.polygon(existing.boundaryGeoJson.coordinates),
      ) as PolygonFeature;
      const sameOrContained =
        turf.booleanEqual(candidatePoly, otherPoly) ||
        turf.booleanContains(candidatePoly, otherPoly) ||
        turf.booleanContains(otherPoly, candidatePoly) ||
        turf.booleanWithin(candidatePoly, otherPoly) ||
        turf.booleanWithin(otherPoly, candidatePoly);

      if (sameOrContained) {
        return {
          valid: false,
          conflictId: existing.id,
          conflictName: existing.name,
          message: `Boundary overlaps with existing active delivery area "${existing.name}".`,
        };
      }

      const intersection = turf.intersect(turf.featureCollection([candidatePoly, otherPoly]));
      if (intersection && turf.area(intersection) > 1) {
        return {
          valid: false,
          conflictId: existing.id,
          conflictName: existing.name,
          message: `Boundary overlaps with existing active delivery area "${existing.name}".`,
        };
      }
    } catch {
      // Fall through to authoritative backend check
    }
  }

  return {
    valid: true,
    conflictId: null,
    conflictName: null,
    message: 'Boundary is clear and ready to save.',
  };
}

export function fetchAdminDeliveryLocations() {
  return apiRequest<AdminDeliveryLocation[]>('/admin/delivery-locations').then((r) => r.data);
}

export function createAdminDeliveryLocation(payload: {
  name: string;
  description?: string;
  boundaryGeoJson: BoundaryGeoJson;
  defaultDeliveryCharge: number;
  isActive: boolean;
  charges: Array<{
    name: string;
    amount: number;
    description?: string;
    isEnabled: boolean;
    sortOrder: number;
  }>;
}) {
  return apiRequest<AdminDeliveryLocation>('/admin/delivery-locations', {
    method: 'POST',
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function updateAdminDeliveryLocation(
  id: string,
  payload: Partial<{
    name: string;
    description: string;
    boundaryGeoJson: BoundaryGeoJson;
    defaultDeliveryCharge: number;
    isActive: boolean;
    charges: Array<{
      name: string;
      amount: number;
      description?: string;
      isEnabled: boolean;
      sortOrder: number;
    }>;
  }>,
) {
  return apiRequest<AdminDeliveryLocation>(`/admin/delivery-locations/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function toggleAdminDeliveryLocationStatus(id: string, isActive: boolean) {
  return apiRequest<AdminDeliveryLocation>(`/admin/delivery-locations/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  }).then((r) => r.data);
}

export function deleteAdminDeliveryLocation(id: string) {
  return apiRequest<{ deleted: boolean; id: string }>(`/admin/delivery-locations/${id}`, {
    method: 'DELETE',
  }).then((r) => r.data);
}

export function validateAdminBoundary(boundaryGeoJson: BoundaryGeoJson, excludeId?: string) {
  return apiRequest<BoundaryOverlapCheck>('/admin/delivery-locations/validate-boundary', {
    method: 'POST',
    body: JSON.stringify({ boundaryGeoJson, ...(excludeId ? { excludeId } : {}) }),
  }).then((r) => r.data);
}
