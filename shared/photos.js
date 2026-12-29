// Progress pictures out of the office record. A picture sent from a phone arrives
// as a base64 data URL, which is far too big to live in the record every save
// copies. On the way in it is written once as its own object, and the record keeps
// only the address (/api/photo/p-...), which every image tag already understands.
// The print sheet keeps its own inline copies and is left alone.
const DATA_URL = /^data:(image\/(?:png|jpe?g|webp|gif)|video\/(?:mp4|webm|ogg|quicktime)|audio\/(?:mpeg|mp3|wav|x-wav|ogg|mp4|m4a|x-m4a|aac|webm));base64,([A-Za-z0-9+/=]+)$/i;
/* The company's photo store has a ceiling. One office keeps five gigabytes of
   pictures, is warned at four, and is stopped politely when the store is full. */
export const PHOTO_QUOTA_BYTES = 5 * 1024 ** 3;
const WARN_AT = 0.8;

/* A record is looked over for a picture without walking every string twice. */
const holdsPicture = (value) => {
  const text = JSON.stringify(value || null);
  return Boolean(text && (text.includes('data:image/') || text.includes('data:video/') || text.includes('data:audio/')));
};
const SAFE_KEY = /^p-[a-f0-9]{24}\.(png|jpg|webp|gif|mp4|webm|ogv|ogg|mov|mp3|wav|m4a|aac)$/;
const TYPES = {
  png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  mp4: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg', ogg: 'audio/ogg', mov: 'video/quicktime',
  mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac',
};
const EXT_BY_TYPE = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/ogg': 'ogv', 'video/quicktime': 'mov',
  'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav',
  'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/m4a': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/webm': 'webm',
};

const bytesFromBase64 = (text) => {
  const binary = atob(text);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
};

export function createPhotos(io, { quotaBytes = PHOTO_QUOTA_BYTES } = {}) {
  // io: { put(key, bytes), get(key): { bytes, type } | null, size(): bytes } — may be async.
  // Files sit beside the record on a laptop and in the bucket in the cloud.

  /* How much the photo store holds now. A drive or bucket counts its own files;
     a reader that cannot count reports nothing and the store never stops. */
  const used = async () => {
    if (typeof io.size !== 'function') return 0;
    try {
      return Number(await io.size()) || 0;
    } catch (err) {
      return 0;
    }
  };

  const stats = async () => {
    const now = await used();
    const quota = Number(quotaBytes) || 0;
    return {
      used: now,
      quota,
      percent: quota ? Math.round((now / quota) * 1000) / 10 : 0,
      warn: quota > 0 && now >= quota * WARN_AT,
      full: quota > 0 && now >= quota,
    };
  };

  const extract = async (workspace) => {
    let moved = 0;
    let bytesWritten = 0;
    const seen = new WeakSet();

    const walk = async (value) => {
      if (typeof value === 'string') {
        const match = DATA_URL.exec(value);
        if (!match) return value;
        const ext = EXT_BY_TYPE[match[1].toLowerCase()] || 'jpg';
        const bytes = bytesFromBase64(match[2]);
        if (!bytes.length) return value;
        const key = `p-${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}.${ext}`;
        await io.put(key, bytes);
        moved += 1;
        bytesWritten += bytes.length;
        return `/api/photo/${key}`;
      }
      if (!value || typeof value !== 'object') return value;
      if (seen.has(value)) return value;
      seen.add(value);
      if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i += 1) value[i] = await walk(value[i]);
        return value;
      }
      for (const key of Object.keys(value)) value[key] = await walk(value[key]);
      return value;
    };

    await walk(workspace);
    return { moved, bytes: bytesWritten };
  };

  const get = async (key) => {
    const clean = String(key || '');
    if (!SAFE_KEY.test(clean)) return null;
    const found = await io.get(clean);
    if (!found || !found.bytes) return null;
    return { bytes: found.bytes, type: found.type || TYPES[clean.split('.').pop()] || 'image/jpeg' };
  };

  /* Every photo file held, with the day it arrived when the reader knows it.
     Used by the zip export and by the retention sweep. A reader that cannot
     list reports none, and the rest of the office keeps working. */
  const files = async () => {
    if (typeof io.listInfo !== 'function') {
      if (typeof io.list !== 'function') return [];
      try {
        const keys = await io.list();
        return (Array.isArray(keys) ? keys : [])
          .map((key) => ({ key: String(key || ''), at: '' }))
          .filter((row) => SAFE_KEY.test(row.key))
          .sort((a, b) => a.key.localeCompare(b.key));
      } catch (err) {
        return [];
      }
    }
    try {
      const rows = await io.listInfo();
      return (Array.isArray(rows) ? rows : [])
        .map((row) => ({ key: String((row && row.key) || ''), at: String((row && row.at) || '') }))
        .filter((row) => SAFE_KEY.test(row.key))
        .sort((a, b) => a.key.localeCompare(b.key));
    } catch (err) {
      return [];
    }
  };

  const list = async () => (await files()).map((row) => row.key);

  const remove = async (key) => {
    const clean = String(key || '');
    if (!SAFE_KEY.test(clean) || typeof io.del !== 'function') return false;
    try {
      await io.del(clean);
      return true;
    } catch (err) {
      return false;
    }
  };

  return { extract, get, stats, holdsPicture, files, list, remove };
}
