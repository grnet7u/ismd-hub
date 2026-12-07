/* UI-ийн хамтын хэсэг: session (дүр), toast, modal. Дүр нь tab бүрт тусдаа (2 tab-аар багш+оюутан зэрэг үзүүлнэ). */
import { esc } from './util.js';

const ROLE_UID = { student: 's1', teacher: 't1', admin: 'a1' };
let role = 'student';
try { role = sessionStorage.getItem('ismd.role') || 'student'; } catch {}

export const session = {
  get role() { return role; },
  get uid() { return ROLE_UID[role]; },
  set(r) { role = r; try { sessionStorage.setItem('ismd.role', r); } catch {} },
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
