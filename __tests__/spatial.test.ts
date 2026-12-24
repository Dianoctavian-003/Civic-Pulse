import {
  buildSimulatedScenarioAround,
  DEFAULT_MAP_CENTER,
  INITIAL_CIVIC_REPORTS,
  INITIAL_DISASTER_ZONES,
} from '../src/data/mockCivicData';
import {
  calculateHaversineDistanceMeters,
  computeAdaptiveTrackingProfile,
  EARTH_RADIUS_METERS,
  enrichAndSortReportsByDistance,
  evaluateDisasterGeofences,
  formatDistance,
  isInsideGeofence,
} from '../src/utils/spatial';

describe('spatial utilities', () => {
  describe('calculateHaversineDistanceMeters', () => {
    it('returns 0 when origin and target are identical', () => {
      expect(
        calculateHaversineDistanceMeters(DEFAULT_MAP_CENTER, DEFAULT_MAP_CENTER)
      ).toBe(0);
    });

    it('computes accurate great-circle distance between Yogyakarta and Jakarta', () => {
      const yogyakarta = { latitude: -7.8104, longitude: 110.3219 };
      const jakartaMonas = { latitude: -6.1754, longitude: 106.8272 };

      const distance = calculateHaversineDistanceMeters(yogyakarta, jakartaMonas);

      // Expected distance ~426.3 km
      expect(distance).toBeGreaterThan(425_000);
      expect(distance).toBeLessThan(428_000);
    });

    it('handles antipodal coordinates without returning NaN', () => {
      const distance = calculateHaversineDistanceMeters(
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: 180 }
      );

      expect(distance).toBeCloseTo(Math.PI * EARTH_RADIUS_METERS, 3);
    });

    it('handles crossing the antimeridian (±180 longitude)', () => {
      const distance = calculateHaversineDistanceMeters(
        { latitude: 0, longitude: 179 },
        { latitude: 0, longitude: -179 }
      );

      const expectedTwoDegreesMeters =
        EARTH_RADIUS_METERS * ((2 * Math.PI) / 180);
      expect(distance).toBeCloseTo(expectedTwoDegreesMeters, 1);
    });

    it('throws RangeError for invalid origin or target coordinates', () => {
      expect(() =>
        calculateHaversineDistanceMeters(
          { latitude: 91, longitude: 110 },
          DEFAULT_MAP_CENTER
        )
      ).toThrow(RangeError);

      expect(() =>
        calculateHaversineDistanceMeters(DEFAULT_MAP_CENTER, {
          latitude: -7.8,
          longitude: -181,
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateHaversineDistanceMeters(
          { latitude: Number.NaN, longitude: 110 },
          DEFAULT_MAP_CENTER
        )
      ).toThrow(RangeError);

      expect(() =>
        calculateHaversineDistanceMeters(DEFAULT_MAP_CENTER, {
          latitude: -7.8,
          longitude: Number.POSITIVE_INFINITY,
        })
      ).toThrow(RangeError);
    });
  });

  describe('formatDistance', () => {
    it('returns fallback label for null or non-finite values', () => {
      expect(formatDistance(null)).toBe('Jarak belum tersedia');
      expect(formatDistance(Number.NaN)).toBe('Jarak belum tersedia');
      expect(formatDistance(Number.POSITIVE_INFINITY)).toBe('Jarak belum tersedia');
    });

    it('formats distances under 1000 m in rounded meters', () => {
      expect(formatDistance(0)).toBe('0 m');
      expect(formatDistance(149.6)).toBe('150 m');
      expect(formatDistance(999.4)).toBe('999 m');
    });

    it('formats distances >= 1000 m in kilometers with 2 decimal places', () => {
      expect(formatDistance(1000)).toBe('1.00 km');
      expect(formatDistance(1250)).toBe('1.25 km');
      expect(formatDistance(15432.1)).toBe('15.43 km');
    });
  });

  describe('isInsideGeofence', () => {
    const center = { latitude: -7.8124, longitude: 110.326 };

    it('returns true when point is inside or on the boundary', () => {
      expect(isInsideGeofence(center, center, 0)).toBe(true);
      expect(
        isInsideGeofence({ latitude: -7.8128, longitude: 110.3262 }, center, 450)
      ).toBe(true);
    });

    it('returns false when point is outside the radius', () => {
      expect(
        isInsideGeofence({ latitude: -7.82, longitude: 110.34 }, center, 450)
      ).toBe(false);
    });

    it('throws RangeError for negative or non-finite radiusMeters', () => {
      expect(() => isInsideGeofence(center, center, -1)).toThrow(RangeError);
      expect(() => isInsideGeofence(center, center, Number.NaN)).toThrow(RangeError);
      expect(() =>
        isInsideGeofence(center, center, Number.POSITIVE_INFINITY)
      ).toThrow(RangeError);
    });
  });

  describe('evaluateDisasterGeofences', () => {
    it('returns empty array when zones is empty', () => {
      expect(evaluateDisasterGeofences(DEFAULT_MAP_CENTER, [])).toEqual([]);
    });

    it('places inside zones first and sorts by distanceToBoundaryMeters ascending', () => {
      const userInsideWinongo = { latitude: -7.8124, longitude: 110.326 };
      const alerts = evaluateDisasterGeofences(
        userInsideWinongo,
        INITIAL_DISASTER_ZONES
      );

      expect(alerts).toHaveLength(INITIAL_DISASTER_ZONES.length);
      expect(alerts[0].zone.id).toBe('zone-flood-01');
      expect(alerts[0].isInside).toBe(true);
      expect(alerts[0].distanceToBoundaryMeters).toBe(0);

      for (let i = 1; i < alerts.length; i += 1) {
        if (alerts[i - 1].isInside === alerts[i].isInside) {
          expect(alerts[i - 1].distanceToBoundaryMeters).toBeLessThanOrEqual(
            alerts[i].distanceToBoundaryMeters
          );
        }
      }
    });
  });

  describe('enrichAndSortReportsByDistance', () => {
    it('keeps distanceMeters as null and preserves order when userLocation is null', () => {
      const result = enrichAndSortReportsByDistance(null, INITIAL_CIVIC_REPORTS);

      expect(result).toHaveLength(INITIAL_CIVIC_REPORTS.length);
      expect(result.every((item) => item.distanceMeters === null)).toBe(true);
      expect(result.map((item) => item.id)).toEqual(
        INITIAL_CIVIC_REPORTS.map((item) => item.id)
      );
    });

    it('sorts reports nearest-to-farthest without mutating original array', () => {
      const snapshotIds = INITIAL_CIVIC_REPORTS.map((item) => item.id);
      const nearFloodingReport = { latitude: -7.8126, longitude: 110.3264 };

      const result = enrichAndSortReportsByDistance(
        nearFloodingReport,
        INITIAL_CIVIC_REPORTS
      );

      expect(result[0].id).toBe('rep-002');
      expect(result[0].distanceMeters).toBe(0);
      for (let i = 1; i < result.length; i += 1) {
        expect(result[i - 1].distanceMeters!).toBeLessThanOrEqual(
          result[i].distanceMeters!
        );
      }
      expect(INITIAL_CIVIC_REPORTS.map((item) => item.id)).toEqual(snapshotIds);
    });
  });

  describe('computeAdaptiveTrackingProfile', () => {
    it('always returns emergency profile when isEmergencyMode is true', () => {
      expect(computeAdaptiveTrackingProfile(null, true)).toEqual({
        mode: 'emergency',
        distanceInterval: 3,
        timeInterval: 2000,
        label: 'Darurat (3 m)',
      });
      expect(computeAdaptiveTrackingProfile(12, true).mode).toBe('emergency');
    });

    it('returns stationary profile for null, non-finite, or < 0.6 m/s speed', () => {
      expect(computeAdaptiveTrackingProfile(null, false).mode).toBe('stationary');
      expect(computeAdaptiveTrackingProfile(Number.NaN, false).mode).toBe(
        'stationary'
      );
      expect(computeAdaptiveTrackingProfile(-1, false).mode).toBe('stationary');
      expect(computeAdaptiveTrackingProfile(0.59, false)).toEqual({
        mode: 'stationary',
        distanceInterval: 25,
        timeInterval: 10000,
        label: 'Diam / Hemat Daya (25 m)',
      });
    });

    it('returns walking profile for speed in [0.6, 3.0)', () => {
      expect(computeAdaptiveTrackingProfile(0.6, false)).toEqual({
        mode: 'walking',
        distanceInterval: 10,
        timeInterval: 4000,
        label: 'Berjalan (10 m)',
      });
      expect(computeAdaptiveTrackingProfile(2.99, false).mode).toBe('walking');
    });

    it('returns transit profile for speed >= 3.0 m/s', () => {
      expect(computeAdaptiveTrackingProfile(3.0, false)).toEqual({
        mode: 'transit',
        distanceInterval: 5,
        timeInterval: 2500,
        label: 'Berkendara (5 m)',
      });
      expect(computeAdaptiveTrackingProfile(15, false).mode).toBe('transit');
    });
  });

  describe('buildSimulatedScenarioAround', () => {
    it('generates localized reports and zones relative to center coordinates', () => {
      const center = { latitude: -6.2, longitude: 106.8 };
      const scenario = buildSimulatedScenarioAround(center);

      expect(scenario.reports).toHaveLength(3);
      expect(scenario.zones).toHaveLength(2);
      expect(scenario.reports[0].id).toBe('sim-rep-001');
      expect(scenario.zones[0].id).toBe('sim-zone-01');

      const distToFirstZone = calculateHaversineDistanceMeters(
        center,
        scenario.zones[0].center
      );
      expect(distToFirstZone).toBeLessThan(scenario.zones[0].radiusMeters);
    });
  });

  describe('mock civic data coverage', () => {
    it('preserves Yogyakarta data and includes clearly labeled Kota Malang mock records', () => {
      expect(INITIAL_CIVIC_REPORTS.some((r) => r.id === 'rep-001')).toBe(true);
      expect(INITIAL_DISASTER_ZONES.some((z) => z.id === 'zone-flood-01')).toBe(
        true
      );

      const malangReports = INITIAL_CIVIC_REPORTS.filter((r) =>
        r.id.startsWith('mlg-rep-')
      );
      const malangZones = INITIAL_DISASTER_ZONES.filter((z) =>
        z.id.startsWith('mlg-zone-')
      );

      expect(malangReports.length).toBeGreaterThanOrEqual(3);
      expect(malangZones.length).toBeGreaterThanOrEqual(2);
      expect(
        malangReports.every((r) => r.title.includes('[Mock Malang]'))
      ).toBe(true);
      expect(malangZones.every((z) => z.name.includes('[Mock Malang]'))).toBe(
        true
      );
    });
  });
});
