import {
  AdaptiveTrackingConfig,
  CivicReport,
  Coordinates,
  DisasterZone,
  GeofenceAlert,
  ReportWithDistance,
} from '../types/civic';

/** Mean volumetric radius of Earth in meters (WGS-84 approximation). */
export const EARTH_RADIUS_METERS = 6_371_000;

const DEG_TO_RAD = Math.PI / 180;

function assertValidCoordinate(coord: Coordinates, label: string): void {
  if (
    !Number.isFinite(coord.latitude) ||
    !Number.isFinite(coord.longitude) ||
    coord.latitude < -90 ||
    coord.latitude > 90 ||
    coord.longitude < -180 ||
    coord.longitude > 180
  ) {
    throw new RangeError(
      `Invalid ${label} coordinate: (${coord.latitude}, ${coord.longitude})`
    );
  }
}

/**
 * Calculates great-circle distance in meters between two WGS-84 coordinates
 * using the Haversine formula.
 */
export function calculateHaversineDistanceMeters(
  origin: Coordinates,
  target: Coordinates
): number {
  assertValidCoordinate(origin, 'origin');
  assertValidCoordinate(target, 'target');

  const dLat = (target.latitude - origin.latitude) * DEG_TO_RAD;
  const dLon = (target.longitude - origin.longitude) * DEG_TO_RAD;

  const lat1Rad = origin.latitude * DEG_TO_RAD;
  const lat2Rad = target.latitude * DEG_TO_RAD;

  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLon = Math.sin(dLon / 2);

  const a =
    sinHalfLat * sinHalfLat +
    Math.cos(lat1Rad) * Math.cos(lat2Rad) * sinHalfLon * sinHalfLon;

  // Clamp `a` to [0, 1] to prevent NaN from floating-point rounding on antipodal points.
  const clampedA = Math.min(1, Math.max(0, a));
  const centralAngle = 2 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA));

  return EARTH_RADIUS_METERS * centralAngle;
}

/**
 * Formats a distance in meters into a human-readable metric string.
 */
export function formatDistance(meters: number | null): string {
  if (meters === null || !Number.isFinite(meters)) {
    return 'Jarak belum tersedia';
  }
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

/**
 * Checks whether a point lies inside (or on the boundary of) a circular geofence.
 */
export function isInsideGeofence(
  point: Coordinates,
  center: Coordinates,
  radiusMeters: number
): boolean {
  if (!Number.isFinite(radiusMeters) || radiusMeters < 0) {
    throw new RangeError(`Invalid geofence radiusMeters: ${radiusMeters}`);
  }
  return calculateHaversineDistanceMeters(point, center) <= radiusMeters;
}

/**
 * Evaluates all disaster zones against the user's current position and returns
 * geofence status sorted by proximity to boundary (inside zones first).
 */
export function evaluateDisasterGeofences(
  userLocation: Coordinates,
  zones: readonly DisasterZone[]
): GeofenceAlert[] {
  return zones
    .map((zone) => {
      const distanceFromCenterMeters = calculateHaversineDistanceMeters(
        userLocation,
        zone.center
      );
      const isInside = distanceFromCenterMeters <= zone.radiusMeters;
      const distanceToBoundaryMeters = Math.max(
        0,
        distanceFromCenterMeters - zone.radiusMeters
      );
      return {
        zone,
        distanceFromCenterMeters,
        isInside,
        distanceToBoundaryMeters,
      };
    })
    .sort((a, b) => {
      if (a.isInside !== b.isInside) {
        return a.isInside ? -1 : 1;
      }
      return a.distanceToBoundaryMeters - b.distanceToBoundaryMeters;
    });
}

/**
 * Computes Haversine distances for every report relative to the user location
 * and returns a new array sorted from nearest to farthest without mutating inputs.
 */
export function enrichAndSortReportsByDistance(
  userLocation: Coordinates | null,
  reports: readonly CivicReport[]
): ReportWithDistance[] {
  const enriched = reports.map((report) => ({
    ...report,
    distanceMeters: userLocation
      ? calculateHaversineDistanceMeters(userLocation, report.coordinate)
      : null,
  }));

  if (!userLocation) {
    return enriched;
  }

  return enriched.sort(
    (a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity)
  );
}

/**
 * Determines adaptive `distanceInterval` and `timeInterval` for `expo-location`
 * to balance 60 FPS battery efficiency with spatial precision.
 */
export function computeAdaptiveTrackingProfile(
  speedMps: number | null,
  isEmergencyMode: boolean
): AdaptiveTrackingConfig {
  if (isEmergencyMode) {
    return {
      mode: 'emergency',
      distanceInterval: 3,
      timeInterval: 2000,
      label: 'Darurat (3 m)',
    };
  }

  if (speedMps === null || !Number.isFinite(speedMps) || speedMps < 0.6) {
    return {
      mode: 'stationary',
      distanceInterval: 25,
      timeInterval: 10000,
      label: 'Diam / Hemat Daya (25 m)',
    };
  }

  if (speedMps < 3.0) {
    return {
      mode: 'walking',
      distanceInterval: 10,
      timeInterval: 4000,
      label: 'Berjalan (10 m)',
    };
  }

  return {
    mode: 'transit',
    distanceInterval: 5,
    timeInterval: 2500,
    label: 'Berkendara (5 m)',
  };
}
