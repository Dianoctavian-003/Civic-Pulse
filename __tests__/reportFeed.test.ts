import { parseCommunityReportRow } from '../src/services/reportFeed';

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
});
