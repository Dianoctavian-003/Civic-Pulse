interface MockFileSystemControls {
  seedFile: (uri: string, size: number) => void;
  hasFile: (uri: string) => boolean;
  reset: () => void;
}

jest.mock('expo-file-system', () => {
  const files = new Map<string, { size: number }>();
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

    async move(destination: File) {
      const value = files.get(this.uri);
      if (!value) {
        throw new Error('Source file does not exist.');
      }
      files.set(destination.uri, value);
      files.delete(this.uri);
    }

    delete() {
      files.delete(this.uri);
    }
  }

  return {
    Directory,
    File,
    Paths: { document: 'file:///documents' },
    seedFile: (uri: string, size: number) => files.set(uri, { size }),
    hasFile: (uri: string) => files.has(uri),
    reset: () => {
      files.clear();
      directories.clear();
    },
  };
});

import {
  deleteVaultPhoto,
  listVaultPhotos,
  saveWatermarkedPhoto,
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
});
