// A zip file made on the fly from files that are already in memory or read one
// at a time. Files are stored as they are (no compression), so the office needs
// no zip library and a photo is copied without being re-encoded. The zip format
// holds sizes up to 4 GB; the caller keeps the whole export below that line.

const encoder = new TextEncoder();

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? (0xedb88320 ^ (c >>> 1)) >>> 0 : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/* crc32(bytes, seed): the seed is the answer so far, so a file can be fed in
   pieces and get the same fingerprint as one whole read. */
export const crc32 = (bytes, seed = 0) => {
  let c = (seed ^ 0xffffffff) >>> 0;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const bytesOf = (value) => {
  if (typeof value === 'string') return encoder.encode(value);
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  return new Uint8Array(0);
};

const dosTime = (date) => ((date.getHours() & 31) | ((date.getMinutes() & 63) << 5) | ((Math.floor(date.getSeconds() / 2) & 31) << 11)) & 0xffff;
const dosDate = (date) => ((((Math.max(1980, date.getFullYear()) - 1980) & 127) << 9) | (((date.getMonth() + 1) & 15) << 5) | (date.getDate() & 31)) & 0xffff;

const localHeader = (name, time, date) => {
  const buf = new Uint8Array(30 + name.length);
  const v = new DataView(buf.buffer);
  v.setUint32(0, 0x04034b50, true);
  v.setUint16(4, 20, true);
  /* Bit 3: sizes and fingerprint follow the data. Bit 11: names are UTF-8. */
  v.setUint16(6, 0x0808, true);
  v.setUint16(8, 0, true);
  v.setUint16(10, time, true);
  v.setUint16(12, date, true);
  v.setUint16(26, name.length, true);
  buf.set(name, 30);
  return buf;
};

const dataDescriptor = (crc, size) => {
  const buf = new Uint8Array(16);
  const v = new DataView(buf.buffer);
  v.setUint32(0, 0x08074b50, true);
  v.setUint32(4, crc, true);
  v.setUint32(8, size, true);
  v.setUint32(12, size, true);
  return buf;
};

const centralHeader = (name, time, date, crc, size, offset) => {
  const buf = new Uint8Array(46 + name.length);
  const v = new DataView(buf.buffer);
  v.setUint32(0, 0x02014b50, true);
  v.setUint16(4, 20, true);
  v.setUint16(6, 20, true);
  v.setUint16(8, 0x0808, true);
  v.setUint16(10, 0, true);
  v.setUint16(12, time, true);
  v.setUint16(14, date, true);
  v.setUint32(16, crc, true);
  v.setUint32(20, size, true);
  v.setUint32(24, size, true);
  v.setUint16(28, name.length, true);
  v.setUint32(42, offset, true);
  buf.set(name, 46);
  return buf;
};

const endRecord = (count, centralSize, centralOffset) => {
  const buf = new Uint8Array(22);
  const v = new DataView(buf.buffer);
  v.setUint32(0, 0x06054b50, true);
  v.setUint16(8, count, true);
  v.setUint16(10, count, true);
  v.setUint32(12, centralSize, true);
  v.setUint32(16, centralOffset, true);
  return buf;
};

/* Read entries one at a time and yield the zip bytes in order. Each entry is
   { name, data, date } where data is a string, bytes, or a list of byte pieces. */
export async function* zipChunks(entries, { now = new Date() } = {}) {
  let offset = 0;
  const central = [];
  for await (const entry of entries) {
    if (!entry || !entry.name) continue;
    if (central.length >= 65535) throw new Error('This zip holds too many files.');
    const name = encoder.encode(String(entry.name));
    const stamp = entry.date instanceof Date ? entry.date : now;
    const lh = localHeader(name, dosTime(stamp), dosDate(stamp));
    const localOffset = offset;
    yield lh;
    offset += lh.length;
    let crc = 0;
    let size = 0;
    let source = [];
    const data = entry.data;
    if (typeof data === 'string') source = [data];
    else if (data instanceof Uint8Array || data instanceof ArrayBuffer || ArrayBuffer.isView(data)) source = [data];
    else if (data && (typeof data[Symbol.asyncIterator] === 'function' || typeof data[Symbol.iterator] === 'function')) source = data;
    for await (const piece of source) {
      const chunk = bytesOf(piece);
      if (!chunk.length) continue;
      crc = crc32(chunk, crc);
      size += chunk.length;
      if (size > 0xffffffff || offset + chunk.length > 0xffffffff) {
        throw new Error('This export is larger than 4 GB and cannot be put in one zip file.');
      }
      yield chunk;
      offset += chunk.length;
    }
    const dd = dataDescriptor(crc, size);
    yield dd;
    offset += dd.length;
    central.push(centralHeader(name, dosTime(stamp), dosDate(stamp), crc, size, localOffset));
  }
  const centralOffset = offset;
  let centralSize = 0;
  for (const record of central) {
    yield record;
    centralSize += record.length;
  }
  yield endRecord(central.length, centralSize, centralOffset);
}

export function zipStream(entries, options = {}) {
  const gen = zipChunks(entries, options);
  return new ReadableStream({
    async pull(controller) {
      try {
        const step = await gen.next();
        if (step.done) controller.close();
        else controller.enqueue(step.value);
      } catch (err) {
        controller.error(err);
      }
    },
    async cancel() {
      try {
        await gen.return();
      } catch (err) {
        /* the reader went away */
      }
    },
  });
}
