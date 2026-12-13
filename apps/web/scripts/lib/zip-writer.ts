import { crc32, deflateRawSync } from 'node:zlib';

export interface ZipEntry {
  readonly name: string;
  readonly data: Uint8Array | string;
  readonly mtime?: Date;
}

const LOCAL_FILE_HEADER_SIGNATURE = 0x04034b50;
const CENTRAL_DIR_HEADER_SIGNATURE = 0x02014b50;
const END_OF_CENTRAL_DIR_SIGNATURE = 0x06054b50;
const ZIP_VERSION_20 = 20;
const ZIP_FLAG_UTF8 = 0x0800;
const ZIP_METHOD_STORE = 0;
const ZIP_METHOD_DEFLATE = 8;
const MAX_UINT16 = 0xffff;
const MAX_UINT32 = 0xffffffff;
const DEFAULT_MTIME_UTC = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));
const DRIVE_PREFIX_PATTERN = /^[A-Za-z]:/;

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

/**
 * Enforces safe relative POSIX paths for ZIP archive entries by rejecting
 * empty names, leading or trailing slashes, backslashes, drive prefixes,
 * control characters, null bytes, and dot traversal segments.
 */
export function validateZipEntryName(name: string): string {
  if (typeof name !== 'string' || name.length === 0) {
    throw new RangeError('ZIP entry name must be a non-empty string.');
  }
  if (hasControlChars(name)) {
    throw new RangeError('ZIP entry name must not contain control characters or null bytes.');
  }
  if (name.startsWith('/') || name.endsWith('/')) {
    throw new RangeError(
      'ZIP entry name must be a relative file path without leading or trailing slash.',
    );
  }
  if (name.includes('\\')) {
    throw new RangeError('ZIP entry name must use forward slashes only.');
  }
  if (DRIVE_PREFIX_PATTERN.test(name)) {
    throw new RangeError('ZIP entry name must not contain a drive prefix.');
  }

  const segments = name.split('/');
  for (const segment of segments) {
    if (segment.length === 0 || segment === '.' || segment === '..') {
      throw new RangeError(`ZIP entry name "${name}" contains an invalid or traversal segment.`);
    }
  }

  const encodedByteLength = Buffer.byteLength(name, 'utf8');
  if (encodedByteLength > MAX_UINT16) {
    throw new RangeError('ZIP entry name exceeds maximum 65535-byte length.');
  }

  return name;
}

function toDosDateTime(date: Date = DEFAULT_MTIME_UTC): {
  readonly dosTime: number;
  readonly dosDate: number;
} {
  const safeDate = Number.isNaN(date.getTime()) ? DEFAULT_MTIME_UTC : date;
  const year = Math.min(2107, Math.max(1980, safeDate.getUTCFullYear()));
  const month = safeDate.getUTCMonth() + 1;
  const day = safeDate.getUTCDate();
  const hours = safeDate.getUTCHours();
  const minutes = safeDate.getUTCMinutes();
  const seconds = Math.floor(safeDate.getUTCSeconds() / 2);

  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);

  return { dosTime, dosDate };
}

function toBuffer(data: Uint8Array | string): Buffer {
  if (typeof data === 'string') {
    return Buffer.from(data, 'utf8');
  }
  return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
}

/**
 * Builds a standard PKZIP archive buffer in memory using Node's native zlib
 * crc32 and deflateRawSync, automatically selecting DEFLATE when it shrinks
 * the payload and STORED otherwise.
 */
export function createZipBuffer(entries: readonly ZipEntry[]): Uint8Array {
  if (!Array.isArray(entries)) {
    throw new RangeError('ZIP entries must be an array.');
  }
  if (entries.length > MAX_UINT16) {
    throw new RangeError('ZIP entry count exceeds standard 65535-entry archive limit.');
  }

  const seenNames = new Set<string>();
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    const safeName = validateZipEntryName(entry.name);
    if (seenNames.has(safeName)) {
      throw new RangeError(`Duplicate ZIP entry name "${safeName}".`);
    }
    seenNames.add(safeName);

    const nameBytes = Buffer.from(safeName, 'utf8');
    const rawBytes = toBuffer(entry.data);
    if (rawBytes.length > MAX_UINT32) {
      throw new RangeError(`ZIP entry "${safeName}" exceeds 4 GiB standard archive limit.`);
    }

    const checksum = crc32(rawBytes) >>> 0;
    const deflatedBytes = rawBytes.length > 0 ? deflateRawSync(rawBytes, { level: 9 }) : rawBytes;
    const useDeflate = deflatedBytes.length < rawBytes.length;
    const method = useDeflate ? ZIP_METHOD_DEFLATE : ZIP_METHOD_STORE;
    const payloadBytes = useDeflate ? deflatedBytes : rawBytes;
    const { dosTime, dosDate } = toDosDateTime(entry.mtime);

    if (localOffset > MAX_UINT32) {
      throw new RangeError('ZIP archive offset exceeds 4 GiB standard archive limit.');
    }

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(LOCAL_FILE_HEADER_SIGNATURE, 0);
    localHeader.writeUInt16LE(ZIP_VERSION_20, 4);
    localHeader.writeUInt16LE(ZIP_FLAG_UTF8, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(payloadBytes.length, 18);
    localHeader.writeUInt32LE(rawBytes.length, 22);
    localHeader.writeUInt16LE(nameBytes.length, 26);
    localHeader.writeUInt16LE(0, 28);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(CENTRAL_DIR_HEADER_SIGNATURE, 0);
    centralHeader.writeUInt16LE(ZIP_VERSION_20, 4);
    centralHeader.writeUInt16LE(ZIP_VERSION_20, 6);
    centralHeader.writeUInt16LE(ZIP_FLAG_UTF8, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(payloadBytes.length, 20);
    centralHeader.writeUInt32LE(rawBytes.length, 24);
    centralHeader.writeUInt16LE(nameBytes.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(localOffset, 42);

    localParts.push(localHeader, nameBytes, payloadBytes);
    centralParts.push(centralHeader, nameBytes);
    localOffset += localHeader.length + nameBytes.length + payloadBytes.length;
  }

  let centralSize = 0;
  for (const part of centralParts) {
    centralSize += part.length;
  }

  if (localOffset > MAX_UINT32 || centralSize > MAX_UINT32) {
    throw new RangeError('ZIP central directory exceeds 4 GiB standard archive limit.');
  }

  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(END_OF_CENTRAL_DIR_SIGNATURE, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralSize, 12);
  endRecord.writeUInt32LE(localOffset, 16);
  endRecord.writeUInt16LE(0, 20);

  const combined = Buffer.concat([...localParts, ...centralParts, endRecord]);
  return new Uint8Array(combined.buffer, combined.byteOffset, combined.byteLength);
}
