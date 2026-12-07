/* Апп-ын бүрхүүл: навигац, дүр сонгогч, мэдэгдэл, роутер (#hash). */
import { loadSchedule, SCHED } from './data.js';
import * as store from './store.js';
import { session, toast } from './ui.js';
import { esc, icon, ago } from './util.js';

import { PAGES, NAV } from './registry.js';

// Track 4-ийн i18n (js/i18n.js). Динамик import: t4-ийн PR merge болоогүй байсан ч апп эвдрэхгүй,
// файл байхгүй бол Монгол нэр (fallback) харагдана. Merge болмогц автоматаар ажиллана.
let t = (_key, fallback) => fallback;

const ROLE_LABEL = { student: 'Оюутан', teacher: 'Багш', admin: 'Админ' };

let cleanup = null;
let unsubShell = null;
let popOpen = false;

const allowed = () => NAV[session.role];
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
      <div class="logo"><i>IS</i><div>ISMD Hub<small>UFE · нэгдсэн платформ</small></div></div>
      ${allowed().map((id) => {
        const p = PAGES[id];
        const badge = id === 'chat' && chatBadge ? `<span class="badge">${chatBadge}</span>` : '';
        return `<a class="nav-i ${id === cur ? 'on' : ''}" href="#${id}" ${id === cur ? 'aria-current="page"' : ''}>${icon(id, 20)}<span>${esc(t('nav.' + id, p.title))}</span>${badge}</a>`;
      }).join('')}
      <div class="side-foot">${esc(me.name)} · ${ROLE_LABEL[session.role]}</div>
    </aside>
    <div class="main">
      <div class="ribbon"><b>DEMO</b> · Зохиомол өгөгдөл. Хуваарь, сул анги нь UFE-ийн бодит хуваарийн Excel-ээс тооцогдсон. Moodle, Teams, infosys-тэй холболт хараахан хийгдээгүй.</div>
      <div class="top">
        <h1>${esc(page.title)}</h1>
        <div class="seg" role="group" aria-label="Дүр сонгох (demo)">
          ${Object.keys(NAV).map((r) => `<button data-role="${r}" class="${r === session.role ? 'on' : ''}">${ROLE_LABEL[r]}</button>`).join('')}
        </div>
        <button class="bell" id="bell" aria-label="Мэдэгдэл">${icon('bell', 20)}${unread ? `<span class="badge">${unread}</span>` : ''}</button>
      </div>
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
  revealActiveNav();
}

// Гар утсан дээр доод nav хэвтээ scroll-той: идэвхтэй цэсийг харагдах хэсэгт гаргана
function revealActiveNav() {
  const side = document.querySelector('.side');
  const on = side?.querySelector('.nav-i.on');
  if (!on || side.scrollWidth <= side.clientWidth) return;
  side.scrollLeft = on.offsetLeft - (side.clientWidth - on.offsetWidth) / 2;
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
  const chatLink = document.querySelector('.nav-i[href="#chat"]');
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
  window.addEventListener('hashchange', renderShell);
  window.addEventListener('langchange', renderShell);
  unsubShell = store.subscribe(refreshBadges);
}
boot();
