/*
 * Оюутны профайл — Chatly-гийн профайлын (src/app/u/[username]/ProfileView.tsx) хуулбар:
 * gradient хүрээтэй аватар + камер товч, нэр + баталгаажсан тэмдэг, @username, "Профайл засах",
 * пост/найз тоо, bio, холбоосууд (платформ + нэр), табууд: Зургууд · Постууд · Зар · Хадгалсан,
 * 3 баганат grid, пост дээр дарахад том харагдац, хоосон төлөв, "Профайл засах" цонх (Нэр, Bio 0/300, Холбоосууд ≤5).
 * Өгөгдөл: js/ext/t2.js (localStorage demo).
 */
import { session, toast, modal } from '../ui.js';
import { esc } from '../util.js';
import * as store from '../store.js';
import { profileOf, saveProfile, homePosts, listAds, fileToDataUrl, ensureCss, t2, MAX_LINKS } from '../ext/t2.js';
import { postCard, bindPosts } from './hub.js';
import { adCard, bindAds } from './ads.js';

let tab = 'grid';
const viewing = () => { try { return sessionStorage.getItem('ismd.profile') || session.uid; } catch { return session.uid; } };

const PLATFORMS = [[/instagram\.com/, 'Instagram'], [/facebook\.com|fb\.com/, 'Facebook'], [/github\.com/, 'GitHub'], [/linkedin\.com/, 'LinkedIn'], [/tiktok\.com/, 'TikTok'], [/youtube\.com|youtu\.be/, 'YouTube'], [/(^|\.)x\.com|twitter\.com/, 'X']];
function describeLink(url) {
  let host = url, path = '';
  try { const u = new URL(url); host = u.hostname.replace(/^www\./, ''); path = u.pathname.replace(/\/+$/, ''); } catch {}
  const p = PLATFORMS.find(([re]) => re.test(host));
  return p ? { platform: p[1], label: path.split('/').filter(Boolean).pop() || host } : { platform: null, label: host + path };
}
const normLink = (l) => { const t = l.trim(); if (!t) return ''; return /^https?:\/\//i.test(t) ? t : 'https://' + t; };

const svg = (size, inner, extra = '') => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${inner}</svg>`;
const P = {
  cam: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  pen: '<path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  mega: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  book: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const VERIFIED = '<svg width="22" height="22" viewBox="0 0 24 24" aria-label="Баталгаажсан"><path fill="#2ec5ff" d="M12 2l2.4 1.8 3-.2.9 2.9 2.5 1.7-1 2.8 1 2.8-2.5 1.7-.9 2.9-3-.2L12 22l-2.4-1.8-3 .2-.9-2.9L3.2 15.8l1-2.8-1-2.8 2.5-1.7.9-2.9 3 .2z"/><path d="M8 12.2l2.6 2.6L16.2 9" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const CSS = `
.cp{--s950:#020617;--s900:#0f172a;--s500:#64748b;--s400:#94a3b8;--ice:#5ad1ff;background:var(--s950);color:#e2e8f0;border-radius:24px;padding:28px 18px 40px}
@media(min-width:700px){.cp{padding:40px 32px 48px}}
.cp-in{max-width:768px;margin:0 auto}
.cp-head{display:flex;flex-direction:column;gap:20px;align-items:center}
@media(min-width:640px){.cp-head{flex-direction:row;align-items:flex-start;gap:40px}}
.cp-ring{padding:3px;border-radius:50%;background:linear-gradient(120deg,#ff4f2b,#ff3d7f 50%,#2ec5ff);position:relative;flex-shrink:0}
.cp-ring>div{background:var(--s950);border-radius:50%;padding:4px}
.cp-av{width:132px;height:132px;border-radius:50%;display:grid;place-items:center;font-size:46px;font-weight:800;color:#fff;background:linear-gradient(135deg,#ff6a3d,#a855f7);overflow:hidden}
.cp-av img{width:100%;height:100%;object-fit:cover}
.cp-cam{position:absolute;right:4px;bottom:4px;width:40px;height:40px;border-radius:50%;background:#7c3aed;color:#fff;display:grid;place-items:center;cursor:pointer;box-shadow:0 8px 20px rgba(0,0,0,.45)}
.cp-cam:hover{background:#8b5cf6}
.cp-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:16px;text-align:center}
@media(min-width:640px){.cp-main{text-align:left}}
.cp-row{display:flex;flex-direction:column;align-items:center;gap:12px}
@media(min-width:640px){.cp-row{flex-direction:row}.cp-row .cp-act{margin-left:auto}}
.cp-name{font-size:24px;font-weight:800;color:#fff;margin:0;display:flex;align-items:center;gap:6px;justify-content:center}
@media(min-width:640px){.cp-name{justify-content:flex-start}}
.cp-user{font-size:14px;color:var(--s400);margin:2px 0 0}
.cp-ghost{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 16px;border-radius:12px;font:inherit;font-size:14px;font-weight:600;color:#e2e8f0;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);cursor:pointer;text-decoration:none}
.cp-ghost:hover{background:rgba(255,255,255,.12)}
.cp-primary{display:inline-flex;align-items:center;gap:6px;padding:10px 18px;border-radius:12px;font:inherit;font-weight:700;color:#fff;border:none;cursor:pointer;background:linear-gradient(100deg,#ff6a3d,#ff3d7f 45%,#2ec5ff);text-decoration:none;margin-top:16px}
.cp-stats{display:flex;gap:32px;justify-content:center}
@media(min-width:640px){.cp-stats{justify-content:flex-start}}
.cp-stats p{margin:0;font-size:14px;color:var(--s400)}.cp-stats b{font-size:16px;color:#fff}
.cp-bio{font-size:15px;line-height:1.6;white-space:pre-wrap;margin:0;color:#e2e8f0}
.cp-links{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;list-style:none;padding:0;margin:0}
@media(min-width:640px){.cp-links{justify-content:flex-start}}
.cp-links a{display:flex;align-items:center;gap:6px;border-radius:999px;background:rgba(255,255,255,.06);padding:6px 12px;font-size:14px;font-weight:600;color:var(--ice);box-shadow:inset 0 0 0 1px rgba(255,255,255,.06);text-decoration:none}
.cp-links a:hover{background:rgba(255,255,255,.1)}
.cp-links .pf,.cp-links svg{color:var(--s400)}
.cp-tabs{margin-top:32px;display:flex;justify-content:center;gap:20px;border-top:1px solid rgba(255,255,255,.08)}
@media(min-width:640px){.cp-tabs{gap:40px}}
.cp-tab{margin-top:-1px;display:flex;align-items:center;gap:8px;border:none;border-top:2px solid transparent;background:none;padding:12px 0;font:inherit;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--s500);cursor:pointer}
.cp-tab:hover{color:#cbd5e1}.cp-tab.on{border-top-color:#fff;color:#fff}
.cp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
@media(min-width:640px){.cp-grid{gap:6px}}
.cp-cell{position:relative;aspect-ratio:1;overflow:hidden;border-radius:6px;background:var(--s900);border:none;padding:0;cursor:pointer}
.cp-cell img{width:100%;height:100%;object-fit:cover;transition:transform .2s}.cp-cell:hover img{transform:scale(1.05)}
.cp-cell .tx{display:flex;height:100%;align-items:center;justify-content:center;padding:12px;text-align:center;font-size:14px;line-height:1.4;color:#cbd5e1;background:linear-gradient(135deg,rgba(76,29,149,.4),var(--s900));overflow:hidden}
.cp-cell .n{position:absolute;top:6px;right:6px;border-radius:4px;background:rgba(0,0,0,.6);padding:0 4px;font-size:10px;color:#fff}
.cp-empty{padding:56px 0;text-align:center;color:var(--s500)}
.cp-empty svg{opacity:.6;margin:0 auto 12px;display:block}
.cp-list{max-width:576px;margin:0 auto;display:flex;flex-direction:column;gap:16px}
.cp .t2-post{background:var(--s900);border-color:rgba(255,255,255,.06);color:#e2e8f0;margin:0}
.cp .t2-post .muted,.cp .t2-post .small{color:var(--s400)!important}
.cp .t2-act{color:#cbd5e1}.cp .t2-act:hover{background:rgba(255,255,255,.06)}
.cp .t2-com{background:rgba(255,255,255,.05);color:#e2e8f0}
.cp .t2-ad{background:var(--s900);border-color:rgba(255,255,255,.08);color:#e2e8f0}
.cp .t2-ad p,.cp .t2-ad .meta{color:var(--s400)}.cp .t2-ad .meta b{color:#cbd5e1!important}
.cp-back{margin-bottom:16px}
.cp-ov{position:fixed;inset:0;z-index:950;overflow-y:auto;background:rgba(0,0,0,.8);backdrop-filter:blur(4px);padding:16px;border-radius:0}
.cp-ov>div{max-width:576px;margin:32px auto}
.cpe label{display:block;font-size:14px;font-weight:600;margin-top:14px}
.cpe input,.cpe textarea{width:100%;margin-top:6px}
.cpe .lr{display:flex;gap:8px;margin-top:8px}
`;

function avatar(p) {
  const ini = (p.name || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return `<div class="cp-av">${p.avatar ? `<img src="${p.avatar}" alt="">` : esc(ini)}</div>`;
}

function friendsOf(uidv) {
  const set = new Set();
  (store.get().teams || []).forEach((t) => { const ids = t.members.map((m) => m.sid); if (ids.includes(uidv)) ids.forEach((x) => x !== uidv && set.add(x)); });
  return set.size;
}

const empty = (icon, text, action = '') => `<div class="cp-empty">${svg(36, icon)}<p>${text}</p>${action}</div>`;

function view() {
  const id = viewing(), p = profileOf(id), self = id === session.uid;
  const posts = homePosts(id), ads = listAds({ author: id });
  const saved = t2().posts.filter((x) => (x.saved || []).includes(session.uid));
  const tabs = [['grid', 'Зургууд', P.grid], ['list', 'Постууд', P.list], ['ads', 'Зар', P.mega], ...(self ? [['saved', 'Хадгалсан', P.book]] : [])];
  if (!tabs.some(([k]) => k === tab)) tab = 'grid';
  const noPosts = empty(P.cam, self ? 'Анхны постоо нийтлээрэй' : 'Одоохондоо пост алга', self ? `<a class="cp-primary" href="#hub">${svg(16, P.plus)} Пост нийтлэх</a>` : '');
  let body = '';
  if (tab === 'grid') body = posts.length ? `<div class="cp-grid">${posts.map((x) => `<button class="cp-cell" data-popen="${esc(x.id)}">${x.images?.[0] ? `<img src="${x.images[0]}" alt="">` : `<span class="tx">${esc(x.text.slice(0, 140))}</span>`}${x.images?.length > 1 ? `<span class="n">1/${x.images.length}</span>` : ''}</button>`).join('')}</div>` : noPosts;
  if (tab === 'list') body = posts.length ? `<div class="cp-list">${posts.map(postCard).join('')}</div>` : noPosts;
  if (tab === 'ads') body = ads.length ? `<div class="t2-grid">${ads.map(adCard).join('')}</div>` : empty(P.mega, self ? 'Та одоогоор зар оруулаагүй байна.' : 'Зар алга', self ? `<a class="cp-primary" href="#ads">${svg(16, P.plus)} Зар оруулах</a>` : '');
  if (tab === 'saved') body = saved.length ? `<div class="cp-list">${saved.map(postCard).join('')}</div>` : empty(P.book, 'Хадгалсан пост алга. Постын 📑 товчоор «Хадгалах» дарна.');
  return `
  <div class="cp"><div class="cp-in">
    ${!self ? '<button class="cp-ghost cp-back" id="pfme">← Миний профайл</button>' : ''}
    <header class="cp-head">
      <div class="cp-ring"><div>${avatar(p)}</div>
        ${self ? `<label class="cp-cam" aria-label="Профайл зураг солих">${svg(18, P.cam)}<input type="file" id="pfav" accept="image/*" hidden></label>` : ''}</div>
      <div class="cp-main">
        <div class="cp-row">
          <div style="min-width:0"><h1 class="cp-name"><span>${esc(p.name)}</span>${p.verified ? VERIFIED : ''}</h1><p class="cp-user">@${esc(p.username)}</p></div>
          <div class="cp-act">${self ? `<button class="cp-ghost" id="pfedit">${svg(15, P.pen)} Профайл засах</button>` : '<a class="cp-ghost" href="#chat">Мессеж</a>'}</div>
        </div>
        <div class="cp-stats"><p><b>${posts.length}</b> пост</p><p><b>${friendsOf(id)}</b> найз</p></div>
        ${p.bio ? `<p class="cp-bio">${esc(p.bio)}</p>` : ''}
        ${p.links.length ? `<ul class="cp-links">${p.links.map((u) => { const l = describeLink(u); return `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer nofollow" title="${esc(u)}">${svg(13, P.link)}${l.platform ? `<span class="pf">${l.platform}</span>` : ''}<span>${esc(l.label)}</span></a></li>`; }).join('')}</ul>` : ''}
      </div>
    </header>
    <div class="cp-tabs">${tabs.map(([k, l, ic]) => `<button class="cp-tab ${k === tab ? 'on' : ''}" data-tab="${k}">${svg(15, ic)} ${l}</button>`).join('')}</div>
    <div style="margin-top:16px">${body}</div>
  </div></div>`;
}

function editForm() {
  const p = profileOf(session.uid);
  let links = p.links.length ? [...p.links] : [''];
  const linkRows = () => links.map((l, i) => `<div class="lr"><input data-li="${i}" placeholder="instagram.com/таны_нэр" value="${esc(l)}"><button type="button" class="btn sec sm" data-ldel="${i}" aria-label="Устгах">×</button></div>`).join('');
  modal(`<h2>Профайл засах</h2><form class="cpe">
    <label>Нэр<input id="en" maxlength="40" value="${esc(p.name)}"></label>
    <label><span style="display:flex;justify-content:space-between">Bio <span class="muted" id="ebn" style="font-weight:400">${p.bio.length}/300</span></span><textarea id="eb" rows="4" maxlength="300" placeholder="Өөрийнхөө тухай…">${esc(p.bio)}</textarea></label>
    <div style="margin-top:14px;font-size:14px;font-weight:600">Холбоосууд</div><div id="elinks">${linkRows()}</div>
    <button type="button" class="btn sec sm" id="eladd" style="margin-top:8px">+ Холбоос нэмэх</button>
    <div style="margin-top:18px;display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn sec" id="ecancel">Болих</button><button class="btn">Хадгалах</button></div>
  </form>`, { onMount: (w, close) => {
    const sync = () => { links = [...w.querySelectorAll('[data-li]')].map((i) => i.value); };
    const bindL = () => w.querySelectorAll('[data-ldel]').forEach((b) => (b.onclick = () => { sync(); links.splice(+b.dataset.ldel, 1); if (!links.length) links = ['']; draw(); }));
    const draw = () => { w.querySelector('#elinks').innerHTML = linkRows(); bindL(); w.querySelector('#eladd').style.display = links.length >= MAX_LINKS ? 'none' : ''; };
    bindL();
    w.querySelector('#eb').oninput = (e) => { w.querySelector('#ebn').textContent = `${e.target.value.length}/300`; };
    w.querySelector('#eladd').onclick = () => { sync(); if (links.length < MAX_LINKS) links.push(''); draw(); };
    w.querySelector('#ecancel').onclick = close;
    w.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      sync();
      const name = w.querySelector('#en').value.trim();
      if (name.length < 2) { toast('Нэр дор хаяж 2 тэмдэгт', 'bad'); return; }
      const clean = links.map(normLink).filter((l) => /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(l)).slice(0, MAX_LINKS);
      saveProfile(session.uid, { name, bio: w.querySelector('#eb').value.trim(), links: clean });
      close();
      toast('Профайл хадгалагдлаа', 'ok');
    };
  } });
}

function openPost(id) {
  const find = () => t2().posts.find((x) => x.id === id);
  if (!find()) return;
  const ov = document.createElement('div');
  ov.className = 'cp-ov cp';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-label', 'Пост');
  const draw = () => { const q = find(); if (!q) { close(); return; } ov.innerHTML = `<div>${postCard(q)}</div>`; bindPosts(ov); };
  const un = store.subscribe(() => document.body.contains(ov) && draw());
  const esc_ = (e) => { if (e.key === 'Escape') close(); };
  function close() { ov.remove(); un(); document.removeEventListener('keydown', esc_); }
  ov.onclick = (e) => { if (e.target === ov) close(); };
  document.addEventListener('keydown', esc_);
  document.body.appendChild(ov);
  draw();
}

export default {
  title: 'Профайл',
  render() {
    ensureCss();
    if (!document.getElementById('cp-css')) { const s = document.createElement('style'); s.id = 'cp-css'; s.textContent = CSS; document.head.appendChild(s); }
    t2();
    return view();
  },
  mount(root) {
    const bind = () => {
      root.querySelector('#pfedit')?.addEventListener('click', editForm);
      root.querySelector('#pfme')?.addEventListener('click', () => { sessionStorage.removeItem('ismd.profile'); tab = 'grid'; draw(); });
      root.querySelector('#pfav')?.addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        try { saveProfile(session.uid, { avatar: await fileToDataUrl(f, 320) }); toast('Профайл зураг солигдлоо', 'ok'); } catch { toast('Зураг уншиж чадсангүй', 'bad'); }
      });
      root.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; draw(); }));
      root.querySelectorAll('[data-popen]').forEach((b) => (b.onclick = () => openPost(b.dataset.popen)));
      bindPosts(root);
      bindAds(root);
    };
    const draw = () => { root.innerHTML = view(); bind(); };
    bind();
    const un = store.subscribe(() => { if (!document.querySelector('.modal-wrap')) draw(); });
    return () => { un(); try { sessionStorage.removeItem('ismd.profile'); } catch {} };
  },
};
