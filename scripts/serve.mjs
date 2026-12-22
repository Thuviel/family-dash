import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const MIME_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.webmanifest', 'application/manifest+json; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.ico', 'image/x-icon'],
]);

const CSP = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client",
  "connect-src 'self' https://*.googleapis.com",
  "frame-src https://accounts.google.com",
  "style-src 'self' https://accounts.google.com/gsi/style",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join('; ');

const HASHED_ASSET_RE = /-[A-Za-z0-9_-]{8,}\.(?:js|css|svg|png|webp|webmanifest)$/;

const targetDir = process.argv[2] || 'src';
const rootDir = path.resolve(targetDir);
const port = Number(process.env.PORT || 8080);
const host = '127.0.0.1';

const sendError = (res, status, message) => {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(message);
};

const isInsideRoot = (candidate) => {
  return candidate === rootDir || candidate.startsWith(rootDir + path.sep);
};

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendError(res, 405, 'Method not allowed');
    return;
  }

  let pathname;
  try {
    const url = new URL(req.url || '/', `http://localhost:${port}`);
    pathname = decodeURIComponent(url.pathname);
  } catch {
    sendError(res, 400, 'Bad request');
    return;
  }

  if (pathname.includes('\0') || pathname.includes('\\')) {
    sendError(res, 400, 'Bad request');
    return;
  }

  const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  let filePath = path.resolve(rootDir, relativePath);

  if (!isInsideRoot(filePath)) {
    sendError(res, 403, 'Forbidden');
    return;
  }

  try {
    const info = await stat(filePath);
    if (info.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
  } catch {
    // Fall back to config.example.js when serving src without a local config.js.
    if (relativePath === 'js/config.js' && targetDir === 'src') {
      const fallback = path.resolve(rootDir, 'js/config.example.js');
      if (isInsideRoot(fallback)) {
        filePath = fallback;
      }
    }
  }

  let data;
  try {
    data = await readFile(filePath);
  } catch {
    sendError(res, 404, 'Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES.get(ext) || 'application/octet-stream';
  const cacheControl = HASHED_ASSET_RE.test(path.basename(filePath))
    ? 'public, max-age=31536000, immutable'
    : 'no-cache';

  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': data.byteLength,
    'Cache-Control': cacheControl,
    'Content-Security-Policy': CSP,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(data);
});

server.listen(port, host, () => {
  console.log(`Serving ${targetDir} at http://localhost:${port}`);
});
