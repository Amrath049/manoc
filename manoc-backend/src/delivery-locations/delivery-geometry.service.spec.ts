import { BadRequestException } from '@nestjs/common';
import { DeliveryGeometryService, type BoundaryCandidate } from './delivery-geometry.service';

function makeCandidate(
  id: string,
  name: string,
  coords: number[][][],
  service: DeliveryGeometryService,
): BoundaryCandidate {
  const norm = service.normalizeAndValidatePolygon({ type: 'Polygon', coordinates: coords });
  return {
    id,
    name,
    boundaryGeoJson: norm.geoJson,
    minLat: norm.bbox.minLat,
    maxLat: norm.bbox.maxLat,
    minLng: norm.bbox.minLng,
    maxLng: norm.bbox.maxLng,
  };
}

describe('DeliveryGeometryService', () => {
  const service = new DeliveryGeometryService();

  // Box around Udupi [74.74..74.76, 13.33..13.35]
  const udupiCoords = [
    [
      [74.74, 13.33],
      [74.76, 13.33],
      [74.76, 13.35],
      [74.74, 13.35],
      [74.74, 13.33],
    ],
  ];

  it('rejects self-intersecting bowtie polygons and malformed inputs', () => {
    const bowtie = [
      [
        [74.74, 13.33],
        [74.76, 13.35],
        [74.76, 13.33],
        [74.74, 13.35],
        [74.74, 13.33],
      ],
    ];
    expect(() =>
      service.normalizeAndValidatePolygon({ type: 'Polygon', coordinates: bowtie }),
    ).toThrow(BadRequestException);

    expect(() =>
      service.normalizeAndValidatePolygon({ type: 'Polygon', coordinates: [[[74.74, 13.33]]] }),
    ).toThrow(BadRequestException);
  });

  it('detects partial overlap and edge intersection conflicts', () => {
    const existing = [makeCandidate('loc-1', 'Udupi', udupiCoords, service)];
    const overlapping = service.normalizeAndValidatePolygon({
      type: 'Polygon',
      coordinates: [
        [
          [74.75, 13.34],
          [74.77, 13.34],
          [74.77, 13.36],
          [74.75, 13.36],
          [74.75, 13.34],
        ],
      ],
    });

    const conflict = service.findConflictingBoundary(overlapping, existing);
    expect(conflict?.name).toBe('Udupi');
  });

  it('detects full containment in both directions (nested and enclosing)', () => {
    const existing = [makeCandidate('loc-1', 'Udupi', udupiCoords, service)];

    const inner = service.normalizeAndValidatePolygon({
      type: 'Polygon',
      coordinates: [
        [
          [74.745, 13.335],
          [74.755, 13.335],
          [74.755, 13.345],
          [74.745, 13.345],
          [74.745, 13.335],
        ],
      ],
    });
    expect(service.findConflictingBoundary(inner, existing)?.name).toBe('Udupi');

    const enclosing = service.normalizeAndValidatePolygon({
      type: 'Polygon',
      coordinates: [
        [
          [74.72, 13.31],
          [74.78, 13.31],
          [74.78, 13.37],
          [74.72, 13.37],
          [74.72, 13.31],
        ],
      ],
    });
    expect(service.findConflictingBoundary(enclosing, existing)?.name).toBe('Udupi');
  });

  it('allows adjacent delivery zones that share a clean boundary without overlap', () => {
    const existing = [makeCandidate('loc-1', 'Udupi', udupiCoords, service)];
    const brahmavara = service.normalizeAndValidatePolygon({
      type: 'Polygon',
      coordinates: [
        [
          [74.74, 13.35],
          [74.76, 13.35],
          [74.76, 13.37],
          [74.74, 13.37],
          [74.74, 13.35],
        ],
      ],
    });

    expect(service.findConflictingBoundary(brahmavara, existing)).toBeNull();
  });

  it('accurately detects whether a customer coordinate falls inside, on boundary, or outside', () => {
    expect(service.isPointInBoundary(13.34, 74.75, { type: 'Polygon', coordinates: udupiCoords })).toBe(true);
    expect(service.isPointInBoundary(13.35, 74.75, { type: 'Polygon', coordinates: udupiCoords })).toBe(true);
    expect(service.isPointInBoundary(13.38, 74.75, { type: 'Polygon', coordinates: udupiCoords })).toBe(false);
  });
});
