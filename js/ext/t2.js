/*
 * Track 2 нэмэлт өгөгдөл: Зар, Нүүрний пост, оюутны профайл (Chatly-гийн хэсгүүдээс).
 * state.ext.t2 дор хадгална (store.js-ийг засахгүй, seed-ийг өөрчлөхгүй). Demo: localStorage.
 */
import { get, update } from '../store.js';

export const AD_CATEGORIES = [
  { id: 'lessons', label: 'Хичээл, лекц', emoji: '📚' },
  { id: 'services', label: 'Үйлчилгээ', emoji: '🛠️' },
  { id: 'jobs', label: 'Ажил', emoji: '💼' },
  { id: 'sale', label: 'Худалдаа', emoji: '🏷️' },
  { id: 'housing', label: 'Байр', emoji: '🏠' },
  { id: 'events', label: 'Арга хэмжээ', emoji: '🎉' },
  { id: 'other', label: 'Бусад', emoji: '📌' },
];
export const categoryOf = (id) => AD_CATEGORIES.find((c) => c.id === id) || AD_CATEGORIES[AD_CATEGORIES.length - 1];
export const MAX_AD_IMAGES = 4;
export const MAX_LINKS = 5;

const rid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function seedT2() {
  const now = Date.now();
  return {
    ads: [
      { id: 'ad1', uid: 's2', title: 'Python хичээл заана (эхлэгчдэд)', body: 'Долоо хоногт 2 удаа, 1.5 цаг. Даалгавар, төсөл дээр туслана.', category: 'lessons', price: '25,000₮ / цаг', location: 'C корпус', contact: '9911xxxx', images: [], at: now - 3600e3 * 5 },
      { id: 'ad2', uid: 's3', title: 'Статистикийн ном зарна', body: 'Бараг шинэ, тэмдэглэлгүй. 2-р курсийн хичээлд хэрэгтэй.', category: 'sale', price: '18,000₮', location: 'Номын сан', contact: 'чатаар', images: [], at: now - 3600e3 * 26 },
      { id: 'ad3', uid: 's4', title: 'Hackathon-д баг хайж байна', body: 'Frontend мэддэг 1-2 хүн хэрэгтэй. 12-р сарын 14.', category: 'events', price: null, location: 'Онлайн', contact: 'ISMD Hub чат', images: [], at: now - 3600e3 * 50 },
    ],
    posts: [
      { id: 'hp1', uid: 's2', text: 'Өнөөдөр ИСМД-ийн лабд шинэ компьютерууд суулаа 🎉', images: [], at: now - 3600e3 * 2, likes: ['s3'], comments: [{ uid: 's3', text: 'Гоё!', at: now - 3600e3 }], saved: [] },
    ],
    profiles: {},
  };
}

function seedV2(t) {
  const now = Date.now();
  t.posts.push(
    { id: 'hp2', uid: 's1', text: 'MKT221-ийн кейс шинжилгээгээ дуусгалаа 🎉 Маргааш багтайгаа танилцуулна.', images: [], at: now - 3600e3 * 20, likes: ['s2', 's3', 's4'], comments: [{ uid: 's2', text: 'Амжилт!', at: now - 3600e3 * 19 }], saved: [] },
    { id: 'hp3', uid: 's1', text: 'ISMD Hub-ийн демо дээр ажиллаж байна. QR ирц утсаар ажилладаг боллоо 📱', images: [], at: now - 3600e3 * 3, likes: ['s2'], comments: [], saved: [] },
  );
  t.ads.push({ id: 'ad4', uid: 's1', title: 'Excel, PowerBI-д туслана', body: 'Тайлан, dashboard хийхэд туслана. Оюутнуудад хямд.', category: 'services', price: '15,000₮ / цаг', location: 'Номын сан', contact: 'ISMD Hub чат', images: [], at: now - 3600e3 * 30 });
  t.profiles.s1 = { bio: 'ИСМД-ийн оюутан · Өгөгдөл, UX-д дуртай ☕\nHackathon-ууд, баг ажиллагаа.', skills: ['Excel', 'Power BI', 'Figma', 'SQL', 'Python'], links: ['https://github.com/example'], ...(t.profiles.s1 || {}) };
  t.seededV2 = true;
}

export function t2() {
  const s = get();
  if (!s.ext?.t2) update((st) => { (st.ext ||= {}).t2 = seedT2(); });
  if (!get().ext.t2.seededV2) update((st) => seedV2(st.ext.t2));
  return get().ext.t2;
}
const mut = (fn) => update((st) => { (st.ext ||= {}); st.ext.t2 ||= seedT2(); fn(st.ext.t2, st); });

