/*
 * Track 2: Chatly-гийн чатыг жижиг цонхонд (баруун доод, Cosmo-гийн хажууд).
 * Харилцан ярианы жагсаалт (хайлт, аватар, сүүлийн мессеж, цаг, уншаагүй тоо), шинэ чат (хүн сонгох),
 * мессеж (бөмбөлөг, цаг, ✓✓ уншсан), зураг, emoji, reaction (🔥🧊❤️😂), "бичиж байна…", онлайн (өөр tab-ууд).
 * Өгөгдөл: store.js-ийн чат (chatsOf/messagesOf/sendMessage/markRead/unread) — store.js-ийг засахгүй.
 * Онлайн/бичиж байна: BroadcastChannel (нэг хөтчийн tab-ууд хооронд, demo).
 */
import * as store from '../store.js';
import { session, toast } from '../ui.js';
import { esc } from '../util.js';
import { profileOf, avatarHtml, timeAgo, fileToDataUrl, REACTIONS, reactionsOf, toggleReaction } from './t2.js';

const EMOJIS = ['😀', '😂', '🥹', '😍', '🤔', '😮', '😢', '😡', '👍', '👏', '🙏', '🔥', '🎉', '❤️', '✅', '📚', '💻', '☕', '🚀', '👀'];
const CSS = `
.mc-fab{position:fixed;right:100px;bottom:26px;z-index:900;width:56px;height:56px;border-radius:50%;border:none;cursor:pointer;
  background:linear-gradient(135deg,#2f5bd3,#7c3aed);color:#fff;box-shadow:0 10px 26px rgba(47,91,211,.4);display:grid;place-items:center;transition:transform .15s}
.mc-fab:hover{transform:translateY(-2px) scale(1.05)}
.mc-fab svg{width:26px;height:26px}
.mc-fab .mc-badge{position:absolute;top:-3px;right:-3px;background:#ef4444;color:#fff;border:2px solid #fff;border-radius:99px;min-width:22px;height:22px;font-size:11px;font-weight:800;display:grid;place-items:center;padding:0 5px}
.mc-panel{position:fixed;right:100px;bottom:96px;z-index:902;width:370px;max-width:calc(100vw - 24px);height:540px;max-height:calc(100vh - 120px);background:#fff;border-radius:20px;
  box-shadow:0 22px 60px rgba(15,31,75,.3);display:flex;flex-direction:column;overflow:hidden;transform-origin:bottom right;animation:mc-in .2s cubic-bezier(.2,.9,.3,1.2)}
@keyframes mc-in{from{opacity:0;transform:translateY(10px) scale(.94)}to{opacity:1;transform:none}}
.mc-head{display:flex;align-items:center;gap:10px;padding:12px 14px;background:linear-gradient(135deg,#0f1f4b,#2f5bd3);color:#fff}
.mc-head b{font-size:15px;display:block}.mc-head small{font-size:11.5px;opacity:.8}
.mc-ib{background:rgba(255,255,255,.12);border:none;color:#fff;width:32px;height:32px;border-radius:10px;cursor:pointer;font-size:16px;display:grid;place-items:center;flex-shrink:0}
.mc-ib:hover{background:rgba(255,255,255,.22)}
.mc-search{margin:10px 12px 6px;display:flex;align-items:center;gap:8px;background:#f1f3f8;border-radius:12px;padding:8px 12px}
.mc-search input{border:none;background:transparent;outline:none;font:inherit;font-size:14px;flex:1;padding:0}
.mc-list{flex:1;overflow-y:auto;padding:4px 6px 8px}
.mc-row{display:flex;align-items:center;gap:10px;padding:9px 8px;border-radius:14px;cursor:pointer;width:100%;border:none;background:none;font:inherit;color:inherit;text-align:left}
.mc-row:hover{background:#f4f6fb}
.mc-row .t{flex:1;min-width:0}.mc-row b{font-size:14px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mc-row .p{font-size:12.5px;color:#6b7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mc-row .p.unread{color:#111827;font-weight:700}
.mc-row .r{display:flex;flex-direction:column;align-items:flex-end;gap:4px;font-size:11px;color:#9ca3af}
.mc-row .n{background:#2f5bd3;color:#fff;border-radius:99px;min-width:20px;height:20px;font-size:11px;font-weight:800;display:grid;place-items:center;padding:0 6px}
.mc-avw{position:relative;flex-shrink:0}.mc-avw .on{position:absolute;right:0;bottom:0;width:11px;height:11px;border-radius:50%;background:#22c55e;border:2px solid #fff}
.mc-msgs{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:4px;background:linear-gradient(#f7f8fc,#f1f4fb)}
.mc-day{align-self:center;font-size:11px;color:#6b7280;background:#e8ecf5;border-radius:99px;padding:3px 10px;margin:8px 0}
.mc-m{display:flex;gap:6px;align-items:flex-end;max-width:86%}
.mc-m.me{align-self:flex-end;flex-direction:row-reverse}
.mc-bub{position:relative;padding:8px 12px;border-radius:18px;font-size:14px;line-height:1.4;background:#fff;color:#111827;box-shadow:0 1px 2px rgba(0,0,0,.06);word-wrap:break-word}
.mc-bub .tx{white-space:pre-wrap}
.mc-m.me .mc-bub{background:linear-gradient(135deg,#2f5bd3,#5b3fd6);color:#fff;border-bottom-right-radius:6px}
.mc-m:not(.me) .mc-bub{border-bottom-left-radius:6px}
.mc-bub img{display:block;max-width:220px;max-height:240px;border-radius:12px;margin:2px 0}
.mc-who{font-size:11px;color:#6b7280;margin:0 0 2px 4px}
.mc-meta{font-size:10.5px;opacity:.7;margin-top:2px;text-align:right}
.mc-rx{display:flex;gap:2px;margin-top:2px}.mc-rx span{background:#fff;border:1px solid #e5e7eb;border-radius:99px;font-size:11px;padding:0 6px;color:#111}
.mc-rxbar{display:none;position:absolute;top:-30px;background:#fff;border-radius:99px;box-shadow:0 4px 14px rgba(0,0,0,.15);padding:3px 6px;gap:2px;z-index:2}
.mc-m.me .mc-rxbar{right:0}.mc-m:not(.me) .mc-rxbar{left:0}
.mc-bub:hover .mc-rxbar,.mc-bub.show .mc-rxbar{display:flex}
.mc-rxbar button{border:none;background:none;font-size:16px;cursor:pointer;padding:2px 3px;border-radius:8px}.mc-rxbar button:hover{background:#f3f4f6;transform:scale(1.15)}
.mc-typing{font-size:12px;color:#6b7280;padding:2px 14px 6px;min-height:18px;background:#f1f4fb}
.mc-bar{display:flex;align-items:center;gap:6px;padding:8px 10px;border-top:1px solid #eceef3;background:#fff;position:relative}
.mc-bar input[type=text]{flex:1;border:1px solid #e3e6ee;border-radius:999px;padding:9px 14px;font:inherit;font-size:14px;outline:none}
.mc-bar input[type=text]:focus{border-color:#2f5bd3}
.mc-tb{width:36px;height:36px;border-radius:50%;border:none;background:#f1f3f8;cursor:pointer;font-size:17px;display:grid;place-items:center;flex-shrink:0}
.mc-tb.send{background:#2f5bd3;color:#fff}
.mc-emoji{position:absolute;bottom:52px;left:8px;background:#fff;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.18);padding:8px;display:grid;grid-template-columns:repeat(10,1fr);gap:2px;z-index:3}
.mc-emoji button{border:none;background:none;font-size:19px;cursor:pointer;border-radius:8px;padding:3px}.mc-emoji button:hover{background:#f3f4f6}
.mc-empty{text-align:center;color:#6b7280;font-size:13px;padding:40px 20px}
.mc-tick{color:#93c5fd}.mc-tick.read{color:#a7f3d0}
@media (max-width:900px){.mc-fab{bottom:92px;right:80px;width:50px;height:50px}.mc-panel{right:12px;bottom:154px;height:min(540px,calc(100vh - 180px))}}
`;

