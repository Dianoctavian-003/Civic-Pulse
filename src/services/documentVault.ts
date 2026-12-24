import { Directory, File, Paths } from 'expo-file-system';

export interface VaultPhoto {
  name: string;
  uri: string;
  size: number | null;
}

const VAULT_DIRECTORY_NAME = 'vault';
const REPORT_FILE_PREFIX = 'report-';

function getVaultDirectory(): Directory {
  return new Directory(Paths.document, VAULT_DIRECTORY_NAME);
}

function ensureVaultDirectory(): Directory {
  const directory = getVaultDirectory();
  if (!directory.exists) {
    directory.create({ idempotent: true, intermediates: true });
  }
  return directory;
}

function isVaultImage(file: File | Directory): file is File {
  return (
    file instanceof File &&
    file.name.startsWith(REPORT_FILE_PREFIX) &&
    /\.jpe?g$/i.test(file.name)
  );
}

export async function saveWatermarkedPhoto(
  temporaryUri: string,
  reportId: string
): Promise<string> {
  if (!temporaryUri.startsWith('file://')) {
    throw new Error('The captured photo is not a local file.');
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(reportId)) {
    throw new Error('The report identifier is invalid.');
  }

  const directory = ensureVaultDirectory();
  const destination = new File(
    directory,
    `${REPORT_FILE_PREFIX}${reportId}.jpg`
  );
  await new File(temporaryUri).move(destination);
  return destination.uri;
}

export async function listVaultPhotos(): Promise<VaultPhoto[]> {
  const directory = getVaultDirectory();
  if (!directory.exists) {
    return [];
  }

  return directory
    .list()
    .filter(isVaultImage)
    .map((file) => ({
      name: file.name,
      uri: file.uri,
      size: file.size,
    }))
    .sort((left, right) => right.name.localeCompare(left.name));
}

export async function deleteVaultPhoto(fileName: string): Promise<void> {
  if (
    !fileName.startsWith(REPORT_FILE_PREFIX) ||
    !/^[a-zA-Z0-9_-]+\.jpe?g$/i.test(fileName)
  ) {
    throw new Error('The vault photo name is invalid.');
  }

  const file = new File(getVaultDirectory(), fileName);
  if (!file.exists) {
    throw new Error('The vault photo no longer exists.');
  }
  file.delete();
}