// ---------- Профайл ----------
export function profileOf(uidv) {
  const s = get();
  const u = s.users[uidv] || { name: 'Хэрэглэгч' };
  const p = t2().profiles[uidv] || {};
  const username = p.username || (u.code ? u.code.toLowerCase() : uidv);
  return { uid: uidv, name: p.name || u.name, username, avatar: p.avatar || null, bio: p.bio || '', links: p.links || [], skills: p.skills || [], languages: p.languages || [], projects: p.projects || [], code: u.code || '', role: u.role, verified: u.role === 'teacher' };
}
export const saveProfile = (uidv, patch) => mut((t) => { t.profiles[uidv] = { ...(t.profiles[uidv] || {}), ...patch }; });

// ---------- Зар ----------
export function listAds({ q = '', category = '', author = '' } = {}) {
  const needle = q.trim().toLowerCase();
  return t2().ads
    .filter((a) => (!category || a.category === category) && (!author || a.uid === author))
    .filter((a) => !needle || `${a.title} ${a.body} ${a.location || ''}`.toLowerCase().includes(needle))
    .sort((a, b) => b.at - a.at);
}
export function createAd(uidv, d) {
  const id = rid('ad');
  mut((t) => t.ads.unshift({ id, uid: uidv, title: d.title, body: d.body, category: d.category, price: d.price || null, location: d.location || null, contact: d.contact || null, images: (d.images || []).slice(0, MAX_AD_IMAGES), at: Date.now() }));
  return id;
}
export const deleteAd = (uidv, id) => mut((t) => { t.ads = t.ads.filter((a) => !(a.id === id && a.uid === uidv)); });

// ---------- Нүүрний пост ----------
export const homePosts = (author = '') => t2().posts.filter((p) => !author || p.uid === author).sort((a, b) => b.at - a.at);
export const createPost = (uidv, text, images = []) => mut((t) => t.posts.unshift({ id: rid('hp'), uid: uidv, text, images: images.slice(0, 4), at: Date.now(), likes: [], comments: [], saved: [] }));
export const deletePost = (uidv, id) => mut((t) => { t.posts = t.posts.filter((p) => !(p.id === id && p.uid === uidv)); });
const toggleIn = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
export const toggleLikePost = (uidv, id) => mut((t) => { const p = t.posts.find((x) => x.id === id); if (p) p.likes = toggleIn(p.likes, uidv); });
export const toggleSavePost = (uidv, id) => mut((t) => { const p = t.posts.find((x) => x.id === id); if (p) p.saved = toggleIn(p.saved || [], uidv); });
export const commentPost = (uidv, id, text) => mut((t) => { const p = t.posts.find((x) => x.id === id); if (p) p.comments.push({ uid: uidv, text, at: Date.now() }); });

/** Зургийг жижигрүүлж dataURL болгоно (localStorage-д багтаах). */
export function fileToDataUrl(file, max = 900) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/** Chatly-гийн timeAgo-той ижил. */
export function timeAgo(ts) {
  const s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return 'саяхан';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} мин`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} цаг`;
  const d = Math.floor(h / 24);
  return d < 7 ? `${d} өдөр` : new Date(ts).toLocaleDateString('mn-MN');
}

