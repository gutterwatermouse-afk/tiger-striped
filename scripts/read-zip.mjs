// A small zip reader for tests: reads the central directory, checks each file's
// fingerprint, and returns every stored file. Only the stored (no compression)
// entries the office writes are understood, which is enough to prove the office
// zip opens and holds the right files.
import { crc32 } from '../shared/zip.js';

export function readZip(input) {
  const buf = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not a zip: no end record');
  const count = view.getUint16(eocd + 10, true);
  const cdSize = view.getUint32(eocd + 12, true);
  const cdOff = view.getUint32(eocd + 16, true);
  if (cdOff + cdSize > buf.length) throw new Error('not a zip: central directory is outside the file');
  const decoder = new TextDecoder();
  const files = new Map();
  const meta = [];
  let at = cdOff;
  for (let i = 0; i < count; i += 1) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error('not a zip: bad central header');
    const flags = view.getUint16(at + 8, true);
    const method = view.getUint16(at + 10, true);
    const crc = view.getUint32(at + 16, true);
    const size = view.getUint32(at + 24, true);
    const nameLen = view.getUint16(at + 28, true);
    const extraLen = view.getUint16(at + 30, true);
    const commentLen = view.getUint16(at + 32, true);
    const offset = view.getUint32(at + 42, true);
    const name = decoder.decode(buf.subarray(at + 46, at + 46 + nameLen));
    if (view.getUint32(offset, true) !== 0x04034b50) throw new Error(`not a zip: bad local header for ${name}`);
    const lFlags = view.getUint16(offset + 6, true);
    const lNameLen = view.getUint16(offset + 26, true);
    const lExtraLen = view.getUint16(offset + 28, true);
    const start = offset + 30 + lNameLen + lExtraLen;
    const data = buf.subarray(start, start + size);
    if (method !== 0) throw new Error(`${name} is compressed in a way the test reader does not read`);
    if (!(lFlags & 0x08) && view.getUint32(offset + 14, true) !== crc) throw new Error(`${name} has two different fingerprints`);
    if (crc32(data, 0) !== crc) throw new Error(`${name} does not match its fingerprint`);
    if (flags & 0x08) {
      const ddAt = start + size;
      if (view.getUint32(ddAt, true) === 0x08074b50) {
        if (view.getUint32(ddAt + 4, true) !== crc || view.getUint32(ddAt + 12, true) !== size) {
          throw new Error(`${name} has a wrong trailing size or fingerprint`);
        }
      }
    }
    files.set(name, data);
    meta.push({ name, size, method, crc, offset });
    at += 46 + nameLen + extraLen + commentLen;
  }
  if (at !== cdOff + cdSize) throw new Error('not a zip: central directory length does not match');
  return { files, meta, count };
}

export const zipText = (zip, name) => {
  const data = zip.files.get(name);
  if (!data) return null;
  return new TextDecoder().decode(data);
};
