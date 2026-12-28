import { existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const rootDir = resolve(import.meta.dir, '..');
const distDir = join(rootDir, 'dist');
const port = Number(process.env.PORT) || 4173;

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function resolveFilePath(pathname: string): string | null {
  const decoded = decodeURIComponent(pathname.split('?')[0] || '/');
  const cleanRel = normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, '');
  const candidate = resolve(distDir, cleanRel.replace(/^\/+/, ''));

  if (!candidate.startsWith(distDir)) {
    return null;
  }

  if (existsSync(candidate) && statSync(candidate).isFile()) {
    return candidate;
  }

  if (decoded === '/' || !extname(decoded)) {
    const indexPath = join(distDir, 'index.html');
    if (existsSync(indexPath)) {
      return indexPath;
    }
  }

  return null;
}

const server = Bun.serve({
  port,
  fetch(request) {
    const url = new URL(request.url);
    const filePath = resolveFilePath(url.pathname);

    if (!filePath) {
      return new Response('Not Found', { status: 404 });
    }

    const ext = extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const headers: Record<string, string> = {
      'Content-Type': contentType,
    };

    if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
      headers['Cache-Control'] = 'no-cache';
    }

    return new Response(Bun.file(filePath), { headers });
  },
});

console.log(`Crown & Board server listening on http://localhost:${server.port}`);
