import type { SupabaseClient } from '@supabase/supabase-js';
import {
  createConfiguredReportFeed,
  createReportFeedService,
  parseCommunityReportRow,
} from '../src/services/reportFeed';
import type { CivicReport } from '../src/types/civic';

describe('parseCommunityReportRow', () => {
  const validRow = {
    id: 'community-123',
    title: 'Jalan berlubang',
    description: 'Lubang besar di dekat persimpangan.',
    category: 'road_damage',
    severity: 'high',
    status: 'pending',
    latitude: -7.8,
    longitude: 110.3,
    reported_at: '2026-12-24T06:00:00.000Z',
  };

  it.each([
    'road_damage',
    'flooding',
    'broken_bridge',
    'fallen_tree',
    'streetlight_out',
    'drainage_clog',
    'landslide',
    'waste_accumulation',
    'facility_damage',
    'other',
  ])('accepts the supported category %s', (category) => {
    expect(parseCommunityReportRow({ ...validRow, category })).not.toBeNull();
  });

  it('accepts valid community metadata and excludes photo or identity fields', () => {
    const parsed = parseCommunityReportRow({
      ...validRow,
      photoUri: 'file:///documents/vault/private.jpg',
      reporterName: 'Nama Privat',
      reporterPhone: '08123456789',
    });

    expect(parsed).toEqual({
      id: 'community-123',
      title: 'Jalan berlubang',
      description: 'Lubang besar di dekat persimpangan.',
      category: 'road_damage',
      severity: 'high',
      status: 'pending',
      coordinate: { latitude: -7.8, longitude: 110.3 },
      reportedAt: '2026-12-24T06:00:00.000Z',
    });
    expect(parsed).not.toHaveProperty('photoUri');
    expect(parsed).not.toHaveProperty('reporterName');
    expect(parsed).not.toHaveProperty('reporterPhone');
  });

  it.each([
    { ...validRow, latitude: 91 },
    { ...validRow, longitude: Number.NaN },
    { ...validRow, description: '  ' },
    { ...validRow, category: 'unknown' },
    { ...validRow, reported_at: 'not-a-date' },
  ])('rejects invalid feed rows', (row) => {
    expect(parseCommunityReportRow(row)).toBeNull();
  });

  it('publishes only community metadata, never local location names or photos', async () => {
    const insert = jest.fn().mockResolvedValue({ error: null });
    const client = {
      from: jest.fn().mockReturnValue({ insert }),
    } as unknown as SupabaseClient;
    const service = createReportFeedService(client);
    const report: CivicReport = {
      id: 'user-report-local-location',
      title: 'Jalan Berlubang',
      description: 'Aspal rusak.',
      category: 'road_damage',
      severity: 'low',
      status: 'pending',
      coordinate: { latitude: -7.8, longitude: 110.3 },
      address: '-7.80000, 110.30000',
      locationName: 'Jalan Malioboro\nKecamatan Gondokusuman',
      reportedAt: '2026-12-24T06:00:00.000Z',
      reporterName: 'Warga Lokal',
      upvotes: 0,
      photoUri: 'file:///documents/vault/private-report.jpg',
    };

    await service.publishReport(report);

    expect(client.from).toHaveBeenCalledWith('reports');
    expect(insert).toHaveBeenCalledWith({
      id: report.id,
      title: report.title,
      description: report.description,
      category: report.category,
      severity: report.severity,
      status: report.status,
      latitude: report.coordinate.latitude,
      longitude: report.coordinate.longitude,
      reported_at: report.reportedAt,
    });
  });

  describe('createConfiguredReportFeed', () => {
    it('reads the public Supabase URL and publishable key environment variables', () => {
      const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
      const originalKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      process.env.EXPO_PUBLIC_SUPABASE_URL =
        'https://civic-pulse.invalid';
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY =
        'test-publishable-key';

      try {
        expect(createConfiguredReportFeed()).not.toBeNull();
      } finally {
        if (originalUrl === undefined) {
          delete process.env.EXPO_PUBLIC_SUPABASE_URL;
        } else {
          process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
        }
        if (originalKey === undefined) {
          delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
        } else {
          process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = originalKey;
        }
      }
    });
  });
});
