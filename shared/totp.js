// Six-digit two-factor codes, the kind an authenticator app makes. The secret
// never leaves the office: the app shows it once, the person types it into their
// app, and every code after that is checked here.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const encoder = new TextEncoder();

const toBase32 = (bytes) => {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
};

const fromBase32 = (text) => {
  const clean = String(text || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (const letter of clean) {
    const at = ALPHABET.indexOf(letter);
    if (at < 0) continue;
    value = (value << 5) | at;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
};

export const newTotpSecret = () => toBase32(crypto.getRandomValues(new Uint8Array(20)));

const counterBytes = (counter) => {
  const out = new Uint8Array(8);
  let left = counter;
  for (let i = 7; i >= 0; i -= 1) {
    out[i] = left & 255;
    left = Math.floor(left / 256);
  }
  return out;
};

export async function totpCode(secret, at = Date.now(), step = 30, digits = 6) {
  const key = await crypto.subtle.importKey('raw', fromBase32(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const counter = Math.floor(at / 1000 / step);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, counterBytes(counter)));
  const offset = mac[mac.length - 1] & 15;
  const value = ((mac[offset] & 127) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  return String(value % 10 ** digits).padStart(digits, '0');
}

/* One step either side, so a clock a little out and a code typed at the end of
   its half minute still work. */
export async function verifyTotp(secret, code, at = Date.now()) {
  const clean = String(code || '').replace(/\D/g, '');
  if (clean.length !== 6 || !secret) return false;
  for (const drift of [-1, 0, 1]) {
    if ((await totpCode(secret, at + drift * 30_000)) === clean) return true;
  }
  return false;
}

export function otpauthUrl({ secret, email, issuer = 'Tiger Striped' }) {
  const name = encodeURIComponent(`${issuer}:${email || 'office'}`);
  const params = new URLSearchParams({ secret, issuer, algorithm: 'SHA1', digits: '6', period: '30' });
  return `otpauth://totp/${name}?${params.toString()}`;
}

/* Ten one-time codes, each good once, for the day the phone is lost. */
export function newRecoveryCodes(count = 10) {
  const bytes = crypto.getRandomValues(new Uint8Array(count * 5));
  const codes = [];
  for (let i = 0; i < count; i += 1) {
    const slice = [...bytes.slice(i * 5, i * 5 + 5)].map((b) => b.toString(36).padStart(2, '0')).join('').slice(0, 10).toUpperCase();
    codes.push(`${slice.slice(0, 5)}-${slice.slice(5)}`);
  }
  return codes;
}

export async function hashRecoveryCode(code) {
  const text = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
