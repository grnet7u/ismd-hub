/*
 * POST /api/auth — ISMD Hub-ийн өөрийн бүртгэл (UFE/Moodle нууц үг БИШ).
 *   { action: 'register', email, password, name, role: 'student'|'teacher', code? } → { token, user }
 *   { action: 'login', email, password } → { token, user }
 *   { action: 'me', token } → { user }
 * - Нууц үг scrypt (16 байт salt) hash-аар хадгалагдана; эх нууц үг хаана ч хадгалагдахгүй, лог-д гарахгүй.
 * - Имэйл баталгаажуулалт байхгүй (demo). Дүрийг хэрэглэгч өөрөө сонгоно → багш гэж худал бүртгүүлж болно (demo-гийн хязгаар).
 * - Token: id.exp.HMAC (7 хоног). Өгөгдөл: api/_kv.js (Supabase kv_store / Upstash / санах ой).
 */
const crypto = require('node:crypto');
const kv = require('./_kv.js');

const TOKEN_S = 7 * 86400;
const ROLES = ['student', 'teacher'];
// AUTH_SECRET байхгүй бол service role түлхүүрээс гаргана; аль аль нь байхгүй (локал санах ой) бол процесс бүрт шинэ.
const SECRET = process.env.AUTH_SECRET
  || (process.env.SUPABASE_SERVICE_ROLE_KEY && crypto.createHash('sha256').update('ismd-auth:' + process.env.SUPABASE_SERVICE_ROLE_KEY).digest('hex'))
  || (globalThis.__ismdAuthSecret ||= crypto.randomBytes(32).toString('hex')); // dev-server модулийг дахин ачаалдаг тул процесст нэг

const hits = new Map();
function limited(ip, max = 20) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > max;
}

const hmac = (s) => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, salt, 64, (e, k) => (e ? no(e) : ok(k.toString('base64')))));
const text = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const emailOf = (v) => (typeof v === 'string' ? v.trim().toLowerCase().slice(0, 120) : '');

class E extends Error { constructor(code, msg) { super(msg); this.code = code; } }

const pub = (u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, code: u.code || '' });
function sign(id) {
  const exp = Math.floor(Date.now() / 1000) + TOKEN_S;
  return `${id}.${exp}.${hmac(`${id}.${exp}`)}`;
}
async function verify(token) {
  const [id, exp, sig] = String(token || '').split('.');
  if (!id || !sig || !eq(hmac(`${id}.${exp}`), sig) || Number(exp) < Date.now() / 1000) throw new E(401, 'Нэвтрэх хугацаа дууссан. Дахин нэвтэрнэ үү.');
  const u = /^u_[A-Za-z0-9_-]{6,24}$/.test(id) ? await kv.get('auth:u:' + id) : null;
  if (!u) throw new E(401, 'Хэрэглэгч олдсонгүй. Дахин нэвтэрнэ үү.');
  return u;
}

const actions = {
  async register(b) {
    const email = emailOf(b.email), name = text(b.name, 60), role = b.role, code = text(b.code, 20).toUpperCase();
    const password = typeof b.password === 'string' ? b.password : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new E(400, 'Имэйл хаягаа зөв оруулна уу.');
    if (password.length < 8 || password.length > 128) throw new E(400, 'Нууц үг 8–128 тэмдэгт байна.');
    if (name.length < 2) throw new E(400, 'Нэрээ оруулна уу.');
    if (!ROLES.includes(role)) throw new E(400, 'Дүрээ сонгоно уу (оюутан эсвэл багш).');
    if (role === 'student' && !/^[A-Z0-9]{5,20}$/.test(code)) throw new E(400, 'Оюутны кодоо оруулна уу (жишээ: B23SM0101).');
    const id = 'u_' + crypto.randomBytes(9).toString('base64url');
    if (!(await kv.hsetnx('auth:email', email, id))) throw new E(409, 'Энэ имэйлээр бүртгэл аль хэдийн үүссэн байна. Нэвтэрнэ үү.');
    const salt = crypto.randomBytes(16).toString('base64');
    const u = { id, email, name, role, code: role === 'student' ? code : '', salt, hash: await scrypt(password, salt), createdAt: Date.now() };
    await kv.set('auth:u:' + id, u);
    return { token: sign(id), user: pub(u) };
  },
  async login(b) {
    const email = emailOf(b.email), password = typeof b.password === 'string' ? b.password : '';
    // shortcut: имэйл→id-г бүтэн hash-аас уншина; хэдэн мянган хэрэглэгч хүртэл хангалттай, түүнээс олон бол HGET нэмнэ.
    const id = (await kv.hgetall('auth:email'))[email];
    const u = id ? await kv.get('auth:u:' + id) : null;
    const hash = await scrypt(password, u ? u.salt : 'no-user-salt'); // хэрэглэгч байхгүй ч ижил хугацаа зарцуулна
    if (!u || !eq(hash, u.hash)) throw new E(401, 'Имэйл эсвэл нууц үг буруу байна.');
    return { token: sign(u.id), user: pub(u) };
  },
  async me(b) {
    return { user: pub(await verify(b.token)) };
  },
};

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'x').toString().split(',')[0].trim();
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  if (b.action !== 'me' && limited(ip)) return res.status(429).json({ error: 'Хэт олон оролдлого. 1 минут хүлээгээд дахин оролдоно уу.' });
  const fn = Object.prototype.hasOwnProperty.call(actions, b.action) ? actions[b.action] : null;
  if (!fn) return res.status(400).json({ error: 'action буруу' });
  try {
    return res.status(200).json(await fn(b));
  } catch (e) {
    if (e instanceof E) return res.status(e.code).json({ error: e.message });
    console.error('auth', e.message);
    return res.status(500).json({ error: 'Серверийн алдаа' });
  }
};
module.exports.verify = verify; // api/teachers.js нэвтэрсэн эсэхийг шалгахад
