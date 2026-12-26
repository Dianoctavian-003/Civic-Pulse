export type LocationNamePart =
  | 'street'
  | 'locality'
  | 'district'
  | 'city'
  | 'province';

const PREFIXES: Record<LocationNamePart, RegExp> = {
  street: /^(?:jalan|jl\.?|jln\.?)(?:\s+|$)/i,
  locality: /^(?:desa\/kelurahan|desa|kelurahan|kampung|kp\.?)(?:\s+|$)/i,
  district: /^(?:kecamatan)(?:\s+|$)/i,
  city: /^(?:kota\/kabupaten|kota administrasi|kabupaten|kota)(?:\s+|$)/i,
  province: /^(?:provinsi)(?:\s+|$)/i,
};

const DEFAULT_PREFIXES: Record<LocationNamePart, string> = {
  street: 'Jalan',
  locality: 'Desa/Kelurahan',
  district: 'Kecamatan',
  city: 'Kota/Kabupaten',
  province: 'Provinsi',
};

function collapseRepeatedPrefix(value: string, prefix: RegExp): string {
  let remainder = value.trim();
  let preferredPrefix: string | null = null;
  let prefixCount = 0;

  while (true) {
    const match = remainder.match(prefix);
    if (!match) {
      break;
    }

    const currentPrefix = match[0].trim();
    if (
      preferredPrefix === null ||
      preferredPrefix.toLocaleLowerCase() === 'kota/kabupaten'
    ) {
      preferredPrefix = currentPrefix;
    }
    prefixCount += 1;
    remainder = remainder.slice(match[0].length).trim();
  }

  if (prefixCount < 2 || preferredPrefix === null) {
    return value.trim();
  }
  return remainder ? `${preferredPrefix} ${remainder}` : preferredPrefix;
}

export function formatLocationNamePart(
  value: string,
  part: LocationNamePart
): string {
  const trimmed = value.trim();
  const normalized = collapseRepeatedPrefix(trimmed, PREFIXES[part]);
  return PREFIXES[part].test(normalized)
    ? normalized
    : `${DEFAULT_PREFIXES[part]} ${normalized}`;
}

export function normalizeLocationNameLine(line: string): string {
  const trimmed = line.trim();
  for (const part of Object.keys(PREFIXES) as LocationNamePart[]) {
    if (PREFIXES[part].test(trimmed)) {
      return collapseRepeatedPrefix(trimmed, PREFIXES[part]);
    }
  }
  return trimmed;
}
