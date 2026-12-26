import type { Coordinates } from '../types/civic';
import { formatLocationNamePart } from '../utils/locationName';
import { calculateHaversineDistanceMeters } from '../utils/spatial';

const NOMINATIM_REVERSE_URL =
  'https://nominatim.openstreetmap.org/reverse';
const NOMINATIM_USER_AGENT =
  'Civic Pulse/1.0 (mobile report reverse geocoding)';
const REQUEST_INTERVAL_MS = 1_100;
const REQUEST_TIMEOUT_MS = 3_000;
const CACHE_RADIUS_METERS = 75;
const CACHE_LIMIT = 100;

export type LocationLookupStatus =
  | 'searching'
  | 'found'
  | 'offline'
  | 'timeout'
  | 'unavailable';

export interface LocationLookupResult {
  status: Exclude<LocationLookupStatus, 'searching'>;
  locationName: string | null;
  message: string;
}

interface LocationCacheEntry {
  coordinate: Coordinates;
  locationName: string;
}

const REQUEST_TIMEOUT = Symbol('request-timeout');

function isValidCoordinate(coordinate: Coordinates): boolean {
  return (
    Number.isFinite(coordinate.latitude) &&
    coordinate.latitude >= -90 &&
    coordinate.latitude <= 90 &&
    Number.isFinite(coordinate.longitude) &&
    coordinate.longitude >= -180 &&
    coordinate.longitude <= 180
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function addressPart(
  address: Record<string, unknown>,
  keys: string[]
): string | null {
  for (const key of keys) {
    const value = address[key];
    if (typeof value === 'string' && value.trim()) {
      return value.trim().slice(0, 100);
    }
  }
  return null;
}

function uniqueLines(lines: (string | null)[]): string[] {
  const seen = new Set<string>();
  return lines.filter((line): line is string => {
    if (!line) {
      return false;
    }
    const normalized = line.toLocaleLowerCase();
    if (seen.has(normalized)) {
      return false;
    }
    seen.add(normalized);
    return true;
  });
}

function parseLocationName(payload: unknown): string | null {
  if (!isRecord(payload) || !isRecord(payload.address)) {
    return null;
  }

  const address = payload.address;
  const road = addressPart(address, [
    'road',
    'pedestrian',
    'residential',
    'footway',
    'path',
  ]);
  const locality = road
    ? formatLocationNamePart(road, 'street')
    : addressPart(address, [
        'village',
        'suburb',
        'hamlet',
        'neighbourhood',
        'quarter',
        'locality',
      ]);
  const district = addressPart(address, [
    'city_district',
    'district',
    'subdistrict',
  ]);
  const cityOrRegency = addressPart(address, [
    'city',
    'town',
    'municipality',
    'regency',
    'county',
    'state_district',
  ]);
  const province = addressPart(address, ['state', 'province']);

  const locationLines = uniqueLines([
    locality
      ? road
        ? locality
        : formatLocationNamePart(locality, 'locality')
      : null,
    district ? formatLocationNamePart(district, 'district') : null,
    cityOrRegency ? formatLocationNamePart(cityOrRegency, 'city') : null,
    province ? formatLocationNamePart(province, 'province') : null,
  ]);

  return locationLines.length > 0 ? locationLines.join('\n') : null;
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export function createReverseGeocoder(fetcher?: typeof fetch) {
  const cache: LocationCacheEntry[] = [];
  let lastRequestAt = Number.NEGATIVE_INFINITY;
  let requestQueue: Promise<void> = Promise.resolve();

  async function reserveRequestSlot(signal: AbortSignal): Promise<void> {
    const reservation = requestQueue.then(async () => {
      const waitMs = Math.max(
        0,
        REQUEST_INTERVAL_MS - (Date.now() - lastRequestAt)
      );
      if (waitMs > 0) {
        await wait(waitMs);
      }
      if (signal.aborted) {
        throw REQUEST_TIMEOUT;
      }
      lastRequestAt = Date.now();
    });
    requestQueue = reservation.then(
      () => undefined,
      () => undefined
    );
    await reservation;
  }

  return async function lookupLocationName(
    coordinate: Coordinates
  ): Promise<LocationLookupResult> {
    if (!isValidCoordinate(coordinate)) {
      return {
        status: 'unavailable',
        locationName: null,
        message:
          'Koordinat tidak valid. Foto tetap memakai tanggal, waktu, dan koordinat.',
      };
    }

    const cached = cache.find(
      (entry) =>
        calculateHaversineDistanceMeters(entry.coordinate, coordinate) <=
        CACHE_RADIUS_METERS
    );
    if (cached) {
      return {
        status: 'found',
        locationName: cached.locationName,
        message: 'Nama lokasi ditemukan dari cache OpenStreetMap.',
      };
    }

    const controller = new AbortController();
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        reject(REQUEST_TIMEOUT);
      }, REQUEST_TIMEOUT_MS);
    });

    try {
      const result = await Promise.race([
        (async (): Promise<LocationLookupResult> => {
          await reserveRequestSlot(controller.signal);
          const requestFetch = fetcher ?? globalThis.fetch;
          const url = new URL(NOMINATIM_REVERSE_URL);
          url.searchParams.set('format', 'jsonv2');
          url.searchParams.set('addressdetails', '1');
          url.searchParams.set('zoom', '18');
          url.searchParams.set('lat', String(coordinate.latitude));
          url.searchParams.set('lon', String(coordinate.longitude));

          const response = await requestFetch(url.toString(), {
            headers: {
              Accept: 'application/json',
              'Accept-Language': 'id',
              'User-Agent': NOMINATIM_USER_AGENT,
            },
            signal: controller.signal,
          });
          if (!response.ok) {
            return {
              status: 'unavailable',
              locationName: null,
              message:
                'Layanan geocoding tidak tersedia. Foto tetap memakai tanggal, waktu, dan koordinat.',
            };
          }

          const locationName = parseLocationName(await response.json());
          if (!locationName) {
            return {
              status: 'unavailable',
              locationName: null,
              message:
                'Nama lokasi tidak ditemukan. Foto tetap memakai tanggal, waktu, dan koordinat.',
            };
          }

          cache.push({ coordinate, locationName });
          if (cache.length > CACHE_LIMIT) {
            cache.shift();
          }
          return {
            status: 'found',
            locationName,
            message: 'Nama lokasi ditemukan dari OpenStreetMap.',
          };
        })(),
        timeout,
      ]);
      return result;
    } catch (error) {
      if (error === REQUEST_TIMEOUT || controller.signal.aborted) {
        return {
          status: 'timeout',
          locationName: null,
          message:
            'Pencarian nama lokasi melewati 3 detik. Foto tetap memakai tanggal, waktu, dan koordinat.',
        };
      }
      if (error instanceof TypeError) {
        return {
          status: 'offline',
          locationName: null,
          message:
            'Offline atau layanan geocoding gagal dihubungi. Foto tetap memakai tanggal, waktu, dan koordinat.',
        };
      }
      console.error('Unable to parse the reverse-geocoding response.', error);
      return {
        status: 'unavailable',
        locationName: null,
        message:
          'Nama lokasi tidak tersedia. Foto tetap memakai tanggal, waktu, dan koordinat.',
      };
    } finally {
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId);
      }
    }
  };
}

export const lookupLocationName = createReverseGeocoder();