const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/></svg>';
const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };

const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ismd.t2.chat') : null;
const online = new Map(); // uid -> lastSeen
const typing = new Map(); // `${chatId}|${uid}` -> until
const ping = () => bc?.postMessage({ t: 'here', uid: session.uid });
if (bc) {
  bc.onmessage = (e) => {
    const m = e.data || {};
    if (m.t === 'here') { if (!online.has(m.uid)) bc.postMessage({ t: 'here', uid: session.uid }); online.set(m.uid, Date.now()); }
    if (m.t === 'typing') typing.set(`${m.chatId}|${m.uid}`, Date.now() + 3000);
    refresh();
  };
}
const isOnline = (u) => u === session.uid || Date.now() - (online.get(u) || 0) < 20000;

let fab, panel, cur = null, q = '', emojiOpen = false, refresh = () => {};

function chatInfo(c) {
  const others = c.members.filter((x) => x !== session.uid);
  const dm = c.dm && others.length === 1;
  const p = dm ? profileOf(others[0]) : { name: c.title, avatar: null };
  const msgs = store.messagesOf(c.id);
  return { c, others, dm, p, last: msgs[msgs.length - 1], n: store.unread(session.uid, c.id), on: others.some(isOnline) };
}

function listView() {
  const chats = store.chatsOf(session.uid).map(chatInfo)
    .filter((x) => !q || x.p.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (b.last?.at || 0) - (a.last?.at || 0));
  return `
    <div class="mc-head"><div style="flex:1"><b>Чат</b><small>${store.chatsOf(session.uid).length} харилцан яриа</small></div>
      <button class="mc-ib" data-new title="Шинэ чат">✎</button><button class="mc-ib" data-x aria-label="Хаах">×</button></div>
    <label class="mc-search">🔍<input id="mcq" placeholder="Хайх…" value="${esc(q)}"></label>
    <div class="mc-list">${chats.map((x) => `
      <button class="mc-row" data-open="${esc(x.c.id)}">
        <span class="mc-avw">${avatarHtml(x.p, 44)}${x.on ? '<i class="on"></i>' : ''}</span>
        <span class="t"><b>${esc(x.p.name)}</b><span class="p ${x.n ? 'unread' : ''}">${x.last ? (x.last.uid === session.uid ? 'Та: ' : '') + esc(x.last.img && !x.last.text ? '🖼 Зураг' : x.last.text) : 'Мессеж алга'}</span></span>
        <span class="r">${x.last ? timeAgo(x.last.at) : ''}${x.n ? `<span class="n">${x.n}</span>` : ''}</span>
      </button>`).join('') || '<div class="mc-empty">Харилцан яриа олдсонгүй.<br>✎ дарж шинэ чат эхлүүлээрэй.</div>'}</div>`;
}

