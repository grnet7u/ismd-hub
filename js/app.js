/* Апп-ын бүрхүүл: навигац, дүр сонгогч, мэдэгдэл, роутер (#hash). */
import { loadSchedule, SCHED } from './data.js';
import * as store from './store.js';
import { session, toast } from './ui.js';
import { esc, icon, ago } from './util.js';
import { isDark, setTheme } from './theme.js';

import { PAGES, NAV, TAB_PARENT, TAB_LABEL } from './registry.js';
import { CURRICULUM } from './curriculum.js';
import { renderLogin, checkSession, ensureUser } from './pages/login.js';

// Track 4-ийн i18n (js/i18n.js). Динамик import: t4-ийн PR merge болоогүй байсан ч апп эвдрэхгүй,
// файл байхгүй бол Монгол нэр (fallback) харагдана. Merge болмогц автоматаар ажиллана.
let t = (_key, fallback) => fallback;

const ROLE_LABEL = { student: 'Оюутан', teacher: 'Багш', admin: 'Админ' };
const COMMUNITY = ['teams', 'feed', 'chat', 'ads', 'people', 'profile', 'settings'];
const DEMO_NOTE = 'Зохиомол өгөгдөл. Хуваарь, сул анги нь UFE-ийн бодит хуваарийн Excel-ээс тооцогдсон. Moodle, Teams, infosys-тэй шууд холболт хараахан хийгдээгүй.';
const SEARCH_KINDS = [['course', 'Хичээл'], ['teacher', 'Багш'], ['room', 'Өрөө']];
let searchKind = 'course';

let cleanup = null;
let unsubShell = null;
let popOpen = false;

const allowed = () => NAV[session.role];
const parentOf = (id) => (TAB_PARENT[id] && allowed().includes(TAB_PARENT[id]) ? TAB_PARENT[id] : id);
const siblings = (id) => allowed().filter((x) => parentOf(x) === parentOf(id));
const current = () => {
  const h = location.hash.replace('#', '');
  return allowed().includes(h) ? h : allowed()[0];
};

function unreadChats() {
  const u = session.uid;
  return store.chatsOf(u).reduce((n, c) => n + store.unread(u, c.id), 0);
}

function shellHtml() {
  const cur = current();
  const page = PAGES[cur];
  const s = store.get();
  const me = s.users[session.uid];
  const notifs = s.notifs.filter((n) => n.uid === session.uid);
  const unread = notifs.filter((n) => !n.read).length;
  const chatBadge = unreadChats();
  return `
  <div class="shell">
    <aside class="side" aria-label="Үндсэн цэс">
      <div class="logo"><img class="ismd-logo" src="assets/ismd-logo.png" width="331" height="81" alt="ISMD Hub"></div>
      <div class="sec">Ерөнхий</div>
      ${allowed().filter((id) => parentOf(id) === id).map((id, i, arr) => {
        const p = PAGES[id];
        const badge = id === 'chat' && chatBadge ? `<span class="badge">${chatBadge}</span>` : '';
        const sec = COMMUNITY.includes(id) && !arr.slice(0, i).some((x) => COMMUNITY.includes(x)) ? '<div class="sec">Хамт олон</div>' : '';
        const on = id === parentOf(cur);
        return `${sec}<a class="nav-i ${on ? 'on' : ''}" href="#${id}" ${on ? 'aria-current="page"' : ''}>${icon(id, 20)}<span>${esc(t('nav.' + id, p.title))}</span>${badge}</a>`;
      }).join('')}
      <div class="side-foot">${esc(me.name)} · ${ROLE_LABEL[session.role]}</div>
      <button class="nav-i" id="logout" type="button">${icon('x', 20)}<span>${session.account ? 'Гарах' : 'Demo-оос гарах'}</span></button>
    </aside>
    <div class="main">
      <div class="top">
        <img class="ismd-logo mobile-logo" src="assets/ismd-logo.png" width="331" height="81" alt="ISMD Hub">
        <form class="search" id="gsearch" role="search">${icon('search', 18)}<input id="gq" type="search" placeholder="Хайх…" aria-label="Хайх" autocomplete="off">
          <span class="in">Дотор:</span><span class="flt">${SEARCH_KINDS.map(([k, l]) => `<button type="button" data-sk="${k}" class="${k === searchKind ? 'on' : ''}">${l}</button>`).join('')}</span></form>
        <span class="sp"></span>
        <span class="demo" tabindex="0" title="${esc(DEMO_NOTE)}">DEMO</span>
        ${session.account ? `<span class="chip dark">${ROLE_LABEL[session.role]}</span>` : `<div class="seg" role="group" aria-label="Дүр сонгох (demo)">
          ${Object.keys(NAV).map((r) => `<button data-role="${r}" class="${r === session.role ? 'on' : ''}">${ROLE_LABEL[r]}</button>`).join('')}
        </div>`}
        <button class="bell" id="theme-toggle" type="button" aria-label="${esc(t('theme.dark', 'Харанхуй горим'))}" title="${esc(t('theme.dark', 'Харанхуй горим'))}" aria-pressed="${isDark()}">${icon('moon', 20)}</button>
        <button class="bell" id="bell" aria-label="Мэдэгдэл">${icon('bell', 20)}${unread ? `<span class="badge">${unread}</span>` : ''}</button>
        ${session.role !== 'admin' ? `<a class="bell hide-m" href="#profile" aria-label="Профайл">${icon('people', 20)}</a>` : ''}
      </div>
      ${page.noTitle ? '' : `<h1 class="hello">${esc(PAGES[parentOf(cur)].title)}</h1>`}
      ${siblings(cur).length > 1 ? `<nav class="d-tabs" aria-label="Дэд хэсэг">${siblings(cur).map((id) => `<a href="#${id}" class="${id === cur ? 'on' : ''}" ${id === cur ? 'aria-current="page"' : ''}>${esc(TAB_LABEL[id] || PAGES[id].title)}${id === 'chat' && unreadChats() ? ` <span class="badge">${unreadChats()}</span>` : ''}</a>`).join('')}</nav>` : ''}
      <main class="view" id="view"></main>
    </div>
  </div>`;
}

