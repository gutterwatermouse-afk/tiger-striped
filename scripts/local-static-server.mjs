// Small static file server for local browser tests. It listens on a free port
// on 127.0.0.1 and serves the project folder. Use it when PREVIEW_URL is not set.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf'
};

export async function startStaticServer(root = process.cwd()) {
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      let rel = decodeURIComponent(url.pathname);
      if (rel.endsWith('/')) rel += 'index.html';
      const file = path.resolve(root, `.${rel}`);
      if (!file.startsWith(path.resolve(root))) { res.writeHead(403); res.end('Forbidden'); return; }
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    } catch {
      res.writeHead(500); res.end('Error');
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  return { target: `http://127.0.0.1:${port}/`, port, stop: () => new Promise((resolve) => server.close(() => resolve())) };
}

export async function localTarget() {
  const given = String(process.env.PREVIEW_URL || process.argv[2] || '').trim();
  if (given) return { target: given.endsWith('/') ? given : `${given}/`, stop: async () => {} };
  const srv = await startStaticServer();
  return { target: srv.target, stop: srv.stop };
}