/** Шинэ хэсгүүдийн нийтлэг загвар (Track 1-ийн styles.css-ийг засахгүй). */
export const T2_CSS = `
.t2-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px}
.t2-head h2{margin:0}
.t2-search{flex:1 1 220px;display:flex;align-items:center;gap:8px;background:#fff;border:1px solid var(--line,#e6e2d6);border-radius:999px;padding:9px 14px}
.t2-search input{border:none;outline:none;flex:1;background:transparent;font:inherit;padding:0}
.t2-pills{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px}
.t2-pill{border:1px solid var(--line,#e6e2d6);background:#fff;border-radius:999px;padding:6px 12px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;color:inherit}
.t2-pill.on{background:#0f1f4b;color:#fff;border-color:#0f1f4b}
.t2-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px}
.t2-ad{background:#fff;border:1px solid var(--line,#e6e2d6);border-radius:18px;overflow:hidden;cursor:pointer;display:flex;flex-direction:column;transition:transform .15s,box-shadow .15s;text-align:left;padding:0;font:inherit;color:inherit}
.t2-ad:hover{transform:translateY(-2px);box-shadow:0 10px 26px rgba(15,31,75,.12)}
.t2-ad .ph{position:relative;aspect-ratio:16/10;background:linear-gradient(135deg,#2f5bd3 0%,#7c3aed 55%,#22d3ee 100%);display:grid;place-items:center;font-size:44px}
.t2-ad .ph img{width:100%;height:100%;object-fit:cover}
.t2-ad .cat{position:absolute;top:8px;left:8px;background:rgba(0,0,0,.55);color:#fff;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700}
.t2-ad .price{position:absolute;right:8px;bottom:8px;background:#fff;color:#0f172a;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:800;box-shadow:0 2px 6px rgba(0,0,0,.15)}
.t2-ad .bd{padding:14px;display:flex;flex-direction:column;gap:6px;flex:1}
.t2-ad h3{margin:0;font-size:15px;line-height:1.3}
.t2-ad p{margin:0;font-size:13px;color:#6b7280;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.t2-ad .meta{margin-top:auto;display:flex;align-items:center;gap:6px;font-size:12px;color:#6b7280;padding-top:6px}
.t2-av{border-radius:50%;background:linear-gradient(135deg,#2f5bd3,#7c3aed);color:#fff;display:inline-grid;place-items:center;font-weight:800;flex-shrink:0;overflow:hidden}
.t2-av img{width:100%;height:100%;object-fit:cover}
.t2-post{background:#fff;border:1px solid var(--line,#e6e2d6);border-radius:18px;padding:16px;margin-bottom:14px}
.t2-post .who{display:flex;align-items:center;gap:10px}
.t2-post .txt{margin:12px 0 0;white-space:pre-wrap;line-height:1.55}
.t2-post .imgs{display:grid;gap:6px;margin-top:12px;grid-template-columns:repeat(auto-fit,minmax(140px,1fr))}
.t2-post .imgs img{width:100%;border-radius:12px;object-fit:cover;max-height:360px}
.t2-acts{display:flex;gap:6px;margin-top:12px;border-top:1px solid var(--line,#eee);padding-top:10px}
.t2-act{background:none;border:none;font:inherit;font-size:13px;font-weight:600;color:#4b5563;cursor:pointer;padding:6px 10px;border-radius:10px}
.t2-act:hover{background:#f3f4f6}.t2-act.on{color:#e11d48}
.t2-com{font-size:13px;margin-top:8px;padding:8px 10px;background:#f7f7fb;border-radius:12px}
.t2-compose textarea{width:100%;min-height:70px;border:none;outline:none;resize:vertical;font:inherit;font-size:15px;background:transparent}
.t2-prof{display:flex;gap:28px;align-items:flex-start;flex-wrap:wrap}
.t2-ring{padding:3px;border-radius:50%;background:linear-gradient(135deg,#f97316,#ec4899,#22d3ee)}
.t2-ring > div{background:#fff;border-radius:50%;padding:4px;position:relative}
.t2-stat b{display:block;font-size:20px}.t2-stat span{font-size:13px;color:#6b7280}
.t2-tabs{display:flex;gap:4px;border-top:1px solid var(--line,#e6e2d6);margin:22px 0 16px}
.t2-tab{flex:1;background:none;border:none;border-top:2px solid transparent;padding:12px;font:inherit;font-weight:700;font-size:13px;color:#6b7280;cursor:pointer}
.t2-tab.on{color:#0f1f4b;border-top-color:#0f1f4b}
.t2-pgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
.t2-pgrid > button{aspect-ratio:1;border:none;padding:0;cursor:pointer;background:linear-gradient(135deg,#eef2ff,#fdf2f8);border-radius:6px;overflow:hidden;font:inherit;font-size:12px;color:#374151;display:grid;place-items:center;text-align:center}
.t2-pgrid img{width:100%;height:100%;object-fit:cover}
.t2-thumbs{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.t2-thumbs img{width:64px;height:64px;object-fit:cover;border-radius:10px}
.t2-hero{border-radius:22px;padding:22px;color:#fff;background:radial-gradient(circle at 85% 20%,rgba(34,211,238,.35),transparent 40%),linear-gradient(135deg,#0f1f4b,#2f5bd3 60%,#7c3aed);margin-bottom:18px}
.t2-hero h2{color:#fff;margin:0 0 6px;font-size:24px}
.t2-quick{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin-top:16px}
.t2-quick a{background:rgba(255,255,255,.12);color:#fff;border-radius:14px;padding:12px;text-decoration:none;font-weight:700;font-size:13px}
.t2-quick a:hover{background:rgba(255,255,255,.2)}
.t2-cols{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:18px;align-items:start}
@media (max-width:900px){.t2-cols{grid-template-columns:1fr}}
`;
export function ensureCss() {
  if (document.getElementById('t2-css')) return;
  const st = document.createElement('style');
  st.id = 't2-css';
  st.textContent = T2_CSS;
  document.head.appendChild(st);
}

export function avatarHtml(p, size = 40) {
  const initial = (p.name || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const fs = Math.round(size * 0.38);
  return `<span class="t2-av" style="width:${size}px;height:${size}px;font-size:${fs}px">${p.avatar ? `<img src="${p.avatar}" alt="">` : initial.replace(/[<>&"]/g, '')}</span>`;
}

// ---------- Чатын reaction (Chatly-гийн 🔥/🧊) ----------
export const REACTIONS = { fire: '🔥', ice: '🧊', heart: '❤️', laugh: '😂' };
export const reactionsOf = (msgId) => t2().reactions?.[msgId] || {};
export const toggleReaction = (uidv, msgId, kind) => mut((t) => {
  t.reactions ||= {};
  const r = (t.reactions[msgId] ||= {});
  const had = (r[kind] || []).includes(uidv);
  for (const k of Object.keys(REACTIONS)) r[k] = (r[k] || []).filter((x) => x !== uidv); // нэг хүн нэг reaction
  if (!had) r[kind] = [...(r[kind] || []), uidv];
});
