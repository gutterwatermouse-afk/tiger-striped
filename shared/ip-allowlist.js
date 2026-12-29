// Which networks may sign in as an administrator.
//
// The owner can give the office a list of addresses or ranges (IPv4 or IPv6,
// with a prefix length such as 198.51.100.0/24). While the list has entries, an
// administrator account may sign in and keep using administrator access only
// from an address on the list. Sales, partner, crew and customer sign-ins are
// never affected. An empty list means the rule is off.

export const ADMIN_IP_MAX = 50;
export const ADMIN_IP_MESSAGE = 'This office only allows administrator sign-in from approved networks. This address is not on the list.';

const ipv4Bytes = (text) => {
  const parts = String(text).split('.');
  if (parts.length !== 4) return null;
  const out = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    out.push(n);
  }
  return out;
};

const ipv6Bytes = (text) => {
  let body = String(text).toLowerCase();
  /* An IPv4 tail inside an IPv6 address, such as ::ffff:10.0.0.1. */
  if (body.includes('.')) {
    const at = body.lastIndexOf(':');
    if (at < 0) return null;
    const v4 = ipv4Bytes(body.slice(at + 1));
    if (!v4) return null;
    body = `${body.slice(0, at)}:${((v4[0] << 8) | v4[1]).toString(16)}:${((v4[2] << 8) | v4[3]).toString(16)}`;
  }
  if ((body.match(/::/g) || []).length > 1) return null;
  const halves = body.split('::');
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves[1] ? halves[1].split(':') : [];
  const missing = 8 - (left.length + right.length);
  if (halves.length === 1 && missing !== 0) return null;
  if (halves.length === 2 && missing < 1) return null;
  if (missing < 0) return null;
  const groups = [...left, ...Array(missing).fill('0'), ...right];
  if (groups.length !== 8) return null;
  const bytes = [];
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(group)) return null;
    const n = parseInt(group, 16);
    bytes.push((n >> 8) & 255, n & 255);
  }
  return bytes;
};

/* Read an address the server saw. An IPv4-mapped IPv6 address (::ffff:1.2.3.4)
   is read as the IPv4 address it carries, which is what a local server reports. */
export const parseIp = (raw) => {
  let text = String(raw == null ? '' : raw).trim();
  if (!text) return null;
  const zone = text.indexOf('%');
  if (zone >= 0) text = text.slice(0, zone);
  const mapped = text.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i);
  if (mapped) {
    const bytes = ipv4Bytes(mapped[1]);
    return bytes ? { v: 4, bytes } : null;
  }
  if (text.includes(':')) {
    const bytes = ipv6Bytes(text);
    return bytes ? { v: 6, bytes } : null;
  }
  const bytes = ipv4Bytes(text);
  return bytes ? { v: 4, bytes } : null;
};

/* Read one list entry: an address, or an address with a prefix length. */
export const parseIpEntry = (raw) => {
  const text = String(raw == null ? '' : raw).trim();
  if (!text) return null;
  const slash = text.indexOf('/');
  const addr = slash >= 0 ? text.slice(0, slash).trim() : text;
  const ip = parseIp(addr);
  if (!ip) return null;
  const max = ip.v === 4 ? 32 : 128;
  let prefix = max;
  if (slash >= 0) {
    const bits = text.slice(slash + 1).trim();
    if (!/^\d{1,3}$/.test(bits)) return null;
    prefix = Number(bits);
    if (prefix < 0 || prefix > max) return null;
  }
  return { v: ip.v, bytes: ip.bytes, prefix };
};

export const matchesEntry = (ip, entry) => {
  if (!ip || !entry || ip.v !== entry.v) return false;
  const bytes = ip.bytes;
  const bits = entry.prefix;
  const whole = Math.floor(bits / 8);
  for (let i = 0; i < whole; i += 1) if (bytes[i] !== entry.bytes[i]) return false;
  const rest = bits % 8;
  if (rest) {
    const mask = (255 << (8 - rest)) & 255;
    if ((bytes[whole] & mask) !== (entry.bytes[whole] & mask)) return false;
  }
  return true;
};

/* Clean the list the owner typed. Returns { ok: true, list } or { ok: false, error }. */
export const cleanAllowlist = (input) => {
  const raw = Array.isArray(input) ? input : String(input == null ? '' : input).split(/[\s,;]+/);
  const list = [];
  for (const one of raw) {
    const text = String(one == null ? '' : one).trim();
    if (!text) continue;
    if (!parseIpEntry(text)) return { ok: false, error: `"${text.slice(0, 40)}" is not an address or range like 203.0.113.10 or 198.51.100.0/24.` };
    if (!list.some((held) => held.toLowerCase() === text.toLowerCase())) list.push(text);
  }
  if (list.length > ADMIN_IP_MAX) return { ok: false, error: `Keep the list to ${ADMIN_IP_MAX} addresses or ranges.` };
  return { ok: true, list };
};

/* True when the address is on the list. An empty list allows everyone. An
   address the office cannot read (such as "unknown") is never on a list. */
export const ipInList = (rawIp, list) => {
  const entries = Array.isArray(list) ? list : [];
  if (!entries.length) return true;
  const ip = parseIp(rawIp);
  if (!ip) return false;
  return entries.some((text) => matchesEntry(ip, parseIpEntry(text)));
};

/* The stored list, keeping only entries that read cleanly. A malformed entry is
   skipped, never used to switch the rule off. */
export const adminAllowlistOf = (workspace) => {
  const held = workspace && workspace.security && workspace.security.adminAllowlist;
  const raw = Array.isArray(held) ? held : String(held == null ? '' : held).split(/[\s,;]+/);
  const list = [];
  for (const one of raw) {
    const text = String(one == null ? '' : one).trim();
    if (!text || !parseIpEntry(text)) continue;
    if (!list.some((seen) => seen.toLowerCase() === text.toLowerCase())) list.push(text);
  }
  return list.slice(0, ADMIN_IP_MAX);
};

/* True when this caller must not be treated as an administrator: the list is
   on, the person is an administrator, and the address is not on the list. */
export const adminIpBlocked = (workspace, rawIp, who) => {
  if (!who || who.role !== 'admin') return false;
  const list = adminAllowlistOf(workspace);
  if (!list.length) return false;
  return !ipInList(rawIp, list);
};
