/*
 * Локал dev сервер (суулгалт шаардахгүй, зөвхөн Node 20+).
 *   npm run dev   →  http://localhost:3000
 * - Статик файлуудыг үйлчилнэ
 * - POST /api/ai-г Vercel-ийн функцтэй ижил байдлаар ажиллуулна
 * - .env файлыг уншина (ANTHROPIC_API_KEY)
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

function loadEnv() {
  const f = path.join(__dirname, '.env');
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}
loadEnv();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};
const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 6_000_000) req.destroy(); // /api/stt-ийн бичлэг (base64) багтана
    });
    req.on('end', () => {
      try { resolve(JSON.parse(data || '{}')); } catch { resolve({}); }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const name = url.pathname.slice(5).replace(/[^a-z0-9_-]/gi, '');
    const file = path.join(ROOT, 'api', name + '.js');
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end('Not found'); }
    delete require.cache[require.resolve(file)];
    const handler = require(file);
    req.body = await readBody(req);
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (o) => {
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(o));
    };
    try { return await handler(req, res); } catch (e) {
      console.error(e);
      res.statusCode = 500;
      return res.end('error');
    }
  }
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  if (p === '/scan') p = '/scan.html'; // vercel.json-ий rewrite-тэй ижил
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT) || /[\\/]\.(env|git)/.test(file) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    return res.end('Not found');
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});

server.listen(PORT, () => {
  console.log(`ISMD Hub → http://localhost:${PORT}`);
  console.log(process.env.ANTHROPIC_API_KEY ? 'AI: Claude API түлхүүр олдлоо' : 'AI: ANTHROPIC_API_KEY байхгүй (.env үүсгэнэ үү). Demo fallback ашиглана.');
});
