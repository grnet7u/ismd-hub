/* UI-ийн хамтын хэсэг: session (дүр), toast, modal. Дүр нь tab бүрт тусдаа (2 tab-аар багш+оюутан зэрэг үзүүлнэ). */
import { esc } from './util.js';

const ROLE_UID = { student: 's1', teacher: 't1', admin: 'a1' };
const AUTH_KEY = 'ismd.auth';
let role = 'student';
let demo = false;
let auth = null; // { token, user: { id, email, name, role, code } } — /api/auth-аас
try { role = sessionStorage.getItem('ismd.role') || 'student'; demo = sessionStorage.getItem('ismd.demo') === '1'; } catch {}
try { auth = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch {}

// Бүртгэлтэй хэрэглэгч: дүр нь бүртгэлийнх (солигдохгүй). Demo: дүр tab бүрт тусдаа (2 tab-аар багш+оюутан).
export const session = {
  get role() { return auth ? auth.user.role : role; },
  get uid() { return auth ? auth.user.id : ROLE_UID[role]; },
  get account() { return auth?.user || null; },
  get token() { return auth?.token || ''; },
  get authed() { return !!auth || demo; },
  set(r) { role = r; try { sessionStorage.setItem('ismd.role', r); } catch {} },
  demoLogin(r) { demo = true; this.set(r); try { sessionStorage.setItem('ismd.demo', '1'); } catch {} },
  login(a) { auth = a; demo = false; try { localStorage.setItem(AUTH_KEY, JSON.stringify(a)); sessionStorage.removeItem('ismd.demo'); } catch {} },
  logout() { auth = null; demo = false; try { localStorage.removeItem(AUTH_KEY); sessionStorage.removeItem('ismd.demo'); } catch {} },
};

export function toast(msg, kind = '') {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2800);
  setTimeout(() => el.remove(), 3300);
}

export function modal(html, { onMount, wide } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><button class="modal-x" aria-label="Хаах">×</button>${html}</div>`;
  const close = () => wrap.remove();
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('.modal-x')) close(); });
  document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
  document.body.appendChild(wrap);
  onMount?.(wrap, close);
  return close;
}

export const go = (page) => { location.hash = page; };
export { esc };