function newChatView() {
  const s = store.get();
  const people = Object.values(s.users).filter((u) => u.id !== session.uid && u.role !== 'admin').map((u) => profileOf(u.id))
    .filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()));
  return `
    <div class="mc-head"><button class="mc-ib" data-back>←</button><div style="flex:1"><b>Шинэ чат</b><small>Хүн сонгоно уу</small></div><button class="mc-ib" data-x>×</button></div>
    <label class="mc-search">🔍<input id="mcq" placeholder="Нэрээр хайх…" value="${esc(q)}"></label>
    <div class="mc-list">${people.map((p) => `<button class="mc-row" data-dm="${esc(p.uid)}"><span class="mc-avw">${avatarHtml(p, 40)}${isOnline(p.uid) ? '<i class="on"></i>' : ''}</span><span class="t"><b>${esc(p.name)}</b><span class="p">${p.role === 'teacher' ? 'Багш' : 'Оюутан'}${p.code ? ' · ' + esc(p.code) : ''}</span></span></button>`).join('')}</div>`;
}

function threadView() {
  const c = store.get().chats[cur];
  if (!c) { cur = null; return listView(); }
  const x = chatInfo(c);
  const reads = store.get().reads || {};
  const msgs = store.messagesOf(cur);
  let lastDay = '';
  const typers = x.others.filter((u) => (typing.get(`${cur}|${u}`) || 0) > Date.now()).map((u) => profileOf(u).name.split(' ').slice(-1)[0]);
  const status = x.dm ? (x.on ? 'Онлайн' : 'Офлайн') : `${c.members.length} гишүүн${x.others.filter(isOnline).length ? ' · ' + x.others.filter(isOnline).length + ' онлайн' : ''}`;
  return `
    <div class="mc-head"><button class="mc-ib" data-back>←</button><span class="mc-avw">${avatarHtml(x.p, 36)}${x.on ? '<i class="on"></i>' : ''}</span>
      <div style="flex:1;min-width:0"><b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.p.name)}</b><small>${status}</small></div><button class="mc-ib" data-x>×</button></div>
    <div class="mc-msgs" id="mcmsgs">${msgs.map((m) => {
      const day = new Date(m.at).toLocaleDateString('mn-MN', { month: 'long', day: 'numeric' });
      const sep = day !== lastDay ? `<div class="mc-day">${day}</div>` : '';
      lastDay = day;
      const me = m.uid === session.uid;
      const rx = reactionsOf(m.id);
      const rxs = Object.entries(REACTIONS).filter(([k]) => (rx[k] || []).length).map(([k, e]) => `<span>${e} ${rx[k].length}</span>`).join('');
      const seen = me && x.others.some((u) => (reads[u]?.[cur] || 0) >= m.at);
      const time = new Date(m.at).toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit', hour12: false });
      return `${sep}<div class="mc-m ${me ? 'me' : ''}">${me ? '' : avatarHtml(profileOf(m.uid), 26)}<div>
        ${!me && !x.dm ? `<div class="mc-who">${esc(profileOf(m.uid).name)}</div>` : ''}
        <div class="mc-bub" data-mid="${esc(m.id)}"><span class="mc-rxbar">${Object.entries(REACTIONS).map(([k, e]) => `<button data-rx="${k}" data-mid="${esc(m.id)}">${e}</button>`).join('')}</span>
          ${m.img ? `<img src="${m.img}" alt="">` : ''}${m.text ? `<span class="tx">${esc(m.text)}</span>` : ''}
          <div class="mc-meta">${time}${me ? ` <span class="mc-tick ${seen ? 'read' : ''}">${seen ? '✓✓' : '✓'}</span>` : ''}</div></div>
        ${rxs ? `<div class="mc-rx" style="${me ? 'justify-content:flex-end' : ''}">${rxs}</div>` : ''}</div></div>`;
    }).join('') || '<div class="mc-empty">Мессеж алга. Эхний мессежээ бичээрэй 👋</div>'}</div>
    <div class="mc-typing">${typers.length ? esc(typers.join(', ')) + ' бичиж байна…' : ''}</div>
    <div class="mc-bar">${emojiOpen ? `<div class="mc-emoji">${EMOJIS.map((e) => `<button data-emo="${e}">${e}</button>`).join('')}</div>` : ''}
      <button class="mc-tb" data-emoji title="Emoji">😊</button>
      <label class="mc-tb" title="Зураг" style="cursor:pointer">🖼<input type="file" id="mcimg" accept="image/*" hidden></label>
      <input type="text" id="mctxt" placeholder="Мессеж бичих…" maxlength="2000" autocomplete="off">
      <button class="mc-tb send" data-send aria-label="Илгээх">➤</button></div>`;
}

