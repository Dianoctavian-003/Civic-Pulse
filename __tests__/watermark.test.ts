import { formatWatermark } from '../src/utils/watermark';

describe('formatWatermark', () => {
  it('formats local date/time, coordinates, and available location lines', () => {
    const timestamp = new Date(2025, 3, 9, 7, 5, 3).getTime();

    expect(
      formatWatermark(
        { latitude: -7.8123456, longitude: 110.3219876 },
        timestamp,
        'Jalan Malioboro\nKecamatan Gondokusuman'
      )
    ).toBe(
      '09/04/2025 07:05:03\nGPS: -7.812346, 110.321988\nJalan Malioboro\nKecamatan Gondokusuman\n© OpenStreetMap contributors'
    );
  });

  it('omits unavailable location lines', () => {
    const timestamp = new Date(2025, 3, 9, 7, 5, 3).getTime();

    expect(
      formatWatermark(
        { latitude: -7.8123456, longitude: 110.3219876 },
        timestamp
      )
    ).toBe('09/04/2025 07:05:03\nGPS: -7.812346, 110.321988');
  });

  it('normalizes repeated location prefixes before rendering the watermark', () => {
    const timestamp = new Date(2025, 3, 9, 7, 5, 3).getTime();

    expect(
      formatWatermark(
        { latitude: -7.8123456, longitude: 110.3219876 },
        timestamp,
        'Jalan Jalan Durian\nKota/Kabupaten Kabupaten Malang'
      )
    ).toBe(
      '09/04/2025 07:05:03\nGPS: -7.812346, 110.321988\nJalan Durian\nKabupaten Malang\n© OpenStreetMap contributors'
    );
  });

  it('rejects out-of-range coordinates and invalid timestamps', () => {
    expect(() =>
      formatWatermark({ latitude: 91, longitude: 0 }, Date.now())
    ).toThrow(RangeError);
    expect(() =>
      formatWatermark({ latitude: 0, longitude: 0 }, Number.NaN)
    ).toThrow(RangeError);
  });
});
