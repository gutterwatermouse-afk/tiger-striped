// Share links and the public partner list.
const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
export const TOKEN_RE = /^[a-z0-9]{6,32}$/;

const newToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  let out = '';
  for (const byte of bytes) out += ALPHABET[byte % ALPHABET.length];
  return out.slice(0, 12);
};

export const createShares = (store) => ({
  publish: async (kind, ref, data) =>
    store.update((db) => {
      const existing = Object.values(db.shares).find((s) => s.kind === kind && String(s.ref) === String(ref));
      const token = existing?.token || newToken();
      db.shares[token] = {
        token,
        kind: kind === 'pay' ? 'pay' : 'track',
        ref: String(ref ?? ''),
        data: data && typeof data === 'object' ? data : {},
        payments: existing?.payments || [],
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return { token, path: `/share?t=${token}` };
    }),

  get: async (token) => {
    if (!TOKEN_RE.test(String(token || ''))) return null;
    const db = await store.read();
    return db.shares[token] || null;
  },

  addPayment: async (token, payment) =>
    store.update((db) => {
      const share = db.shares[token];
      if (!share) return null;
      share.payments = Array.isArray(share.payments) ? share.payments : [];
      share.payments.push({ ...payment, at: new Date().toISOString() });
      share.updatedAt = new Date().toISOString();
      return share;
    }),
});

export function publicPartnerData(workspace) {
  const roofing = workspace?.roofing || {};
  return {
    partners: (roofing.contractors || []).filter((c) => c?.mainPartner?.active),
    reviews: (roofing.reviews || []).slice(0, 60),
    outside: (roofing.outsidePartners || []).filter((p) => p?.active),
  };
}
