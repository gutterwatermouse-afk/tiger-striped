// A small local OpenID Connect provider for tests. It signs real RS256 ID
// tokens and checks the authorization code, PKCE verifier, client ID and
// client secret the way a real provider does.
import http from 'node:http';
import { createHash, createSign, generateKeyPairSync, randomBytes } from 'node:crypto';

const b64u = (value) => Buffer.from(value).toString('base64url');

export async function startMockIdp({ port, clientId, clientSecret, redirectUri, issuer }) {
  const base = issuer || `http://127.0.0.1:${port}`;
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = publicKey.export({ format: 'jwk' });
  jwk.kid = 'test-key-1';
  jwk.alg = 'RS256';
  jwk.use = 'sig';
  const codes = new Map();
  const control = {
    user: { email: 'sales@test.local', name: 'Test Sales', email_verified: true },
    badSignature: false,
    wrongNonce: false,
    lastAuthorize: null,
    tokenRequests: [],
  };

  const signIdToken = (claims) => {
    const header = { alg: 'RS256', typ: 'JWT', kid: 'test-key-1' };
    const data = `${b64u(JSON.stringify(header))}.${b64u(JSON.stringify(claims))}`;
    const sig = createSign('RSA-SHA256').update(data).sign(privateKey).toString('base64url');
    if (control.badSignature) return `${data}.${Buffer.from('not-the-right-signature').toString('base64url')}`;
    return `${data}.${sig}`;
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, base);
    if (req.method === 'GET' && url.pathname === '/.well-known/openid-configuration') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({
        issuer: base,
        authorization_endpoint: `${base}/authorize`,
        token_endpoint: `${base}/token`,
        jwks_uri: `${base}/jwks`,
        response_types_supported: ['code'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256'],
      }));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/jwks') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ keys: [jwk] }));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/authorize') {
      const q = url.searchParams;
      control.lastAuthorize = Object.fromEntries(q.entries());
      if (q.get('client_id') !== clientId) {
        res.writeHead(400, { 'content-type': 'text/plain' });
        res.end('wrong client_id');
        return;
      }
      if (q.get('redirect_uri') !== redirectUri) {
        res.writeHead(400, { 'content-type': 'text/plain' });
        res.end('wrong redirect_uri');
        return;
      }
      if (q.get('response_type') !== 'code' || !q.get('code_challenge') || q.get('code_challenge_method') !== 'S256') {
        res.writeHead(400, { 'content-type': 'text/plain' });
        res.end('wrong PKCE or response type');
        return;
      }
      const code = randomBytes(18).toString('base64url');
      codes.set(code, {
        nonce: q.get('nonce') || '',
        challenge: q.get('code_challenge'),
        redirectUri: q.get('redirect_uri'),
        clientId: q.get('client_id'),
      });
      const target = new URL(q.get('redirect_uri'));
      target.searchParams.set('code', code);
      target.searchParams.set('state', q.get('state') || '');
      res.writeHead(302, { location: target.toString() });
      res.end();
      return;
    }
    if (req.method === 'POST' && url.pathname === '/token') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const body = new URLSearchParams(raw);
      control.tokenRequests.push(Object.fromEntries(body.entries()));
      const code = body.get('code') || '';
      const stored = codes.get(code);
      const fail = (status, error, desc) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error, error_description: desc }));
      };
      if (body.get('grant_type') !== 'authorization_code') return fail(400, 'invalid_request', 'wrong grant type');
      if (!stored) return fail(400, 'invalid_grant', 'that code is not known');
      if (stored.clientId !== body.get('client_id')) return fail(401, 'invalid_client', 'wrong client id');
      if (body.get('client_secret') !== clientSecret) return fail(401, 'invalid_client', 'wrong client secret');
      if (body.get('redirect_uri') !== stored.redirectUri) return fail(400, 'invalid_grant', 'wrong redirect');
      const verifier = body.get('code_verifier') || '';
      const challenge = createHash('sha256').update(verifier).digest('base64url');
      if (!verifier || challenge !== stored.challenge) return fail(400, 'invalid_grant', 'PKCE verifier does not match');
      codes.delete(code);
      const now = Math.floor(Date.now() / 1000);
      const claims = {
        iss: base,
        aud: clientId,
        sub: `sub-${control.user.email}`,
        email: control.user.email,
        email_verified: control.user.email_verified !== false,
        name: control.user.name || control.user.email,
        nonce: control.wrongNonce ? 'a-different-nonce' : stored.nonce,
        iat: now,
        exp: now + 300,
      };
      const idToken = signIdToken(claims);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ token_type: 'Bearer', access_token: `at-${randomBytes(8).toString('hex')}`, id_token: idToken, expires_in: 300 }));
      return;
    }
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return {
    control,
    issuer: base,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
