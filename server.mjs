#!/usr/bin/env node
/**
 * Local-only Stremio Wrapped server + Real-Debrid API proxy (zero dependencies).
 * Binds strictly to 127.0.0.1 so Real-Debrid requests bypass browser CORS locally
 * without sending your API token to any third-party server.
 *
 * Usage: node server.mjs [port]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || process.env.PORT || 3456);
const HOST = '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

async function readBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function fetchRdEndpointPaginated(endpoint, token, maxPages = 10, limit = 500) {
  const all = [];
  for (let page = 1; page <= maxPages; page++) {
    const url = `https://api.real-debrid.com/rest/1.0/${endpoint}?limit=${limit}&page=${page}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (res.status === 204) break;
    if (!res.ok) {
      let errMsg = `Real-Debrid API returned HTTP ${res.status}`;
      try {
        const errJson = await res.json();
        if (errJson && errJson.error) errMsg = `Real-Debrid: ${errJson.error}`;
      } catch (_e) {
        // ignore
      }
      const err = new Error(errMsg);
      err.status = res.status;
      throw err;
    }

    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    all.push(...batch);

    const totalHeader = Number(res.headers.get('x-total-count') || 0);
    if (batch.length < limit || (totalHeader > 0 && all.length >= totalHeader)) {
      break;
    }
  }
  return all;
}

function sanitizeRdDownload(item) {
  return {
    id: item.id,
    filename: item.filename,
    mimeType: item.mimeType || '',
    filesize: Number(item.filesize) || 0,
    streamable: item.streamable ? 1 : 0,
    generated: item.generated || ''
  };
}

function sanitizeRdTorrent(item) {
  return {
    id: item.id,
    filename: item.filename,
    bytes: Number(item.bytes) || 0,
    status: item.status || '',
    added: item.added || '',
    ended: item.ended || ''
  };
}

async function handleRealDebridFetch(req, res) {
  try {
    const raw = await readBody(req);
    const body = JSON.parse(raw || '{}');
    const token = String(body.token || '').trim();
    if (!token) {
      return sendJson(res, 400, { error: 'Missing Real-Debrid API token.' });
    }

    const [downloadsRaw, torrentsRaw, userRaw] = await Promise.all([
      fetchRdEndpointPaginated('downloads', token, 10, 500),
      fetchRdEndpointPaginated('torrents', token, 6, 500).catch(() => []),
      fetch('https://api.real-debrid.com/rest/1.0/user', {
        headers: { Authorization: `Bearer ${token}` }
      }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    ]);

    return sendJson(res, 200, {
      source: 'real-debrid',
      downloads: downloadsRaw.map(sanitizeRdDownload),
      torrents: torrentsRaw.map(sanitizeRdTorrent),
      user: {
        username: (userRaw && userRaw.username) ? String(userRaw.username) : 'Real-Debrid Streamer'
      }
    });
  } catch (err) {
    const status = err.status === 401 || err.status === 403 ? 401 : 500;
    return sendJson(res, status, { error: err.message || 'Failed to fetch Real-Debrid history.' });
  }
}

export function createAppServer() {
  return http.createServer(async (req, res) => {
    const urlObj = new URL(req.url || '/', `http://${HOST}:${PORT}`);
    const pathname = urlObj.pathname;

    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, realDebridProxy: true });
    }

    if (req.method === 'POST' && pathname === '/api/realdebrid') {
      return handleRealDebridFetch(req, res);
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      res.end('Method Not Allowed');
      return;
    }

    // Serve static files safely inside __dirname
    const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const fullPath = path.resolve(__dirname, relPath);
    if (!fullPath.startsWith(__dirname + path.sep) && fullPath !== __dirname) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.stat(fullPath, (statErr, stat) => {
      if (statErr || !stat.isFile()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store'
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(fullPath).pipe(res);
    });
  });
}

// Start server when run directly
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createAppServer();
  server.listen(PORT, HOST, () => {
    console.log(`Stremio Wrapped running at http://${HOST}:${PORT}`);
    console.log('Local Real-Debrid proxy active on /api/realdebrid (127.0.0.1 only)');
  });
}
