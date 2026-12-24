import { formatWatermark } from '../src/utils/watermark';

describe('formatWatermark', () => {
  it('formats coordinates and local date/time for the image watermark', () => {
    const timestamp = new Date(2025, 3, 9, 7, 5, 3).getTime();

    expect(
      formatWatermark(
        { latitude: -7.8123456, longitude: 110.3219876 },
        timestamp
      )
    ).toBe('-7.812346, 110.321988 | 09/04/2025 07:05:03');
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
