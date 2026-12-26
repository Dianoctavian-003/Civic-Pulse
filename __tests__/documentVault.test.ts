interface MockFileSystemControls {
  seedFile: (uri: string, size: number, modifiedAt?: number) => void;
  hasFile: (uri: string) => boolean;
  reset: () => void;
}

jest.mock('expo-file-system', () => {
  const files = new Map<string, { size: number; modifiedAt: number }>();
  const directories = new Set<string>();

  class Directory {
    uri: string;
    name: string;

    constructor(parent: string | Directory, name?: string) {
      this.uri =
        typeof parent === 'string'
          ? name
            ? `${parent}/${name}`
            : parent
          : `${parent.uri}/${name}`;
      this.name = this.uri.split('/').pop() ?? '';
    }

    get exists() {
      return (
        directories.has(this.uri) ||
        [...files.keys()].some((uri) => uri.startsWith(`${this.uri}/`))
      );
    }

    create() {
      directories.add(this.uri);
    }

    list() {
      const prefix = `${this.uri}/`;
      return [
        ...[...files.entries()]
          .filter(([uri]) => uri.startsWith(prefix))
          .map(([uri]) => new File(uri)),
        ...[...directories]
          .filter((uri) => uri.startsWith(prefix))
          .map((uri) => new Directory(uri)),
      ];
    }
  }

  class File {
    uri: string;
    name: string;

    constructor(parent: string | Directory, name?: string) {
      this.uri =
        typeof parent === 'string'
          ? name
            ? `${parent}/${name}`
            : parent
          : `${parent.uri}/${name}`;
      this.name = this.uri.split('/').pop() ?? '';
    }

    get exists() {
      return files.has(this.uri);
    }

    get size() {
      return files.get(this.uri)?.size ?? null;
    }

    get modificationTime() {
      return files.get(this.uri)?.modifiedAt;
    }

    get creationTime() {
      return files.get(this.uri)?.modifiedAt;
    }

    async move(destination: File) {
      const value = files.get(this.uri);
      if (!value) {
        throw new Error('Source file does not exist.');
      }
      files.set(destination.uri, value);
      files.delete(this.uri);
    }

    async copy(destination: File) {
      const value = files.get(this.uri);
      if (!value) {
        throw new Error('Source file does not exist.');
      }
      if (files.has(destination.uri)) {
        throw new Error('Destination file already exists.');
      }
      files.set(destination.uri, { ...value });
    }

    delete() {
      files.delete(this.uri);
    }
  }

  return {
    Directory,
    File,
    Paths: { document: 'file:///documents' },
    seedFile: (uri: string, size: number, modifiedAt = 1700000000000) =>
      files.set(uri, { size, modifiedAt }),
    hasFile: (uri: string) => files.has(uri),
    reset: () => {
      files.clear();
      directories.clear();
    },
  };
});

import {
  deleteVaultDocument,
  deleteVaultPhoto,
  importVaultDocument,
  listVaultDocuments,
  listVaultPhotos,
  MAX_VAULT_FILE_SIZE_BYTES,
  sanitizeVaultFileName,
  saveWatermarkedPhoto,
  validateWatermarkedPhotoCapture,
} from '../src/services/documentVault';

const fileSystemControls = jest.requireMock(
  'expo-file-system'
) as MockFileSystemControls & { reset: () => void };

