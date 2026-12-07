/*
 * Track 2: зүүн цэсийг зөвхөн дүрстэй нарийн "rail" болгоно, хулганаар очиход нэр нь гарч өргөснө.
 * Доод хэсгийн "Нэр · Дүр"-ийг аватар + нэр + дүр + профайл руу холбоос болгоно.
 * Шинэ цэсүүдийн (Нүүр, Зар, Профайл, QR ирц) дүрсийг нөхнө.
 * app.js / styles.css-ийг засахгүй: CSS-ийг нэмж, DOM-ийг render бүрийн дараа нөхнө (index.html-д 1 мөр).
 */
import { session } from '../ui.js';
import { profileOf, avatarHtml } from './t2.js';

const ROLE_LABEL = { student: 'Оюутан', teacher: 'Багш', admin: 'Админ' };

const ICONS = {
  hub: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z"/><path d="M9.5 21v-6h5v6"/>',
  home: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5M8 7h8M8 11h6"/>',
  ads: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/><path d="M18 3.5l1 1 2-2"/>',
  attendanceDemo: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3z"/>',
  qrphone: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M9 7h2v2H9zM13 7h2v2h-2zM9 11h2v2H9zM13 13h2M11 18h2"/>',
};

const CSS = `
@media (min-width: 901px) {
  .shell { grid-template-columns: 76px 1fr !important; }
  .side { width: 76px; padding: 14px 10px !important; overflow: visible !important; z-index: 60; transition: width .18s ease, box-shadow .18s ease; }
  .side:hover { width: 236px; box-shadow: 12px 0 32px rgba(15,31,75,.28); }
  .side .logo { padding: 6px 7px 16px !important; white-space: nowrap; overflow: hidden; }
  .side .logo > div { opacity: 0; transition: opacity .12s; }
  .side .logo i { width: 40px !important; height: 40px !important; min-width: 40px; aspect-ratio: 1; flex-shrink: 0; border-radius: 12px !important; }
  .side:hover .logo > div { opacity: 1; }
  .nav-i { padding: 11px 15px !important; white-space: nowrap; overflow: hidden; }
  .nav-i > span:not(.badge) { opacity: 0; transition: opacity .12s; }
  .side:hover .nav-i > span:not(.badge) { opacity: 1; }
  .nav-i .ic { flex-shrink: 0; }
  .nav-i .badge { position: absolute; top: 4px; left: 32px; margin: 0 !important; transform: scale(.85); }
  .side:hover .nav-i .badge { position: static; transform: none; margin-left: auto !important; }
  .side-foot { padding: 8px 4px !important; margin-top: auto; }
}
.t2-me { display: flex; align-items: center; gap: 10px; padding: 8px; border-radius: 14px; color: #fff; text-decoration: none; white-space: nowrap; overflow: hidden; background: rgba(255,255,255,.06); }
.t2-me:hover { background: rgba(255,255,255,.13); }

.t2-me .t2-av { flex-shrink: 0; aspect-ratio: 1; }
.t2-me .t2-av { box-shadow: 0 0 0 2px rgba(255,255,255,.85); }
.t2-me b { display: block; font-size: 13px; overflow: hidden; text-overflow: ellipsis; }
.t2-me small { display: block; font-size: 11px; color: #8fa0d6; }
@media (min-width: 901px) { .t2-me > div { opacity: 0; transition: opacity .12s; } .side:hover .t2-me > div { opacity: 1; } }
`;

function patch() {
  document.querySelectorAll('.nav-i').forEach((a) => {
    const id = (a.getAttribute('href') || '').slice(1);
    const svg = a.querySelector('svg.ic');
    if (svg && !svg.innerHTML.trim() && ICONS[id]) svg.innerHTML = ICONS[id];
    if (svg && ICONS[id] && (id === 'home' || id === 'hub') && !svg.dataset.t2) { svg.innerHTML = ICONS[id]; svg.dataset.t2 = '1'; }
    const label = a.querySelector('span:not(.badge)');
    if (label && !a.title) a.title = label.textContent;
  });
  const foot = document.querySelector('.side-foot');
  if (foot && !foot.dataset.t2) {
    foot.dataset.t2 = '1';
    const me = profileOf(session.uid);
    const linkable = session.role !== 'admin';
    foot.innerHTML = `<a class="t2-me" ${linkable ? 'href="#profile"' : ''} title="${linkable ? 'Миний профайл' : ''}">${avatarHtml(me, 36)}<div><b></b><small>${ROLE_LABEL[session.role] || ''}${me.code ? ' · ' + me.code : ''}</small></div></a>`;
    foot.querySelector('b').textContent = me.name;
    foot.querySelector('a').addEventListener('click', () => { try { sessionStorage.removeItem('ismd.profile'); } catch {} });
  }
}

function init() {
  const st = document.createElement('style');
  st.id = 't2-shell-css';
  st.textContent = CSS;
  document.head.appendChild(st);
  const app = document.getElementById('app');
  if (!app) return;
  new MutationObserver(() => patch()).observe(app, { childList: true, subtree: true });
  patch();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
