/*
 * POST /api/teachers { token } → { teachers } — тэнхимийн бодит багш нарын лавлах.
 * Өгөгдөл зөвхөн KV-д ('dir:teachers', repo-д БИШ). Апп-д нэвтэрсэн бүх хэрэглэгчид (бүртгэлтэй болон demo) харагдана —
 * багийн шийдвэр (2026-12-07): demo горимд ч бодит лавлах харагдана, өөрөөр хэлбэл интернэтэд нээлттэй.
 * token илгээсэн бол хүчинтэй байх ёстой (хугацаа дууссан бол 401 → дахин нэвтрэх).
 * Өгөгдөл байхгүй бол хоосон жагсаалт → frontend demo (зохиомол) багш нарыг харуулна.
 */
const kv = require('./_kv.js');
const { verify } = require('./auth.js');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  if (b.token) {
    try {
      await verify(b.token);
    } catch (e) {
      return res.status(401).json({ error: e.message || 'Нэвтэрнэ үү.' });
    }
  }
  try {
    const list = await kv.get('dir:teachers');
    return res.status(200).json({ teachers: Array.isArray(list) ? list : [] });
  } catch (e) {
    console.error('teachers', e.message);
    return res.status(500).json({ error: 'Серверийн алдаа' });
  }
};