describe('documentVault', () => {
  beforeEach(() => {
    fileSystemControls.reset();
  });

  it('moves captured watermarked photos into the persistent vault directory', async () => {
    fileSystemControls.seedFile('file:///cache/captured.jpg', 2048);

    await expect(
      saveWatermarkedPhoto('file:///cache/captured.jpg', 'report-123')
    ).resolves.toBe('file:///documents/vault/report-report-123.jpg');

    expect(fileSystemControls.hasFile('file:///cache/captured.jpg')).toBe(false);
    expect(
      fileSystemControls.hasFile(
        'file:///documents/vault/report-report-123.jpg'
      )
    ).toBe(true);
  });

  it('rejects non-local photo URIs and unsafe report identifiers', async () => {
    await expect(
      saveWatermarkedPhoto('https://example.test/photo.jpg', 'report-123')
    ).rejects.toThrow('not a local file');
    await expect(
      saveWatermarkedPhoto('file:///cache/captured.jpg', '../outside')
    ).rejects.toThrow('identifier is invalid');
  });

  it('rejects tiny ViewShot results and accepts a normal-sized capture', () => {
    fileSystemControls.seedFile(
      'file:///cache/black-watermark.jpg',
      22 * 1024
    );
    fileSystemControls.seedFile(
      'file:///cache/normal-watermark.jpg',
      95 * 1024
    );

    expect(() =>
      validateWatermarkedPhotoCapture('file:///cache/black-watermark.jpg')
    ).toThrow(/kosong atau terlalu kecil/);
    expect(() =>
      validateWatermarkedPhotoCapture('file:///cache/normal-watermark.jpg')
    ).not.toThrow();
  });

  it('lists only report JPEGs in newest-first order', async () => {
    fileSystemControls.seedFile(
      'file:///documents/vault/report-20250409.jpg',
      1024
    );
    fileSystemControls.seedFile(
      'file:///documents/vault/report-20250410.jpeg',
      2048
    );
    fileSystemControls.seedFile(
      'file:///documents/vault/other-photo.jpg',
      512
    );
    fileSystemControls.seedFile(
      'file:///documents/vault/report-not-an-image.png',
      512
    );

    await expect(listVaultPhotos()).resolves.toEqual([
      {
        name: 'report-20250410.jpeg',
        uri: 'file:///documents/vault/report-20250410.jpeg',
        size: 2048,
      },
      {
        name: 'report-20250409.jpg',
        uri: 'file:///documents/vault/report-20250409.jpg',
        size: 1024,
      },
    ]);
  });

  it('deletes an existing vault photo and rejects invalid or missing names', async () => {
    fileSystemControls.seedFile(
      'file:///documents/vault/report-delete-me.jpg',
      1024
    );

    await expect(deleteVaultPhoto('report-delete-me.jpg')).resolves.toBeUndefined();
    expect(
      fileSystemControls.hasFile(
        'file:///documents/vault/report-delete-me.jpg'
      )
    ).toBe(false);
    await expect(deleteVaultPhoto('../report-delete-me.jpg')).rejects.toThrow(
      'name is invalid'
    );
    await expect(deleteVaultPhoto('report-missing.jpg')).rejects.toThrow(
      'no longer exists'
    );
  });

  it('sanitizes imported names and copies accepted documents into the Vault', async () => {
    fileSystemControls.seedFile('file:///cache/source.pdf', 2048);

    const saved = await importVaultDocument(
      'file:///cache/source.pdf',
      '../../Quarterly Report.pdf',
      'application/pdf',
      2048
    );

    expect(sanitizeVaultFileName('../../Quarterly Report.pdf')).toBe(
      'Quarterly-Report.pdf'
    );
    expect(saved).toMatchObject({
      name: 'Quarterly-Report.pdf',
      uri: 'file:///documents/vault/Quarterly-Report.pdf',
      size: 2048,
      type: 'pdf',
    });
    expect(fileSystemControls.hasFile('file:///cache/source.pdf')).toBe(true);
    expect(
      fileSystemControls.hasFile(
        'file:///documents/vault/Quarterly-Report.pdf'
      )
    ).toBe(true);
    await expect(listVaultDocuments()).resolves.toMatchObject([
      { name: 'Quarterly-Report.pdf', type: 'pdf', size: 2048 },
    ]);
  });

  it('accepts supported image types and avoids overwriting same-named files', async () => {
    fileSystemControls.seedFile('file:///cache/photo.webp', 4096);
    fileSystemControls.seedFile(
      'file:///documents/vault/incident-photo.webp',
      1024
    );

    const saved = await importVaultDocument(
      'file:///cache/photo.webp',
      'incident photo.webp',
      'image/webp'
    );

    expect(saved.name).toBe('incident-photo-1.webp');
    expect(saved.type).toBe('image');
    expect(saved.size).toBe(4096);
  });

  it('rejects unsupported, mismatched, non-local, and oversized imports', async () => {
    fileSystemControls.seedFile('file:///cache/large.pdf', MAX_VAULT_FILE_SIZE_BYTES + 1);
    fileSystemControls.seedFile('file:///cache/photo.png', 1024);

    await expect(
      importVaultDocument('file:///cache/photo.png', '../outside.exe')
    ).rejects.toThrow('tidak didukung');
    await expect(
      importVaultDocument(
        'file:///cache/photo.png',
        'photo.pdf',
        'image/png'
      )
    ).rejects.toThrow('tidak sesuai');
    await expect(
      importVaultDocument('content://provider/photo.png', 'photo.png')
    ).rejects.toThrow('tidak dapat dibaca');
    await expect(
      importVaultDocument('file:///cache/large.pdf', 'large.pdf', 'application/pdf')
    ).rejects.toThrow('10 MB');
    expect(
      fileSystemControls.hasFile(
        'file:///documents/vault/large.pdf'
      )
    ).toBe(false);
  });

  it('deletes imported files by safe basename and rejects traversal', async () => {
    fileSystemControls.seedFile(
      'file:///documents/vault/attachment.png',
      512
    );

    await expect(
      deleteVaultDocument('../attachment.png')
    ).rejects.toThrow('tidak valid');
    await expect(deleteVaultDocument('attachment.png')).resolves.toBeUndefined();
    expect(
      fileSystemControls.hasFile(
        'file:///documents/vault/attachment.png'
      )
    ).toBe(false);
  });
});
