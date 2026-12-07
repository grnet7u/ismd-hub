/* Нэвтрэх / бүртгүүлэх (redesign v2). /api/auth-тай ажиллана; demo дүрээр орох сонголттой (pitch). */
import * as store from '../store.js';
import { session } from '../ui.js';

let mode = 'login';
let regRole = 'student';

async function api(body) {
  let r;
  try {
    r = await fetch('/api/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('Сервертэй холбогдож чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Алдаа гарлаа (' + r.status + ')');
  return j;
}

/** Бүртгэлтэй хэрэглэгчийг локал store-ийн users-д нэмнэ (хуудсууд s.users[uid]-ээс нэр, дүр уншдаг). */
export function ensureUser(u) {
  const cur = store.get().users[u.id];
  if (cur && cur.name === u.name && cur.role === u.role && cur.code === u.code) return;
  store.update((s) => { s.users[u.id] = { ...(s.users[u.id] || {}), id: u.id, role: u.role, name: u.name, code: u.code || '', email: u.email }; });
}

function formHtml() {
  const reg = mode === 'register';
  return `
  <img class="ismd-logo mobile-logo" src="assets/ismd-logo.png" width="331" height="81" alt="ISMD Hub">
  <div class="seg" role="tablist" style="width:100%"><button type="button" data-mode="login" class="${reg ? '' : 'on'}" style="flex:1">Нэвтрэх</button><button type="button" data-mode="register" class="${reg ? 'on' : ''}" style="flex:1">Бүртгүүлэх</button></div>
  <form id="authf" class="stack" style="margin-top:18px" novalidate>
    ${reg ? `<div><label class="f" for="an">Овог нэр</label><input id="an" type="text" autocomplete="name" maxlength="60" required></div>
      <div><label class="f">Би</label><div class="seg" style="width:100%">${[['student', 'Оюутан'], ['teacher', 'Багш']].map(([r, l]) => `<button type="button" data-rr="${r}" class="${regRole === r ? 'on' : ''}" style="flex:1">${l}</button>`).join('')}</div></div>
      ${regRole === 'student' ? '<div><label class="f" for="ac">Оюутны код</label><input id="ac" type="text" placeholder="B23SM0101" maxlength="20" autocomplete="off" required></div>' : ''}` : ''}
    <div><label class="f" for="ae">Имэйл</label><input id="ae" type="email" autocomplete="email" maxlength="120" required></div>
    <div><label class="f" for="ap">Нууц үг${reg ? ' (8+ тэмдэгт)' : ''}</label><input id="ap" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" minlength="8" maxlength="128" required></div>
    ${reg ? '<div class="note">ISMD Hub-д зориулж <b>шинэ</b> нууц үг гаргана уу. UFE, Moodle-ийн нууц үгээ бүү ашигла.</div>' : ''}
    <div id="aerr" class="small" role="alert" style="color:var(--bad);min-height:1em"></div>
    <button class="btn" type="submit" style="width:100%">${reg ? 'Бүртгүүлэх' : 'Нэвтрэх'}</button>
  </form>
  <div class="l-demo"><span class="small muted">Эсвэл demo-гоор үзэх:</span>
    <div class="row wrap" style="gap:6px">${[['student', 'Оюутан'], ['teacher', 'Багш'], ['admin', 'Админ']].map(([r, l]) => `<button type="button" class="btn sm sec" data-demo="${r}">${l}</button>`).join('')}</div></div>`;
}

export function renderLogin(app, onDone) {
  app.innerHTML = `<div class="l-wrap"><div class="l-card">
    <aside class="l-side">
      <div class="logo"><img class="ismd-logo" src="assets/ismd-logo.png" width="331" height="81" alt="ISMD Hub"></div>
      <h1>Хуваарь, ирц, баг, мэдээ — нэг дор.</h1>
      <div class="l-blks"><span class="d-blk y">Ирц</span><span class="d-blk p">Даалгавар</span><span class="d-blk o">Баг</span><span class="d-blk b">Сул анги</span></div>
      <p class="small" style="color:#8b867c">UFE · Мэдээллийн систем менежмент · DEMO</p>
    </aside>
    <section class="l-form" id="lform">${formHtml()}</section>
  </div></div>`;
  const box = app.querySelector('#lform');
  const draw = () => { box.innerHTML = formHtml(); };
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode],[data-rr],[data-demo]');
    if (!b) return;
    if (b.dataset.mode) { mode = b.dataset.mode; draw(); }
    else if (b.dataset.rr) { regRole = b.dataset.rr; draw(); }
    else { session.demoLogin(b.dataset.demo); onDone(); }
  });
  box.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = (id) => box.querySelector('#' + id)?.value || '';
    const err = box.querySelector('#aerr'), btn = box.querySelector('button[type=submit]');
    const body = mode === 'register'
      ? { action: 'register', name: v('an'), email: v('ae'), password: v('ap'), role: regRole, code: v('ac') }
      : { action: 'login', email: v('ae'), password: v('ap') };
    if (!body.email || !body.password) { err.textContent = 'Имэйл, нууц үгээ оруулна уу.'; return; }
    btn.disabled = true; err.textContent = '';
    try {
      const res = await api(body);
      session.login(res);
      ensureUser(res.user);
      onDone();
    } catch (x) {
      err.textContent = x.message;
      btn.disabled = false;
    }
  });
}

/** Хадгалсан token-ыг сервероор шалгана. 401 бол гаргана; сүлжээгүй бол кэшээр үргэлжилнэ. Буцаах: хүчинтэй эсэх. */
export async function checkSession() {
  if (!session.account) return true;
  try {
    const res = await api({ action: 'me', token: session.token });
    ensureUser(res.user);
    return true;
  } catch (x) {
    if (/Сервертэй холбогдож/.test(x.message)) return true;
    session.logout();
    return false;
  }
}
