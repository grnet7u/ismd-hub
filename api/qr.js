/*
 * POST /api/qr   — утсаар QR уншуулж ирц бүртгэх сервер (4.5 FR-E1…E5)
 *   { action, ... } → JSON
 *
 * Багш (сешн үүсгэсэн хөтөч): create → { id, key }. Цаашид key-ээр: token, list, close, manual, remove.
 * Оюутан (утас): start { id, t } → { ticket } ; компьютер: startCode { pin } (QR-ийн доорх 6 оронтой код, 20 сек тутам солигдоно) → { ticket } ;  submit { ticket, authToken, lat, lng, accuracy, noLocation?, deviceId }.
 * - Код, нэрийг оюутны НЭВТЭРСЭН ПРОФАЙЛААС (/api/auth token) авна; гараар бичсэнийг хүлээж авахгүй.
 * - Нэг профайл нэг сешнд нэг л удаа (профайлын id болон оюутны кодоор).
 *
 * - QR 20 секунд тутам солигдоно (HMAC, одоогийн + өмнөх цонх хүчинтэй).
 * - Оюутан QR уншуулсны дараа 3 минутын "тасалбар" авна (нэр бичих, байршил зөвшөөрөх хугацаа).
 * - Байршил: багшийн байршлаас radius (анхдагч 150 м) + GPS-ийн нарийвчлал (≤100 м) дотор байх ёстой.
 * - Нэг оюутан нэг сешнд нэг удаа; нэг утаснаас нэг л оюутан. Цагийг сервер өгнө.
 * Өгөгдөл: api/_kv.js (Upstash Redis эсвэл санах ой).
 */
const crypto = require('node:crypto');
const kv = require('./_kv.js');
const { verify: verifyUser } = require('./auth.js');

const ROTATE_S = 20;
const TICKET_S = 180;
const OPEN_H = 4;
const MAX_ACC_ALLOW = 100;

const hits = new Map();
function limited(ip, max = 60) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > max;
}

const rnd = (n) => crypto.randomBytes(n).toString('base64url');
const sha = (s) => crypto.createHash('sha256').update(s).digest('base64url');
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest('base64url');
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const win = (now = Date.now()) => Math.floor(now / 1000 / ROTATE_S);
const tokenFor = (s, w) => hmac(s.salt, `${s.id}:${w}`).slice(0, 12);
/** Компьютерээс бичих 6 оронтой код — QR-тэй ижил 20 сек цонхонд солигдоно. */
const pinFor = (s, w) => String(parseInt(crypto.createHmac('sha256', s.salt).update(`pin:${s.id}:${w}`).digest('hex').slice(0, 12), 16) % 1e6).padStart(6, '0');
const pinHits = new Map();
function pinLimited(ip, max = 10) { // кодоор оролдохыг IP тутамд минутад 10 удаа хүртэл (таах халдлагаас)
  const now = Date.now();
  const arr = (pinHits.get(ip) || []).filter((t) => now - t < 60_000);
  arr.push(now);
  pinHits.set(ip, arr);
  return arr.length > max;
}
const ticketOf = (s) => {
  const exp = Math.floor(Date.now() / 1000) + TICKET_S;
  return { ticket: `${s.id}.${exp}.${hmac(s.salt, `ticket:${s.id}:${exp}`)}`, course: s.course, title: s.title, checksLocation: s.lat != null };
};
const text = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const codeOf = (v) => (typeof v === 'string' ? v.replace(/\s+/g, '').toUpperCase().slice(0, 32) : '');
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function haversine(a, b) {
  const R = 6371000, r = (d) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

class E extends Error { constructor(code, msg) { super(msg); this.code = code; } }

const isOpen = (s, now = Date.now()) => !s.closedAt && now - (s.openedAt || s.createdAt) < OPEN_H * 3600_000;
const pub = (s) => ({ id: s.id, course: s.course, title: s.title, radius: s.radius, checksLocation: s.lat != null, createdAt: s.createdAt, open: isOpen(s), persistent: kv.persistent() });

async function load(id) {
  const s = typeof id === 'string' && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? await kv.get('qr:s:' + id) : null;
  if (!s) throw new E(404, 'Ирцийн сешн олдсонгүй.');
  return s;
}
async function teacher(b) {
  const s = await load(b.id);
  if (!eq(sha(String(b.key || '')), s.keyHash)) throw new E(403, 'Энэ сешнийг удирдах эрхгүй байна.');
  return s;
}
async function records(id) {
  const o = await kv.hgetall('qr:r:' + id);
  return Object.values(o).sort((a, b) => a.at - b.at);
}

/** QR-д орох сайтын хаяг: PUBLIC_BASE_URL, эсвэл localhost-оор нээсэн бол Mac-ийн LAN IP (утас хүрэх хаяг). */
function baseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) return process.env.PUBLIC_BASE_URL.replace(/\/+$/, '');
  const host = String(req.headers.host || '');
  const [name, port] = host.split(':');
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(name)) return null; // Vercel/LAN: хөтчийн хаяг зөв
  const nets = Object.values(require('node:os').networkInterfaces()).flat();
  const lan = nets.find((n) => n && n.family === 'IPv4' && !n.internal);
  return lan ? `http://${lan.address}${port ? ':' + port : ''}` : null;
}

