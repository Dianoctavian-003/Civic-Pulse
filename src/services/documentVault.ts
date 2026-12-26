import { Directory, File, Paths } from 'expo-file-system';

export interface VaultPhoto {
  name: string;
  uri: string;
  size: number | null;
}

export type VaultDocumentType = 'image' | 'pdf';

export interface VaultDocument extends VaultPhoto {
  type: VaultDocumentType;
  modifiedAt: number | null;
}

const VAULT_DIRECTORY_NAME = 'vault';
const REPORT_FILE_PREFIX = 'report-';
export const MAX_VAULT_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const MIN_WATERMARKED_PHOTO_SIZE_BYTES = 32 * 1024;
const IMAGE_EXTENSIONS = new Set([
  'bmp',
  'gif',
  'heic',
  'heif',
  'jpeg',
  'jpg',
  'png',
  'webp',
]);

function getVaultDocumentType(fileName: string): VaultDocumentType | null {
  const extension = fileName.split('.').pop()?.toLowerCase();
  if (extension === 'pdf') {
    return 'pdf';
  }
  return extension && IMAGE_EXTENSIONS.has(extension) ? 'image' : null;
}

export function sanitizeVaultFileName(originalName: string): string {
  const baseName = originalName.trim().replace(/\\/g, '/').split('/').pop() ?? '';
  const extensionMatch = baseName.match(/\.([a-zA-Z0-9]+)$/);
  const extension = extensionMatch?.[1].toLowerCase();
  if (!extension || !getVaultDocumentType(`file.${extension}`)) {
    throw new Error('Jenis berkas tidak didukung. Pilih PDF atau gambar.');
  }

  const rawStem = baseName.slice(0, -(extension.length + 1));
  const stem = rawStem
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/[-_]{2,}/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 80);

  return `${stem || 'berkas'}.${extension}`;
}

function getUniqueVaultFileName(directory: Directory, safeName: string): string {
  const extensionIndex = safeName.lastIndexOf('.');
  const stem = safeName.slice(0, extensionIndex);
  const extension = safeName.slice(extensionIndex);
  let suffix = 0;
  let candidate = safeName;

  while (new File(directory, candidate).exists) {
    suffix += 1;
    if (suffix > 1000) {
      throw new Error('Nama berkas tidak tersedia di Document Vault.');
    }
    candidate = `${stem}-${suffix}${extension}`;
  }

  return candidate;
}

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

export function validateWatermarkedPhotoCapture(uri: string): void {
  if (!uri.startsWith('file://')) {
    throw new Error(
      'Hasil foto ber-watermark tidak dapat dibaca. Ambil foto kembali.'
    );
  }

  const capture = new File(uri);
  if (!capture.exists || capture.size === null) {
    throw new Error(
      'Hasil foto ber-watermark tidak dapat diverifikasi. Ambil foto kembali.'
    );
  }
  if (capture.size < MIN_WATERMARKED_PHOTO_SIZE_BYTES) {
    throw new Error(
      'Hasil foto ber-watermark kosong atau terlalu kecil. Ambil foto kembali.'
    );
  }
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

export async function listVaultDocuments(): Promise<VaultDocument[]> {
  const directory = getVaultDirectory();
  if (!directory.exists) {
    return [];
  }

  const documents: VaultDocument[] = [];
  directory.list().forEach((item) => {
    if (!(item instanceof File)) {
      return;
    }

    const type = getVaultDocumentType(item.name);
    if (!type) {
      return;
    }

    documents.push({
      name: item.name,
      uri: item.uri,
      size: item.size ?? null,
      type,
      modifiedAt: item.modificationTime ?? item.creationTime ?? null,
    });
  });

  return documents.sort((left, right) => {
    if (left.modifiedAt === null && right.modifiedAt === null) {
      return right.name.localeCompare(left.name);
    }
    if (left.modifiedAt === null) {
      return 1;
    }
    if (right.modifiedAt === null) {
      return -1;
    }
    return right.modifiedAt - left.modifiedAt;
  });
}

export async function importVaultDocument(
  sourceUri: string,
  originalName: string,
  mimeType?: string,
  reportedSize?: number
): Promise<VaultDocument> {
  if (!sourceUri.startsWith('file://')) {
    throw new Error('Berkas tidak dapat dibaca dari penyimpanan perangkat.');
  }

  const safeName = sanitizeVaultFileName(originalName);
  const type = getVaultDocumentType(safeName);
  if (!type) {
    throw new Error('Jenis berkas tidak didukung. Pilih PDF atau gambar.');
  }

  const normalizedMimeType = mimeType?.split(';')[0].trim().toLowerCase();
  if (
    normalizedMimeType &&
    normalizedMimeType !== 'application/octet-stream' &&
    (type === 'pdf'
      ? normalizedMimeType !== 'application/pdf'
      : !normalizedMimeType.startsWith('image/'))
  ) {
    throw new Error('Tipe berkas tidak sesuai dengan nama berkas.');
  }

  const source = new File(sourceUri);
  if (!source.exists) {
    throw new Error('Berkas sumber tidak ditemukan atau tidak dapat dibaca.');
  }
  const sourceSize = source.size ?? reportedSize ?? null;
  if (
    sourceSize === null ||
    !Number.isFinite(sourceSize) ||
    sourceSize < 0
  ) {
    throw new Error('Ukuran berkas tidak dapat diverifikasi.');
  }
  if (sourceSize > MAX_VAULT_FILE_SIZE_BYTES) {
    throw new Error('Ukuran berkas melebihi batas 10 MB.');
  }

  const directory = ensureVaultDirectory();
  const destinationName = getUniqueVaultFileName(directory, safeName);
  const destination = new File(directory, destinationName);
  await source.copy(destination);

  const copiedSize = destination.size;
  if (copiedSize === null || copiedSize > MAX_VAULT_FILE_SIZE_BYTES) {
    destination.delete();
    throw new Error(
      copiedSize === null
        ? 'Ukuran berkas salinan tidak dapat diverifikasi.'
        : 'Ukuran berkas melebihi batas 10 MB.'
    );
  }

  return {
    name: destination.name,
    uri: destination.uri,
    size: copiedSize,
    type,
    modifiedAt:
      destination.modificationTime ?? destination.creationTime ?? Date.now(),
  };
}

export async function deleteVaultDocument(fileName: string): Promise<void> {
  if (sanitizeVaultFileName(fileName) !== fileName) {
    throw new Error('Nama berkas Vault tidak valid.');
  }

  const file = new File(getVaultDirectory(), fileName);
  if (!file.exists) {
    throw new Error('Berkas tidak ditemukan di Document Vault.');
  }
  file.delete();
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