let mode = 'list';
function render(keepText = true) {
  if (!panel || panel.style.display === 'none') return;
  const typed = keepText ? panel.querySelector('#mctxt')?.value || '' : '';
  const hadFocus = document.activeElement?.id;
  panel.innerHTML = mode === 'new' ? newChatView() : cur ? threadView() : listView();
  const t = panel.querySelector('#mctxt');
  if (t) { t.value = typed; if (hadFocus === 'mctxt' || keepText === 'focus') t.focus(); }
  const qi = panel.querySelector('#mcq');
  if (qi && hadFocus === 'mcq') { qi.focus(); qi.setSelectionRange(q.length, q.length); }
  const box = panel.querySelector('#mcmsgs');
  if (box) box.scrollTop = box.scrollHeight;
  if (cur && store.unread(session.uid, cur)) store.markRead(session.uid, cur);
  bind();
}

function send() {
  const t = panel.querySelector('#mctxt');
  const text = t.value.trim();
  if (!text) return;
  t.value = '';
  emojiOpen = false;
  store.sendMessage(session.uid, cur, text);
  render('focus');
}

function bind() {
  panel.querySelectorAll('[data-x]').forEach((b) => (b.onclick = close));
  panel.querySelector('[data-back]')?.addEventListener('click', () => { cur = null; mode = 'list'; q = ''; emojiOpen = false; render(false); });
  panel.querySelector('[data-new]')?.addEventListener('click', () => { mode = 'new'; q = ''; render(false); });
  panel.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => { cur = b.dataset.open; mode = 'list'; q = ''; render(false); }));
  panel.querySelectorAll('[data-dm]').forEach((b) => (b.onclick = () => {
    const other = b.dataset.dm, me = session.uid;
    const id = 'dm_' + [me, other].sort().join('_');
    if (!store.get().chats[id]) store.update((s) => { s.chats[id] = { id, title: `${profileOf(me).name} · ${profileOf(other).name}`, members: [me, other], dm: true }; });
    cur = id; mode = 'list'; q = ''; render(false);
  }));
  const qi = panel.querySelector('#mcq');
  if (qi) qi.oninput = () => { q = qi.value; render(); };
  const t = panel.querySelector('#mctxt');
  if (t) {
    t.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
    t.oninput = () => bc?.postMessage({ t: 'typing', chatId: cur, uid: session.uid });
  }
  panel.querySelector('[data-send]')?.addEventListener('click', send);
  panel.querySelector('[data-emoji]')?.addEventListener('click', () => { emojiOpen = !emojiOpen; render('focus'); });
  panel.querySelectorAll('[data-emo]').forEach((b) => (b.onclick = () => { const i = panel.querySelector('#mctxt'); i.value += b.dataset.emo; i.focus(); }));
  panel.querySelectorAll('[data-rx]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); toggleReaction(session.uid, b.dataset.mid, b.dataset.rx); }));
  panel.querySelectorAll('.mc-bub').forEach((b) => (b.onclick = () => b.classList.toggle('show')));
  panel.querySelector('#mcimg')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try { store.sendMessage(session.uid, cur, '', await fileToDataUrl(f, 800)); } catch { toast('Зураг илгээж чадсангүй', 'bad'); }
  });
}

