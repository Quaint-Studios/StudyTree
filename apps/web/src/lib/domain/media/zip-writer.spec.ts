import { crc32, inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { createZipBuffer, validateZipEntryName } from '../../../../scripts/lib/zip-writer.ts';

interface ParsedZipEntry {
  readonly name: string;
  readonly method: number;
  readonly flags: number;
  readonly crc: number;
  readonly compressedSize: number;
  readonly uncompressedSize: number;
  readonly data: Buffer;
}

function parseZipBuffer(zipBytes: Uint8Array): ParsedZipEntry[] {
  const buf = Buffer.from(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  expect(buf.length).toBeGreaterThanOrEqual(22);

  const eocdOffset = buf.length - 22;
  expect(buf.readUInt32LE(eocdOffset)).toBe(0x06054b50);

  const entryCount = buf.readUInt16LE(eocdOffset + 10);
  const centralSize = buf.readUInt32LE(eocdOffset + 12);
  const centralOffset = buf.readUInt32LE(eocdOffset + 16);
  expect(centralOffset + centralSize).toBe(eocdOffset);

  const results: ParsedZipEntry[] = [];
  let cursor = centralOffset;

  for (let i = 0; i < entryCount; i += 1) {
    expect(buf.readUInt32LE(cursor)).toBe(0x02014b50);
    const flags = buf.readUInt16LE(cursor + 8);
    const method = buf.readUInt16LE(cursor + 10);
    const expectedCrc = buf.readUInt32LE(cursor + 16);
    const compressedSize = buf.readUInt32LE(cursor + 20);
    const uncompressedSize = buf.readUInt32LE(cursor + 24);
    const nameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);
    const localOffset = buf.readUInt32LE(cursor + 42);

    const centralName = buf.subarray(cursor + 46, cursor + 46 + nameLen).toString('utf8');
    cursor += 46 + nameLen + extraLen + commentLen;

    expect(buf.readUInt32LE(localOffset)).toBe(0x04034b50);
    expect(buf.readUInt16LE(localOffset + 6)).toBe(flags);
    expect(buf.readUInt16LE(localOffset + 8)).toBe(method);
    expect(buf.readUInt32LE(localOffset + 14)).toBe(expectedCrc);
    expect(buf.readUInt32LE(localOffset + 18)).toBe(compressedSize);
    expect(buf.readUInt32LE(localOffset + 22)).toBe(uncompressedSize);

    const localNameLen = buf.readUInt16LE(localOffset + 26);
    const localExtraLen = buf.readUInt16LE(localOffset + 28);
    const localName = buf
      .subarray(localOffset + 30, localOffset + 30 + localNameLen)
      .toString('utf8');
    expect(localName).toBe(centralName);

    const payloadStart = localOffset + 30 + localNameLen + localExtraLen;
    const payload = buf.subarray(payloadStart, payloadStart + compressedSize);
    const data = method === 8 ? inflateRawSync(payload) : Buffer.from(payload);

    expect(data.length).toBe(uncompressedSize);
    expect(crc32(data) >>> 0).toBe(expectedCrc);

    results.push({
      name: centralName,
      method,
      flags,
      crc: expectedCrc,
      compressedSize,
      uncompressedSize,
      data,
    });
  }

  expect(cursor).toBe(eocdOffset);
  return results;
}

describe('zip-writer', () => {
  it('writes valid PKZIP archives with DEFLATE/STORED auto-selection and exact round-trip CRC32', () => {
    const compressible = 'StudyTree open-source structured learning.\n'.repeat(64);
    const tiny = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    const empty = new Uint8Array(0);

    const archive = createZipBuffer([
      { name: 'press/README.txt', data: compressible },
      { name: 'press/brand/header.bin', data: tiny },
      { name: 'press/empty.txt', data: empty },
    ]);

    const parsed = parseZipBuffer(archive);
    expect(parsed).toHaveLength(3);

    expect(parsed[0].name).toBe('press/README.txt');
    expect(parsed[0].flags).toBe(0x0800);
    expect(parsed[0].method).toBe(8);
    expect(parsed[0].compressedSize).toBeLessThan(parsed[0].uncompressedSize);
    expect(parsed[0].data.toString('utf8')).toBe(compressible);

    expect(parsed[1].name).toBe('press/brand/header.bin');
    expect(parsed[1].method).toBe(0);
    expect(Array.from(parsed[1].data)).toEqual([0x89, 0x50, 0x4e, 0x47]);

    expect(parsed[2].name).toBe('press/empty.txt');
    expect(parsed[2].method).toBe(0);
    expect(parsed[2].data.length).toBe(0);
  });

  it('produces byte-identical archives across repeated runs when mtime is omitted', () => {
    const entries = [
      { name: 'brand/studytree-mark-light.svg', data: '<svg viewBox="0 0 36 36"></svg>' },
      { name: 'manifest.json', data: '{"schemaVersion":1}\n' },
    ];
    const first = createZipBuffer(entries);
    const second = createZipBuffer(entries);

    expect(Buffer.compare(Buffer.from(first), Buffer.from(second))).toBe(0);
  });

  it('supports empty archives with a valid End of Central Directory record', () => {
    const emptyZip = createZipBuffer([]);
    expect(emptyZip.byteLength).toBe(22);
    expect(parseZipBuffer(emptyZip)).toEqual([]);
  });

  it('rejects path traversal, absolute paths, drive prefixes, control characters, and duplicates', () => {
    const invalidNames = [
      '',
      '/',
      '/etc/passwd',
      'press/',
      'press\\file.png',
      '../secret.txt',
      'press/../secret.txt',
      'press/./file.png',
      'press//file.png',
      'C:file.png',
      'C:/file.png',
      'press/file\u0000.png',
      'press/file\n.png',
      'press/file\u007f.png',
    ];

    for (const badName of invalidNames) {
      expect(() => validateZipEntryName(badName)).toThrow(RangeError);
      expect(() => createZipBuffer([{ name: badName, data: 'x' }])).toThrow(RangeError);
    }

    expect(() =>
      createZipBuffer([
        { name: 'press/manifest.json', data: '{}' },
        { name: 'press/manifest.json', data: '{}' },
      ]),
    ).toThrow(RangeError);
  });
});
