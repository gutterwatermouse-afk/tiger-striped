// One sign-in, one row. A sign-in used to rewrite the whole office record, so
// hundreds of people signing in at the same moment rewrote (and could overwrite)
// the company's data. Now each sign-in is its own small object: a row is written
// on the way in, read on every request, and removed on the way out. Sign-ins
// already in the record are still read until they expire, so the app stays live
// while the office moves across.
const SAFE = /^[a-f0-9]{16,64}$/;

export function createSessions(io) {
  // io: { list(): [key], get(key): text|null, put(key, text), del(key) } — async.

  const get = async (sid) => {
    const clean = String(sid || '');
    if (!SAFE.test(clean)) return null;
    const text = await io.get(clean);
    if (!text) return null;
    try {
      const row = JSON.parse(text);
      if (!row || typeof row.email !== 'string') return null;
      return { email: row.email.toLowerCase(), at: row.at || null, exp: row.exp || null, via: row.via || '' };
    } catch (err) {
      return null;
    }
  };

  const put = async (sid, row) => {
    const clean = String(sid || '');
    if (!SAFE.test(clean)) return false;
    if (!row || !row.email) return false;
    await io.put(
      clean,
      JSON.stringify({ email: String(row.email).toLowerCase(), at: row.at || new Date().toISOString(), exp: row.exp || null, ...(row.via ? { via: row.via } : {}) }),
    );
    return true;
  };

  const del = async (sid) => {
    const clean = String(sid || '');
    if (!SAFE.test(clean)) return false;
    await io.del(clean);
    return true;
  };

  /* Every open row for one person, oldest first. The device limit uses this
     to close the oldest sign-in when a new device signs in past the cap. */
  const listByEmail = async (email) => {
    const want = String(email || '').trim().toLowerCase();
    if (!want) return [];
    const out = [];
    for (const key of await io.list()) {
      const sid = String(key).replace(/\.json$/, '');
      if (!SAFE.test(sid)) continue;
      const row = await get(sid);
      if (!row || row.email !== want) continue;
      out.push({ sid, ...row });
    }
    return out.sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));
  };

  /* Removing an account takes every open session with it, so a browser that is
     already signed in cannot keep using the office. */
  const delByEmail = async (email) => {
    const want = String(email || '').trim().toLowerCase();
    if (!want) return 0;
    let gone = 0;
    for (const key of await io.list()) {
      const sid = String(key).replace(/\.json$/, '');
      if (!SAFE.test(sid)) continue;
      const row = await get(sid);
      if (!row || row.email !== want) continue;
      await del(sid);
      gone += 1;
    }
    return gone;
  };

  return { get, put, del, delByEmail, listByEmail };
}
