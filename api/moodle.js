/*
 * POST /api/moodle — оюутны Moodle (.ics) хуанлийг серверт хадгалах (Track 4).
 *   { action: 'list',  token }          → { events, savedAt }
 *   { action: 'save',  token, events }  → { ok, count, savedAt }   (бүх жагсаалтыг солино)
 *   { action: 'clear', token }          → { ok }
 * - Зөвхөн бүртгэлтэй хэрэглэгч (/api/auth token). Хүн бүр зөвхөн өөрийнхөө өгөгдлийг харна.
 * - Moodle-ийн нууц үг огт хэрэглэхгүй: хэрэглэгч өөрөө экспортолсон .ics-ийн задалсан үр дүнг хадгална.
 * Өгөгдөл: api/_kv.js ('moodle:u:<userId>').
 */
const kv = require('./_kv.js');
const { verify } = require('./auth.js');

const MAX_EVENTS = 600;
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const iso = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);
const url = (v) => (typeof v === 'string' && /^https?:\/\//i.test(v) ? v.slice(0, 500) : '');

/** Клиентээс ирсэн үйл явдлыг шалгаж цэвэрлэнэ (буруу мөрийг алгасна). */
function clean(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  const seen = new Set();
  for (const e of list.slice(0, MAX_EVENTS)) {
    if (!e || typeof e !== 'object') continue;
    const uid = str(e.uid, 200), start = iso(e.start);
    if (!uid || !start || seen.has(uid)) continue;
    seen.add(uid);
    out.push({
      uid, start,
      end: iso(e.end),
      allDay: e.allDay === true,
      title: str(e.title, 300) || '(гарчиггүй)',
      description: str(e.description, 4000),
      location: str(e.location, 200),
      url: url(e.url),
      course: str(e.course, 80),
      modified: iso(e.modified),
      source: 'moodle-ics',
    });
  }
  return out;
}

class E extends Error { constructor(code, msg) { super(msg); this.code = code; } }

const actions = {
  async list(u) {
    const d = await kv.get('moodle:u:' + u.id);
    return { events: Array.isArray(d?.events) ? d.events : [], savedAt: d?.savedAt || null };
  },
  async save(u, b) {
    const events = clean(b.events);
    const savedAt = Date.now();
    await kv.set('moodle:u:' + u.id, { events, savedAt });
    return { ok: true, count: events.length, savedAt };
  },
  async clear(u) {
    await kv.set('moodle:u:' + u.id, { events: [], savedAt: Date.now() });
    return { ok: true };
  },
};

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const fn = Object.prototype.hasOwnProperty.call(actions, b.action) ? actions[b.action] : null;
  if (!fn) return res.status(400).json({ error: 'action буруу' });
  let user;
  try { user = await verify(b.token); } catch (e) { return res.status(401).json({ error: e.message || 'Нэвтэрнэ үү.' }); }
  try {
    return res.status(200).json(await fn(user, b));
  } catch (e) {
    if (e instanceof E) return res.status(e.code).json({ error: e.message });
    console.error('moodle', e.message);
    return res.status(500).json({ error: 'Серверийн алдаа' });
  }
};
module.exports.clean = clean;