function mountPage() {
  cleanup?.();
  const view = document.getElementById('view');
  const cur = current();
  const page = PAGES[cur];
  view.innerHTML = page.render();
  cleanup = page.mount?.(view) || null;
  window.scrollTo(0, 0);
}

function renderShell() {
  if (!session.authed) { cleanup?.(); cleanup = null; renderLogin(document.getElementById('app'), () => { location.hash = allowed()[0]; renderShell(); }); return; }
  if (session.account) ensureUser(session.account);
  document.getElementById('app').innerHTML = shellHtml();
  mountPage();
  document.querySelectorAll('[data-role]').forEach((b) =>
    b.addEventListener('click', () => {
      session.set(b.dataset.role);
      location.hash = allowed()[0];
      renderShell();
    }),
  );
  document.getElementById('bell').addEventListener('click', toggleBell);
  document.getElementById('theme-toggle').addEventListener('click', () => setTheme(isDark() ? 'light' : 'dark'));
  document.getElementById('logout').addEventListener('click', () => { session.logout(); renderShell(); });
  bindSearch();
  revealActiveNav();
}

// Гар утсан дээр доод nav хэвтээ scroll-той: идэвхтэй цэсийг харагдах хэсэгт гаргана
function revealActiveNav() {
  const side = document.querySelector('.side');
  const on = side?.querySelector('.nav-i.on');
  if (!on || side.scrollWidth <= side.clientWidth) return;
  side.scrollLeft = on.offsetLeft - (side.clientWidth - on.offsetWidth) / 2;
}

// Глобал хайлт: хичээл (код/нэр), багш/хүн (нэр), өрөө (сул эсэх) → .pop жагсаалт, мөр бүр хуудас руу хөтөлнө
function searchResults(q, kind) {
  const s = store.get();
  const n = q.trim().toLowerCase();
  if (!n) return [];
  if (kind === 'course') {
    const codes = new Map();
    s.courses.forEach((c) => codes.set(c.code, c.title || ''));
    CURRICULUM.forEach((c) => { if (!codes.has(c.code)) codes.set(c.code, c.title); });
    return [...codes].filter(([c, t]) => c.toLowerCase().includes(n) || t.toLowerCase().includes(n)).slice(0, 8)
      .map(([c, t]) => ({ text: `${c}${t ? ' · ' + t : ''}`, sub: s.courses.some((x) => x.code === c) ? 'Таны хичээл' : 'Хөтөлбөрийн хичээл', href: s.courses.some((x) => x.code === c) ? 'home' : 'schedule' }));
  }
  if (kind === 'teacher') return Object.values(s.users).filter((u) => u.role !== 'admin' && u.name.toLowerCase().includes(n)).slice(0, 8)
    .map((u) => ({ text: u.name, sub: ROLE_LABEL[u.role], href: 'people' }));
  const rooms = new Set(SCHED.filter((o) => o.room).map((o) => o.room));
  return [...rooms].filter((r) => r.toLowerCase().includes(n)).sort().slice(0, 8).map((r) => ({ text: r, sub: 'Сул анги хайх', href: 'rooms' }));
}