function badge() {
  if (!fab) return;
  const n = store.chatsOf(session.uid).reduce((k, c) => k + store.unread(session.uid, c.id), 0);
  fab.querySelector('.mc-badge')?.remove();
  if (n) fab.insertAdjacentHTML('beforeend', `<span class="mc-badge">${n > 99 ? '99+' : n}</span>`);
}

function open() {
  if (!panel) { panel = el('<div class="mc-panel" role="dialog" aria-label="Чат"></div>'); document.body.appendChild(panel); }
  document.querySelector('.cw-panel')?.style && (document.querySelector('.cw-panel').style.display = 'none'); // Cosmo-г хаана
  panel.style.display = 'flex';
  render(false);
}
function close() { if (panel) panel.style.display = 'none'; emojiOpen = false; }

function init() {
  if (!store.get()) { setTimeout(init, 200); return; } // app.js store.init-ийг хүлээнэ
  if (document.querySelector('.mc-fab')) return;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
  fab = el(`<button class="mc-fab" aria-label="Чат нээх" title="Чат">${ICON}</button>`);
  fab.onclick = () => (panel && panel.style.display !== 'none' ? close() : open());
  document.body.appendChild(fab);
  refresh = () => { badge(); render(); };
  store.subscribe(refresh);
  badge();
  ping();
  setInterval(() => { ping(); if (panel?.style.display !== 'none' && cur) render(); }, 8000);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
