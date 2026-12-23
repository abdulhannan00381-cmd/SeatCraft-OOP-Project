// HTTP layer: static files from public/ and a small JSON API.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
};

// Files are read once at start and served by exact path, so nothing else can be reached.
function loadFiles(root) {
  const files = new Map();
  for (const f of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!f.isFile() || !TYPES[extname(f.name)]) continue;
    const full = join(f.parentPath, f.name), body = readFileSync(full);
    const url = '/' + relative(root, full).replaceAll('\\', '/').replace(/(^|\/)index\.html$/, '$1');
    files.set(url, { body, type: TYPES[extname(f.name)], etag: `"${createHash('sha256').update(body).digest('hex').slice(0, 20)}"` });
  }
  return files;
}

async function readJson(req) {
  let size = 0; const parts = [];
  for await (const p of req) { if ((size += p.length) > 20000) throw new Error('too large'); parts.push(p); }
  const v = JSON.parse(Buffer.concat(parts).toString('utf8'));
  if (!v || typeof v !== 'object') throw new Error('not an object');
  return v;
}

export function httpServer(office, root) {
  const files = loadFiles(root);
  return createServer(async (req, res) => {
    const send = (status, body, headers = {}) => { res.writeHead(status, { ...HEADERS, ...headers }); res.end(body); };
    const json = (status, value, headers = {}) => send(status, JSON.stringify(value), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
    const path = req.url.split('?')[0];

    if (!path.startsWith('/api/')) {
      const file = files.get(path);
      if (!file) return files.has(path + '/') ? send(301, '', { Location: path + '/' }) : send(404, 'Not found', { 'Content-Type': 'text/plain' });
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, '');
      const headers = { 'Content-Type': file.type, 'Cache-Control': 'no-cache', ETag: file.etag };
      if (req.headers['if-none-match']?.replace(/^W\//, '') === file.etag) return send(304, undefined, headers);
      return send(200, req.method === 'HEAD' ? undefined : file.body, headers);
    }

    // Other websites cannot send this header without permission, which blocks forged requests.
    if (req.method !== 'POST' || req.headers['x-seatcraft'] !== '1') return json(400, { error: 'bad request' });
    let body;
    try { body = await readJson(req); } catch { return json(400, { error: 'bad request' }); }
    const guest = body.guest, edition = body.edition;
    if (!office.editions.includes(edition) || typeof guest !== 'string' || !/^[0-9a-f]{64}$/.test(guest)) return json(400, { error: 'bad request' });

    const cookie = (value, age) => ({ 'Set-Cookie': `seatcraft=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${process.env.DB_HOST ? '; Secure' : ''}` });
    const session = /(?:^|;\s*)seatcraft=([0-9a-f]{64})/.exec(req.headers.cookie || '')?.[1] || '';
    // Hostinger sets X-Real-IP itself. X-Forwarded-For can be faked by the caller.
    const ip = String(req.headers['x-real-ip'] || req.socket.remoteAddress);
    const who = { edition, guest, session, ip };
    try {
      await office.start();
      if (path === '/api/state') return json(200, { state: await office.state(who, body.version) });
      if (path === '/api/command') return json(200, await office.command(who, body.name, body.args));
      if (path === '/api/login' || path === '/api/setup') {
        const r = path === '/api/login' ? await office.login(ip, body.password) : await office.setup(ip, body.code, body.password);
        const state = await office.state({ ...who, session: r.session || session });
        return json(200, { result: { ok: r.ok, message: r.message }, state }, r.ok ? cookie(r.session, r.maxAge) : {});
      }
      if (path === '/api/logout') {
        await office.logout(session);
        return json(200, { result: { ok: true, message: '' }, state: await office.state({ ...who, session: '' }) }, cookie('', 0));
      }
      return json(404, { error: 'not found' });
    } catch (e) {
      console.error(path, e.message);
      return json(500, { error: 'server error' });
    }
  });
}
