// Single sign-on with OpenID Connect (OIDC). Microsoft, Google and Okta all
// speak this protocol: the office sends the browser to the company sign-in
// page, receives a one-time code, swaps it for an ID token on the server, and
// checks the token's signature, issuer, audience and nonce before an office
// session is opened. No password ever comes back to the office.
const enc = new TextEncoder();
const dec = new TextDecoder();

const b64url = (bytes) => {
  let text = '';
  for (const byte of new Uint8Array(bytes)) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const b64urlJson = (part) => {
  const clean = String(part || '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
  const raw = atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return JSON.parse(dec.decode(bytes));
};
const fromB64url = (part) => {
  const clean = String(part || '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
  const raw = atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
};

export const randomToken = (bytes = 24) => b64url(crypto.getRandomValues(new Uint8Array(bytes)));

export const pkceChallenge = async (verifier) =>
  b64url(await crypto.subtle.digest('SHA-256', enc.encode(String(verifier || ''))));

/* Only a secure address may hold the sign-in handshake. A local address is
   allowed so the flow can be tested and so a small office can try a provider
   on its own laptop. Anything else must use https. */
export const cleanIssuer = (raw) => {
  const text = String(raw || '').trim();
  if (!text) throw new Error('Enter the sign-in address (issuer URL) from your provider.');
  let parsed;
  try {
    parsed = new URL(text);
  } catch (err) {
    throw new Error('That sign-in address is not a full web address.');
  }
  const loop = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(parsed.hostname);
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && loop)) {
    throw new Error('The sign-in address must start with https:// (plain http is allowed only for a local test address).');
  }
  if (parsed.search || parsed.hash) throw new Error('The sign-in address must not carry a query or a # fragment.');
  return parsed.toString().replace(/\/+$/, '');
};

const cleanEndpoint = (raw, label, loopOk) => {
  let parsed;
  try {
    parsed = new URL(String(raw || ''));
  } catch (err) {
    throw new Error(`The provider did not give a valid ${label}.`);
  }
  if (parsed.protocol !== 'https:' && !(loopOk && parsed.protocol === 'http:')) {
    throw new Error(`The provider's ${label} must use https.`);
  }
  return parsed.toString();
};

async function fetchWithTimeout(url, options = {}, ms = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

const discoveryCache = new Map();
export async function discoverProvider(issuer) {
  const clean = cleanIssuer(issuer);
  const cached = discoveryCache.get(clean);
  if (cached && Date.now() - cached.at < 60 * 60 * 1000) return cached.doc;
  const address = `${clean}/.well-known/openid-configuration`;
  let res;
  try {
    res = await fetchWithTimeout(address, { headers: { accept: 'application/json' } });
  } catch (err) {
    throw new Error('The sign-in provider did not answer. Check the issuer address and the network.');
  }
  if (!res.ok) throw new Error(`The sign-in provider answered ${res.status} for its discovery page. Check the issuer address.`);
  let doc;
  try {
    doc = await res.json();
  } catch (err) {
    throw new Error('The sign-in provider discovery page is not valid JSON.');
  }
  if (!doc || typeof doc !== 'object') throw new Error('The sign-in provider discovery page is empty.');
  if (String(doc.issuer || '').replace(/\/+$/, '') !== clean) {
    throw new Error('The sign-in provider names a different issuer than the address given.');
  }
  const loopOk = clean.startsWith('http://');
  const out = {
    issuer: clean,
    authorization_endpoint: cleanEndpoint(doc.authorization_endpoint, 'sign-in page address', loopOk),
    token_endpoint: cleanEndpoint(doc.token_endpoint, 'token address', loopOk),
    jwks_uri: cleanEndpoint(doc.jwks_uri, 'key list address', loopOk),
  };
  discoveryCache.set(clean, { at: Date.now(), doc: out });
  return out;
}

export async function authorizationUrl({ provider, clientId, redirectUri, state, nonce, codeChallenge }) {
  const url = new URL(provider.authorization_endpoint);
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', state);
  url.searchParams.set('nonce', nonce);
  url.searchParams.set('code_challenge', codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}

export async function exchangeCode({ provider, code, redirectUri, clientId, clientSecret, codeVerifier }) {
  const body = new URLSearchParams();
  body.set('grant_type', 'authorization_code');
  body.set('code', String(code || ''));
  body.set('redirect_uri', redirectUri);
  body.set('client_id', clientId);
  if (clientSecret) body.set('client_secret', clientSecret);
  body.set('code_verifier', String(codeVerifier || ''));
  let res;
  try {
    res = await fetchWithTimeout(provider.token_endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: body.toString(),
    });
  } catch (err) {
    throw new Error('The sign-in provider did not answer the token request.');
  }
  let data = null;
  try {
    data = await res.json();
  } catch (err) {
    data = null;
  }
  if (!res.ok || !data || !data.id_token) {
    const reason = data && (data.error_description || data.error);
    throw new Error(`The sign-in provider refused the code${reason ? `: ${String(reason).slice(0, 160)}` : `.`}`);
  }
  return data;
}

const hashFor = (alg) => {
  if (alg === 'RS256' || alg === 'ES256') return 'SHA-256';
  if (alg === 'RS384' || alg === 'ES384') return 'SHA-384';
  if (alg === 'RS512' || alg === 'ES512') return 'SHA-512';
  return '';
};

export async function verifyIdToken(idToken, { issuer, clientId, nonce, jwksUri, now = Date.now() }) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) throw new Error('The sign-in provider returned a malformed ID token.');
  const [headerPart, payloadPart, sigPart] = parts;
  let header;
  let payload;
  try {
    header = b64urlJson(headerPart);
    payload = b64urlJson(payloadPart);
  } catch (err) {
    throw new Error('The sign-in provider returned an ID token that cannot be read.');
  }
  const alg = String(header && header.alg || '');
  const hash = hashFor(alg);
  const isRsa = alg.startsWith('RS');
  const isEc = alg.startsWith('ES');
  if (!hash || (!isRsa && !isEc)) throw new Error('The sign-in provider signed the token with an algorithm this office does not accept.');
  let keys = [];
  let res;
  try {
    res = await fetchWithTimeout(jwksUri, { headers: { accept: 'application/json' } });
  } catch (err) {
    throw new Error('The sign-in provider key list did not answer.');
  }
  if (!res.ok) throw new Error(`The sign-in provider key list answered ${res.status}.`);
  try {
    const doc = await res.json();
    keys = Array.isArray(doc && doc.keys) ? doc.keys : [];
  } catch (err) {
    keys = [];
  }
  const candidate = keys.find((key) => key && (!header.kid || key.kid === header.kid) && (!key.alg || key.alg === alg));
  if (!candidate) throw new Error('The sign-in provider key that signed the token is not in its key list.');
  let cryptoKey;
  try {
    cryptoKey = isRsa
      ? await crypto.subtle.importKey('jwk', candidate, { name: 'RSASSA-PKCS1-v1_5', hash }, false, ['verify'])
      : await crypto.subtle.importKey('jwk', candidate, { name: 'ECDSA', namedCurve: candidate.crv || 'P-256' }, false, ['verify']);
  } catch (err) {
    throw new Error('The sign-in provider published a key this office cannot use.');
  }
  const signed = enc.encode(`${headerPart}.${payloadPart}`);
  const signature = fromB64url(sigPart);
  let good = false;
  try {
    good = isRsa
      ? await crypto.subtle.verify('RSASSA-PKCS1-v1_5', cryptoKey, signature, signed)
      : await crypto.subtle.verify({ name: 'ECDSA', hash }, cryptoKey, signature, signed);
  } catch (err) {
    good = false;
  }
  if (!good) throw new Error('The sign-in provider token signature did not verify. Check the client ID and the provider setup.');
  const cleanIssuer = String(issuer || '').replace(/\/+$/, '');
  if (String(payload.iss || '').replace(/\/+$/, '') !== cleanIssuer) throw new Error('The token came from a different sign-in provider than the one set up.');
  const audience = Array.isArray(payload.aud) ? payload.aud.map(String) : [String(payload.aud || '')];
  if (!audience.includes(String(clientId || ''))) throw new Error('The token was made for a different application (client ID).');
  if (payload.azp && String(payload.azp) !== String(clientId || '')) throw new Error('The token was made for a different application (authorized party).');
  const exp = Number(payload.exp);
  if (!Number.isFinite(exp) || exp * 1000 <= Number(now)) throw new Error('The sign-in token has expired. Try again.');
  if (payload.iat !== undefined && Number(payload.iat) * 1000 > Number(now) + 5 * 60 * 1000) throw new Error('The sign-in token is not valid yet.');
  if (payload.nbf !== undefined && Number(payload.nbf) * 1000 > Number(now) + 5 * 60 * 1000) throw new Error('The sign-in token is not valid yet.');
  if (String(payload.nonce || '') !== String(nonce || '')) throw new Error('The sign-in response did not match this sign-in attempt.');
  if (payload.email_verified === false || payload.email_verified === 'false') throw new Error('The sign-in provider has not verified that email address.');
  const rawEmail = String(payload.email || payload.preferred_username || payload.upn || '').trim().toLowerCase();
  if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) throw new Error('The sign-in provider did not send an email address. Check the provider claims.');
  return { ...payload, email: rawEmail };
}

export const domainAllowed = (email, domains) => {
  const list = Array.isArray(domains) ? domains.map((d) => String(d || '').trim().toLowerCase().replace(/^@/, '')).filter(Boolean) : [];
  if (!list.length) return true;
  const at = String(email || '').toLowerCase().split('@')[1] || '';
  return list.some((domain) => at === domain || at.endsWith(`.${domain}`));
};
