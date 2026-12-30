import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const mimeTypes = {
  '.bin': 'application/octet-stream',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
};

function fail(response, status, message) {
  response.writeHead(status, {
    'content-type': 'text/plain; charset=utf-8',
  });
  response.end(message);
}

export function createStaticServer({
  root: rootPath = 'site',
  base: rawBase = '/apex-riviera/',
} = {}) {
  const root = resolve(rootPath);
  const base = `/${rawBase.replace(/^\/+|\/+$/g, '')}/`;
  const basePath = base.slice(0, -1);

  return createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(
        new URL(request.url ?? '/', 'http://localhost').pathname,
      );

      if (pathname === '/' || pathname === basePath) {
        response.writeHead(302, { location: base });
        response.end();
        return;
      }
      if (!pathname.startsWith(base)) {
        fail(response, 404, 'not found');
        return;
      }

      const relativePath = pathname.slice(base.length);
      if (relativePath.includes('\0')) {
        fail(response, 400, 'bad request');
        return;
      }

      let filePath = resolve(root, relativePath || 'index.html');
      if (filePath !== root && !filePath.startsWith(root + sep)) {
        fail(response, 403, 'forbidden');
        return;
      }

      let info = await stat(filePath);
      if (info.isDirectory()) {
        filePath = resolve(filePath, 'index.html');
        info = await stat(filePath);
      }
      if (!info.isFile()) {
        throw new Error('not a file');
      }

      response.writeHead(200, {
        'cache-control': 'no-store',
        'content-length': info.size,
        'content-type':
          mimeTypes[extname(filePath).toLowerCase()] ??
          'application/octet-stream',
      });

      if (request.method === 'HEAD') {
        response.end();
      } else {
        createReadStream(filePath).pipe(response);
      }
    } catch {
      fail(response, 404, 'not found');
    }
  });
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const root = resolve(process.argv[2] ?? 'site');
  const port = Number(process.argv[3] ?? 5190);
  const rawBase = process.argv[4] ?? '/apex-riviera/';
  const base = `/${rawBase.replace(/^\/+|\/+$/g, '')}/`;
  const server = createStaticServer({ root, base });

  server.listen(port, '127.0.0.1', () => {
    const address = server.address();
    const actualPort =
      address && typeof address === 'object' ? address.port : port;
    console.log(`serving ${root} at http://127.0.0.1:${actualPort}${base}`);
  });
}