const actions = {
  async origin(b, req) {
    return { base: baseUrl(req) };
  },
  async create(b) {
    const course = text(b.course, 80);
    if (!course) throw new E(400, 'Хичээлийн нэрийг оруулна уу.');
    const radius = Math.round(Number(b.radius) || 150);
    if (radius < 20 || radius > 5000) throw new E(400, 'Зай 20–5000 м байна.');
    const lat = num(b.lat), lng = num(b.lng);
    const hasLoc = lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    const key = rnd(18);
    const s = { id: rnd(6), course, title: text(b.title, 120), radius, lat: hasLoc ? lat : null, lng: hasLoc ? lng : null, salt: rnd(24), keyHash: sha(key), createdAt: Date.now(), closedAt: null };
    await kv.set('qr:s:' + s.id, s);
    await kv.hset('qr:open', s.id, String(s.createdAt)); // 6 оронтой кодоор хайх нээлттэй сешнүүдийн жагсаалт
    return { id: s.id, key, session: pub(s) };
  },
  async token(b) {
    const s = await teacher(b);
    if (!isOpen(s)) return { open: false };
    const now = Date.now(), w = win(now);
    await kv.hset('qr:open', s.id, String(s.createdAt)); // хуучин сешнүүдийг ч жагсаалтад нэмнэ
    return { open: true, token: tokenFor(s, w), pin: pinFor(s, w), nextChangeMs: (w + 1) * ROTATE_S * 1000 - now, periodMs: ROTATE_S * 1000 };
  },
  async list(b) {
    const s = await teacher(b);
    return { session: pub(s), records: await records(s.id) };
  },
  async close(b) {
    const s = await teacher(b);
    s.closedAt = b.reopen ? null : Date.now();
    if (b.reopen) s.openedAt = Date.now();
    await kv.set('qr:s:' + s.id, s);
    if (b.reopen) await kv.hset('qr:open', s.id, String(s.createdAt)); else await kv.hdel('qr:open', s.id);
    return { session: pub(s) };
  },
  async manual(b) {
    const s = await teacher(b);
    const code = codeOf(b.code), name = text(b.name, 80);
    if (!code || !name) throw new E(400, 'Оюутны код, нэрийг оруулна уу.');
    await kv.hset('qr:r:' + s.id, code, { code, name, at: Date.now(), source: 'manual', distance: null });
    return { ok: true };
  },
  async remove(b) {
    const s = await teacher(b);
    const code = codeOf(b.code);
    const rec = (await kv.hgetall('qr:r:' + s.id))[code];
    await kv.hdel('qr:r:' + s.id, code);
    if (rec?.device) await kv.hdel('qr:d:' + s.id, rec.device);
    if (rec?.uid) await kv.hdel('qr:u:' + s.id, rec.uid);
    return { ok: true };
  },
  async start(b) {
    const s = await load(b.id);
    if (!isOpen(s)) throw new E(410, 'Энэ хичээлийн ирц хаагдсан байна.');
    const w = win();
    if (![w, w - 1].some((x) => eq(tokenFor(s, x), b.t || ''))) throw new E(410, 'QR кодын хугацаа дууссан. Багшийн дэлгэц дээрх шинэ QR-г уншуулна уу.');
    return ticketOf(s);
  },
  async startCode(b, req) {
    const ip = (req?.headers?.['x-forwarded-for'] || req?.socket?.remoteAddress || 'x').toString().split(',')[0].trim();
    if (pinLimited(ip)) throw new E(429, 'Хэт олон оролдлого. 1 минут хүлээгээд дахин оролдоно уу.');
    const pin = String(b.pin || '').replace(/\D/g, '');
    if (pin.length !== 6) throw new E(400, '6 оронтой кодоо оруулна уу.');
    const w = win();
    const ids = Object.keys(await kv.hgetall('qr:open'));
    for (const id of ids) {
      const s = await kv.get('qr:s:' + id);
      if (!s || !isOpen(s)) { await kv.hdel('qr:open', id); continue; }
      if ([w, w - 1].some((x) => eq(pinFor(s, x), pin))) return ticketOf(s);
    }
    throw new E(410, 'Код буруу эсвэл хугацаа нь дууссан. Багшийн дэлгэц дээрх шинэ кодыг оруулна уу.');
  },
  async submit(b) {
    const [id, exp, sig] = String(b.ticket || '').split('.');
    const s = await load(id).catch(() => { throw new E(410, 'Хугацаа дууссан. QR-г дахин уншуулна уу.'); });
    if (!sig || !eq(hmac(s.salt, `ticket:${id}:${exp}`), sig) || Number(exp) < Date.now() / 1000) throw new E(410, 'Хугацаа дууссан. QR-г дахин уншуулна уу.');
    if (!isOpen(s)) throw new E(410, 'Энэ хичээлийн ирц хаагдсан байна.');
    let user;
    try { user = await verifyUser(b.authToken); } catch { throw new E(401, 'Профайлаараа нэвтэрч байж ирц өгнө.'); }
    if (user.role !== 'student') throw new E(403, 'Зөвхөн оюутны профайлаар ирц өгнө.');
    const code = codeOf(user.code), name = text(user.name, 80);
    if (code.length < 3) throw new E(400, 'Профайлд оюутны код алга. Оюутны кодтой бүртгэлээр нэвтэрнэ үү.');
    const device = typeof b.deviceId === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(b.deviceId) ? b.deviceId : null;
    let distance = null, unverified = false;
    if (s.lat != null) {
      const lat = num(b.lat), lng = num(b.lng);
      // Утас байршил өгөхгүй (iPhone-ий зөвшөөрөл гэх мэт) үед: бүртгэнэ, гэхдээ "байршилгүй" гэж тэмдэглээд багш шалгана.
      // QR 20 сек тутам солигддог + нэг утаснаас нэг оюутан тул ангид байхгүй хүн ашиглахад хэцүү хэвээр.
      if ((lat == null || lng == null) && b.noLocation === true) unverified = true;
      else if (lat == null || lng == null) throw new E(400, 'Байршлын зөвшөөрөл хэрэгтэй. Утасныхаа тохиргооноос байршлыг зөвшөөрөөд дахин оролдоно уу.');
      if (!unverified) distance = haversine(s, { lat, lng });
      if (!unverified && distance > s.radius + Math.min(num(b.accuracy) || 0, MAX_ACC_ALLOW)) {
        throw new E(403, `Та хичээлийн байрнаас ${Math.round(distance)} м зайтай байна (зөвшөөрөгдөх ${s.radius} м). Ангидаа ирээд дахин оролдоно уу.`);
      }
    }
    const existing = (await kv.hgetall('qr:r:' + s.id))[code];
    if (existing) return { ok: true, already: true, at: existing.at, course: s.course, code, name: existing.name };
    // Нэг профайл → нэг удаа (өөр код руу шилжүүлсэн ч давхар бүртгэхгүй)
    if (!(await kv.hsetnx('qr:u:' + s.id, user.id, code))) {
      const prev = (await kv.hgetall('qr:u:' + s.id))[user.id];
      const rec0 = (await kv.hgetall('qr:r:' + s.id))[prev];
      return { ok: true, already: true, at: rec0?.at || Date.now(), course: s.course, code: prev, name };
    }
    if (device && !(await kv.hsetnx('qr:d:' + s.id, device, code))) {
      const owner = (await kv.hgetall('qr:d:' + s.id))[device];
      if (owner !== code) throw new E(409, 'Энэ утаснаас өөр оюутан аль хэдийн бүртгүүлсэн байна. Нэг утаснаас нэг л оюутан.');
    }
    const rec = { code, name, uid: user.id, at: Date.now(), source: unverified ? 'qr-noloc' : 'qr', distance: distance == null ? null : Math.round(distance), device, ...(unverified ? { unverified: true } : {}) };
    const fresh = await kv.hsetnx('qr:r:' + s.id, code, rec);
    return { ok: true, already: !fresh, at: rec.at, course: s.course, unverified, code, name };
  },
};

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'x').toString().split(',')[0].trim();
  if (limited(ip)) return res.status(429).json({ error: 'Хэт олон хүсэлт. Түр хүлээгээд дахин оролдоно уу.' });
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const fn = Object.prototype.hasOwnProperty.call(actions, b.action) ? actions[b.action] : null;
  if (!fn) return res.status(400).json({ error: 'action буруу' });
  try {
    return res.status(200).json(await fn(b, req));
  } catch (e) {
    if (e instanceof E) return res.status(e.code).json({ error: e.message });
    console.error('qr', e);
    return res.status(500).json({ error: 'Серверийн алдаа' });
  }
};
module.exports._test = { tokenFor, win, haversine };