function bindSearch() {
  const form = document.getElementById('gsearch');
  if (!form) return;
  form.querySelectorAll('[data-sk]').forEach((b) => b.addEventListener('click', () => {
    searchKind = b.dataset.sk;
    form.querySelectorAll('[data-sk]').forEach((x) => x.classList.toggle('on', x === b));
    show();
  }));
  const show = () => {
    document.querySelector('.pop')?.remove();
    const q = document.getElementById('gq').value;
    if (!q.trim()) return;
    const list = searchResults(q, searchKind);
    const pop = document.createElement('div');
    pop.className = 'pop';
    pop.innerHTML = list.length
      ? list.map((r) => `<div class="li" data-href="${esc(r.href)}"><div class="sp"><div><b>${esc(r.text)}</b></div><div class="small muted">${esc(r.sub)}</div></div></div>`).join('')
      : '<div class="empty">Илэрц олдсонгүй</div>';
    document.querySelector('.main').appendChild(pop);
    pop.addEventListener('click', (e) => {
      const li = e.target.closest('.li');
      if (!li) return;
      pop.remove();
      if (allowed().includes(li.dataset.href)) location.hash = li.dataset.href;
      else toast('Энэ хуудас таны дүрд байхгүй', 'bad');
    });
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); show(); });
  document.getElementById('gq').addEventListener('input', show);
}

function toggleBell() {
  const ex = document.querySelector('.pop');
  if (ex) { ex.remove(); popOpen = false; return; }
  popOpen = true;
  const s = store.get();
  const list = s.notifs.filter((n) => n.uid === session.uid).slice(0, 12);
  const pop = document.createElement('div');
  pop.className = 'pop';
  pop.innerHTML = list.length
    ? list.map((n) => `<div class="li ${n.read ? '' : 'unread'}" data-id="${n.id}" data-href="${esc(n.href)}"><div class="sp"><div>${esc(n.text)}</div><div class="small muted">${ago(n.at)}</div></div></div>`).join('')
    : '<div class="empty">Мэдэгдэл алга</div>';
  document.querySelector('.main').appendChild(pop);
  pop.addEventListener('click', (e) => {
    const li = e.target.closest('.li');
    if (!li) return;
    store.update((st) => { const n = st.notifs.find((x) => x.id === li.dataset.id); if (n) n.read = true; });
    pop.remove(); popOpen = false;
    if (allowed().includes(li.dataset.href)) location.hash = li.dataset.href;
  });
}

// Дэлгэц бүхэлдээ дахин зурахгүйгээр: зөвхөн мэдэгдлийн тоо, чатын badge шинэчлэнэ
function refreshBadges() {
  const s = store.get();
  const unread = s.notifs.filter((n) => n.uid === session.uid && !n.read).length;
  const bell = document.getElementById('bell');
  if (bell) bell.innerHTML = icon('bell', 20) + (unread ? `<span class="badge">${unread}</span>` : '');
  const chatLink = document.querySelector('.nav-i[href="#feed"]');
  if (chatLink) {
    chatLink.querySelector('.badge')?.remove();
    const n = unreadChats();
    if (n) chatLink.insertAdjacentHTML('beforeend', `<span class="badge">${n}</span>`);
  }
}

async function boot() {
  try {
    await loadSchedule();
    store.init(SCHED);
  } catch (e) {
    document.getElementById('app').innerHTML = `<div class="boot">Алдаа: ${esc(e.message)}. Сервер (npm run dev) ажиллаж байгаа эсэхийг шалгана уу.</div>`;
    return;
  }
  try {
    ({ t } = await import('./i18n.js'));
  } catch { /* i18n.js хараахан байхгүй — Монгол fallback */ }
  renderShell();
  if (!(await checkSession())) renderShell();
  window.addEventListener('hashchange', () => { if (session.authed) renderShell(); });
  window.addEventListener('langchange', renderShell);
  window.addEventListener('themechange', () => {
    document.getElementById('theme-toggle')?.setAttribute('aria-pressed', isDark());
  });
  unsubShell = store.subscribe(refreshBadges);
}
boot();
