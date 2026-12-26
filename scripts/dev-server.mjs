import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const useDist = process.argv.includes('--dist');
const staticRoot = useDist ? path.join(root, 'dist') : root;
const port = Number(process.env.PORT || 3000);

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const key = match[1];
    if (Object.prototype.hasOwnProperty.call(process.env, key)) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadEnvFile(path.join(root, '.env.local'));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function sendJson(res, statusCode, payload) {
  if (res.writableEnded) return;
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 30 * 1024 * 1024) {
      const error = new Error('Payload too large.');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    const error = new Error('Invalid JSON body.');
    error.statusCode = 400;
    throw error;
  }
}

async function handleApi(req, res, url) {
  const rel = url.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
  if (!rel || rel.includes('..') || rel.startsWith('_')) {
    return sendJson(res, 404, { error: 'Not found.' });
  }
  const file = path.join(root, 'api', `${rel}.js`);
  const apiRoot = path.join(root, 'api');
  if (!file.startsWith(apiRoot + path.sep) || !existsSync(file)) {
    return sendJson(res, 404, { error: 'Not found.' });
  }

  let body = {};
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    try {
      body = await readJsonBody(req);
    } catch (error) {
      return sendJson(res, error.statusCode || 400, { error: error.message });
    }
  }

  const query = Object.fromEntries(url.searchParams.entries());
  const request = {
    method: req.method,
    url: req.url,
    headers: req.headers,
    query,
    body,
  };

  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      sendJson(res, this.statusCode, payload);
      return this;
    },
    setHeader(key, value) {
      res.setHeader(key, value);
      return this;
    },
    end(...args) {
      res.end(...args);
      return this;
    },
  };

  try {
    const moduleUrl = `${pathToFileURL(file).href}?t=${Date.now()}`;
    const mod = await import(moduleUrl);
    if (typeof mod.default !== 'function') {
      return sendJson(res, 500, { error: 'API route has no default export.' });
    }
    await mod.default(request, response);
  } catch (error) {
    console.error('API ERROR:', error?.message, error?.stack);
    sendJson(res, 500, { error: 'Internal server error: ' + (error?.message || 'unknown') });
  }
}

function handleStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.end('Method not allowed');
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.statusCode = 400;
    return res.end('Bad request');
  }

  let relative = pathname.replace(/^\/+/, '');
  if (!relative || relative.endsWith('/')) relative += 'index.html';

  const file = path.resolve(staticRoot, relative);
  if (!file.startsWith(staticRoot + path.sep) && file !== staticRoot) {
    res.statusCode = 403;
    return res.end('Forbidden');
  }

  let target = file;
  if (existsSync(target) && statSync(target).isDirectory()) {
    target = path.join(target, 'index.html');
  }
  if (!existsSync(target)) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.end('Not found');
  }

  const ext = path.extname(target).toLowerCase();
  res.statusCode = 200;
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-cache');
  if (req.method === 'HEAD') return res.end();
  res.end(readFileSync(target));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    await handleApi(req, res, url);
    return;
  }
  handleStatic(req, res, url);
});

server.listen(port, '0.0.0.0', () => {
  const mode = useDist ? 'preview (dist/)' : 'development';
  console.log(`Checklitz ${mode} server running at http://localhost:${port}`);
});
