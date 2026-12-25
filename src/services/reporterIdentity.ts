import * as SecureStore from 'expo-secure-store';

export interface ReporterIdentity {
  name: string;
  phone: string;
}

const REPORTER_IDENTITY_KEY = 'civic-pulse-reporter-identity';

function isReporterIdentity(value: unknown): value is ReporterIdentity {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof value.name === 'string' &&
    'phone' in value &&
    typeof value.phone === 'string'
  );
}

export async function loadReporterIdentity(): Promise<ReporterIdentity | null> {
  const storedValue = await SecureStore.getItemAsync(REPORTER_IDENTITY_KEY);
  if (storedValue === null) {
    return null;
  }

  let parsedValue: unknown;
  try {
    parsedValue = JSON.parse(storedValue);
  } catch {
    throw new Error('Stored reporter identity is unreadable.');
  }

  if (!isReporterIdentity(parsedValue)) {
    throw new Error('Stored reporter identity has an invalid format.');
  }

  return {
    name: parsedValue.name.trim(),
    phone: parsedValue.phone.trim(),
  };
}

export async function saveReporterIdentity(
  identity: ReporterIdentity
): Promise<void> {
  const name = identity.name.trim();
  const phone = identity.phone.trim();
  if (!name || name.length > 80 || !/^[+0-9()\s-]{8,24}$/.test(phone)) {
    throw new Error('Reporter identity is invalid.');
  }

  await SecureStore.setItemAsync(
    REPORTER_IDENTITY_KEY,
    JSON.stringify({ name, phone })
  );
}

export async function deleteReporterIdentity(): Promise<void> {
  await SecureStore.deleteItemAsync(REPORTER_IDENTITY_KEY);
}
