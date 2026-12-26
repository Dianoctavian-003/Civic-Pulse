import {
  createReverseGeocoder,
} from '../src/services/reverseGeocoding';
import type { Coordinates } from '../src/types/civic';
import { formatWatermark } from '../src/utils/watermark';

const coordinate: Coordinates = { latitude: -7.8, longitude: 110.3 };

function jsonResponse(body: unknown, ok = true): Response {
  return {
    ok,
    json: jest.fn().mockResolvedValue(body),
  } as unknown as Response;
}

describe('reverse geocoding', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('formats available street, district, city, and province fields', async () => {
    const fetcher = jest.fn().mockResolvedValue(
      jsonResponse({
        address: {
          road: 'Malioboro',
          city_district: 'Gondokusuman',
          city: 'Yogyakarta',
          state: 'Daerah Istimewa Yogyakarta',
        },
      })
    ) as jest.MockedFunction<typeof fetch>;
    const lookupLocationName = createReverseGeocoder(fetcher);

    const result = await lookupLocationName(coordinate);

    expect(result).toEqual({
      status: 'found',
      locationName:
        'Jalan Malioboro\nKecamatan Gondokusuman\nKota/Kabupaten Yogyakarta\nProvinsi Daerah Istimewa Yogyakarta',
      message: 'Nama lokasi ditemukan dari OpenStreetMap.',
    });
    expect(fetcher).toHaveBeenCalledWith(
      expect.stringContaining(
        'https://nominatim.openstreetmap.org/reverse?'
      ),
      expect.objectContaining({
        headers: expect.objectContaining({
          'User-Agent': expect.stringContaining('Civic Pulse'),
          'Accept-Language': 'id',
        }),
      })
    );
  });

  it('does not duplicate Indonesian place prefixes already in address fields', async () => {
    const lookupLocationName = createReverseGeocoder(
      jest.fn().mockResolvedValue(
        jsonResponse({
          address: {
            road: 'Jalan Jalan Durian',
            city_district: 'Kecamatan Lowokwaru',
            county: 'Kota/Kabupaten Kabupaten Malang',
            state: 'Provinsi Jawa Timur',
          },
        })
      ) as jest.MockedFunction<typeof fetch>
    );

    const result = await lookupLocationName(coordinate);

    expect(result.locationName).toBe(
      'Jalan Durian\nKecamatan Lowokwaru\nKabupaten Malang\nProvinsi Jawa Timur'
    );
  });

  it('skips missing address fields and uses a nearby-coordinate cache hit', async () => {
    const fetcher = jest.fn().mockResolvedValue(
      jsonResponse({
        address: { village: 'Caturtunggal', state: 'Daerah Istimewa Yogyakarta' },
      })
    ) as jest.MockedFunction<typeof fetch>;
    const lookupLocationName = createReverseGeocoder(fetcher);

    const firstResult = await lookupLocationName(coordinate);
    const cachedResult = await lookupLocationName({
      latitude: -7.8001,
      longitude: 110.3001,
    });

    expect(firstResult.locationName).toBe(
      'Desa/Kelurahan Caturtunggal\nProvinsi Daerah Istimewa Yogyakarta'
    );
    expect(cachedResult).toMatchObject({
      status: 'found',
      locationName: firstResult.locationName,
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('falls back cleanly when the response has no usable address', async () => {
    const lookupLocationName = createReverseGeocoder(
      jest.fn().mockResolvedValue(
        jsonResponse({ address: { country: 'Indonesia' } })
      ) as jest.MockedFunction<typeof fetch>
    );

    const result = await lookupLocationName(coordinate);

    expect(result).toMatchObject({
      status: 'unavailable',
      locationName: null,
    });
    expect(result.message).toContain('tanggal, waktu, dan koordinat');
  });

  it('shows an offline fallback when the network request rejects', async () => {
    const lookupLocationName = createReverseGeocoder(
      jest
        .fn()
        .mockRejectedValue(new TypeError('Network request failed')) as jest.MockedFunction<
        typeof fetch
      >
    );

    const result = await lookupLocationName(coordinate);

    expect(result).toMatchObject({
      status: 'offline',
      locationName: null,
    });
    expect(result.message).toContain('Offline');
  });

  it('times out the lookup after three seconds and keeps the fallback', async () => {
    jest.useFakeTimers();
    const fetcher = jest.fn<
      Promise<Response>,
      [input: RequestInfo | URL, init?: RequestInit]
    >(() => new Promise<Response>(() => undefined));
    const lookupLocationName = createReverseGeocoder(fetcher);
    const resultPromise = lookupLocationName(coordinate);

    await jest.advanceTimersByTimeAsync(3_000);
    const result = await resultPromise;

    expect(result).toMatchObject({
      status: 'timeout',
      locationName: null,
    });
    expect(result.message).toContain('melewati 3 detik');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('spaces Nominatim requests by at least one second', async () => {
    jest.useFakeTimers();
    const fetcher = jest
      .fn()
      .mockResolvedValue(jsonResponse({ address: { road: 'Malioboro' } })) as jest.MockedFunction<
      typeof fetch
    >;
    const lookupLocationName = createReverseGeocoder(fetcher);
    const firstRequest = lookupLocationName(coordinate);

    await jest.advanceTimersByTimeAsync(0);
    expect((await firstRequest).status).toBe('found');

    const secondRequest = lookupLocationName({
      latitude: -7.81,
      longitude: 110.31,
    });
    await jest.advanceTimersByTimeAsync(1_099);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);

    expect((await secondRequest).status).toBe('found');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('keeps date/time and coordinates in the watermark when the name is absent', () => {
    const timestamp = new Date(2025, 3, 9, 7, 5, 3).getTime();

    expect(formatWatermark(coordinate, timestamp, null)).toBe(
      '09/04/2025 07:05:03\nGPS: -7.800000, 110.300000'
    );
  });
});
