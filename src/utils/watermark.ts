import { Coordinates } from '../types/civic';
import { normalizeLocationNameLine } from './locationName';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatWatermark(
  coordinates: Coordinates,
  timestamp: number,
  locationName?: string | null
): string {
  if (
    !Number.isFinite(coordinates.latitude) ||
    coordinates.latitude < -90 ||
    coordinates.latitude > 90 ||
    !Number.isFinite(coordinates.longitude) ||
    coordinates.longitude < -180 ||
    coordinates.longitude > 180
  ) {
    throw new RangeError('Watermark coordinates are invalid.');
  }

  const date = new Date(timestamp);
  if (!Number.isFinite(timestamp) || Number.isNaN(date.getTime())) {
    throw new RangeError('Watermark timestamp is invalid.');
  }

  const dateText = `${pad2(date.getDate())}/${pad2(
    date.getMonth() + 1
  )}/${date.getFullYear()}`;
  const timeText = `${pad2(date.getHours())}:${pad2(
    date.getMinutes()
  )}:${pad2(date.getSeconds())}`;
  const locationLines = (locationName ?? '')
    .split(/\r?\n/)
    .map(normalizeLocationNameLine)
    .map((line) => line.slice(0, 100))
    .filter(Boolean)
    .slice(0, 4);

  return [
    `${dateText} ${timeText}`,
    `GPS: ${coordinates.latitude.toFixed(6)}, ${coordinates.longitude.toFixed(6)}`,
    ...locationLines,
    ...(locationLines.length > 0
      ? ['© OpenStreetMap contributors']
      : []),
  ].join('\n');
}
