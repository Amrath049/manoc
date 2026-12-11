import { BadRequestException, Injectable } from '@nestjs/common';
import * as turf from '@turf/turf';

type PolygonFeature = ReturnType<typeof turf.polygon>;

export interface GeoJsonPolygonValue {
  type: 'Polygon';
  coordinates: number[][][];
}

export interface NormalizedPolygonResult {
  geoJson: GeoJsonPolygonValue;
  bbox: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  };
  center: {
    lat: number;
    lng: number;
  };
  areaSqMeters: number;
}

export interface BoundaryCandidate {
  id: string;
  name: string;
  boundaryGeoJson: unknown;
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

const MIN_POLYGON_AREA_SQM = 100;
const OVERLAP_SLIVER_TOLERANCE_SQM = 1;

@Injectable()
export class DeliveryGeometryService {
  private cleanRing(ring: unknown): number[][] {
    if (!Array.isArray(ring) || ring.length < 3) {
      throw new BadRequestException('Each polygon ring must contain at least 3 coordinate points');
    }

    const cleaned: number[][] = [];
    for (const pt of ring) {
      if (!Array.isArray(pt) || pt.length < 2) {
        throw new BadRequestException('Invalid coordinate pair in polygon boundary');
      }
      const lng = Number(pt[0]);
      const lat = Number(pt[1]);
      if (
        !Number.isFinite(lng) ||
        !Number.isFinite(lat) ||
        lng < -180 ||
        lng > 180 ||
        lat < -90 ||
        lat > 90
      ) {
        throw new BadRequestException(
          'Polygon coordinates must be valid finite [longitude, latitude] values',
        );
      }
      const prev = cleaned[cleaned.length - 1];
      if (!prev || prev[0] !== lng || prev[1] !== lat) {
        cleaned.push([lng, lat]);
      }
    }

    if (cleaned.length > 1) {
      const first = cleaned[0];
      const last = cleaned[cleaned.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) {
        cleaned.push([first[0], first[1]]);
      }
    }

    if (cleaned.length < 4) {
      throw new BadRequestException(
        'Delivery boundary polygon must have at least 3 distinct vertices',
      );
    }
    return cleaned;
  }

  normalizeAndValidatePolygon(raw: unknown): NormalizedPolygonResult {
    if (!raw || typeof raw !== 'object') {
      throw new BadRequestException('Delivery boundary GeoJSON is required');
    }

    const input = raw as { type?: unknown; coordinates?: unknown };
    if (input.type !== 'Polygon' || !Array.isArray(input.coordinates) || input.coordinates.length === 0) {
      throw new BadRequestException('Delivery boundary must be a valid GeoJSON Polygon');
    }

    const rings = input.coordinates.map((ring) => this.cleanRing(ring));
    const polyFeature = turf.rewind(turf.polygon(rings)) as PolygonFeature;

    const selfIntersections = turf.kinks(polyFeature);
    if (selfIntersections.features.length > 0) {
      throw new BadRequestException(
        'Delivery boundary polygon cannot self-intersect or cross its own edges',
      );
    }

    const areaSqMeters = turf.area(polyFeature);
    if (!Number.isFinite(areaSqMeters) || areaSqMeters < MIN_POLYGON_AREA_SQM) {
      throw new BadRequestException('Delivery boundary polygon area is too small');
    }

    const [minLng, minLat, maxLng, maxLat] = turf.bbox(polyFeature);
    const centroid = turf.centroid(polyFeature);
    const [centerLng, centerLat] = centroid.geometry.coordinates;

    return {
      geoJson: {
        type: 'Polygon',
        coordinates: polyFeature.geometry.coordinates,
      },
      bbox: { minLat, maxLat, minLng, maxLng },
      center: { lat: centerLat, lng: centerLng },
      areaSqMeters,
    };
  }

  toFeature(rawGeoJson: unknown): PolygonFeature | null {
    if (!rawGeoJson || typeof rawGeoJson !== 'object') return null;
    const obj = rawGeoJson as { type?: unknown; coordinates?: unknown };
    if (obj.type !== 'Polygon' || !Array.isArray(obj.coordinates) || obj.coordinates.length === 0) {
      return null;
    }
    try {
      return turf.rewind(turf.polygon(obj.coordinates as number[][][])) as PolygonFeature;
    } catch {
      return null;
    }
  }

  polygonsConflict(
    candidate: NormalizedPolygonResult,
    existing: BoundaryCandidate,
  ): boolean {
    if (
      candidate.bbox.maxLng < existing.minLng ||
      candidate.bbox.minLng > existing.maxLng ||
      candidate.bbox.maxLat < existing.minLat ||
      candidate.bbox.minLat > existing.maxLat
    ) {
      return false;
    }

    const polyA = turf.polygon(candidate.geoJson.coordinates);
    const polyB = this.toFeature(existing.boundaryGeoJson);
    if (!polyB) return false;

    // 1. Exact duplicate or full/nested containment (inside either direction)
    if (
      turf.booleanEqual(polyA, polyB) ||
      turf.booleanContains(polyA, polyB) ||
      turf.booleanContains(polyB, polyA) ||
      turf.booleanWithin(polyA, polyB) ||
      turf.booleanWithin(polyB, polyA)
    ) {
      return true;
    }

    // 2. Interior intersection / overlapping region (edge crossings with shared interior area).
    // Adjacent zones that only share a boundary edge produce null or 0-area LineString/Point intersections.
    const intersection = turf.intersect(turf.featureCollection([polyA, polyB]));
    if (intersection && turf.area(intersection) > OVERLAP_SLIVER_TOLERANCE_SQM) {
      return true;
    }

    return false;
  }

  findConflictingBoundary(
    candidate: NormalizedPolygonResult,
    existingLocations: BoundaryCandidate[],
  ): BoundaryCandidate | null {
    for (const existing of existingLocations) {
      if (this.polygonsConflict(candidate, existing)) {
        return existing;
      }
    }
    return null;
  }

  isPointInBoundary(latitude: number, longitude: number, boundaryGeoJson: unknown): boolean {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
    const poly = this.toFeature(boundaryGeoJson);
    if (!poly) return false;
    return turf.booleanPointInPolygon(turf.point([longitude, latitude]), poly, {
      ignoreBoundary: false,
    });
  }
}
