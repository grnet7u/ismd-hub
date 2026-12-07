/* Оюутны утас: багшийн QR-г камераар уншуулахад нээгдэнэ (scan.html?s=<сешн>&t=<токен>). */
import { esc } from './util.js';
import { requestLocation } from './geolocation.js';

const box = document.getElementById('box');
let ticket = '', info = null;

async function api(body) {
  const r = await fetch('/api/qr', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Алдаа (${r.status})`);
  return j;
}

function deviceId() {
  let id = localStorage.getItem('ismd.device');
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('ismd.device', id);
  }
  return id;
}

function fail(msg) {
  box.innerHTML = `<div class="big">⏱️</div><h2 class="center" style="justify-content:center">Бүртгэж чадсангүй</h2><p class="muted center">${esc(msg)}</p>`;
}

const AUTH_KEY = 'ismd.auth'; // js/ui.js-тэй ижил: апп-д нэвтэрсэн бол энд ч нэвтэрсэн
const getAuth = () => { try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch { return null; } };
const setAuth = (a) => { try { a ? localStorage.setItem(AUTH_KEY, JSON.stringify(a)) : localStorage.removeItem(AUTH_KEY); } catch {} };

async function authApi(body) {
  const r = await fetch('/api/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || `Алдаа (${r.status})`), { status: r.status });
  return j;
}

const head = () => `<h2>${esc(info.course)}</h2>${info.title ? `<div class="small muted">${esc(info.title)}</div>` : ''}`;

/** Нэвтрээгүй бол: ISMD Hub-ийн бүртгэлээр энд шууд нэвтэрнэ. */
function loginForm(msg = '') {
  box.innerHTML = `${head()}
    <div class="note info" style="margin-top:12px">Ирцийг <b>өөрийн профайлаар</b> өгнө. ISMD Hub-ийн бүртгэлээрээ нэвтэрнэ үү.</div>
    <label class="f" style="margin-top:12px">Имэйл</label>
    <input id="email" type="email" autocomplete="username" inputmode="email"/>
    <label class="f" style="margin-top:10px">Нууц үг</label>
    <input id="pw" type="password" autocomplete="current-password"/>
    <p class="small" id="scan-error" role="alert" style="color:var(--bad);margin-bottom:0">${esc(msg)}</p>
    <button class="btn" id="login" type="button" style="margin-top:14px">Нэвтрэх</button>
    <p class="small muted center" style="margin-top:12px">Бүртгэлгүй бол <a href="/" target="_blank" rel="noopener">ISMD Hub</a>-д оюутны кодоороо бүртгүүлээд энэ хуудас руу буцаж ирнэ үү (QR 3 минут хүчинтэй).</p>`;
  const btn = box.querySelector('#login');
  btn.onclick = async () => {
    const err = box.querySelector('#scan-error');
    err.textContent = '';
    btn.disabled = true;
    try {
      const a = await authApi({ action: 'login', email: box.querySelector('#email').value, password: box.querySelector('#pw').value });
      setAuth(a);
      profileView();
    } catch (e) { err.textContent = e.message; btn.disabled = false; }
  };
}

/** Нэвтэрсэн бол: профайл харагдаж, нэг товчоор ирц өгнө. Код/нэрийг гараар бичихгүй. */
async function profileView() {
  const a = getAuth();
  if (!a?.token) return loginForm();
  let user = a.user;
  try { user = (await authApi({ action: 'me', token: a.token })).user; } catch (e) {
    if (e.status === 401) { setAuth(null); return loginForm(e.message); }
  }
  if (user.role !== 'student' || !user.code) {
    box.innerHTML = `${head()}<div class="note" style="margin-top:12px">Та <b>${esc(user.name)}</b> (${user.role === 'teacher' ? 'багш' : 'оюутны кодгүй'}) бүртгэлээр нэвтэрсэн байна. Ирцийг зөвхөн оюутны профайлаар өгнө.</div>
      <button class="btn sec" id="logout" type="button" style="margin-top:14px">Өөр бүртгэлээр нэвтрэх</button>`;
    box.querySelector('#logout').onclick = () => { setAuth(null); loginForm(); };
    return;
  }
  box.innerHTML = `${head()}
    <div class="li" style="margin-top:14px;align-items:center"><div class="avatar">${esc((user.name || '?').trim().charAt(0).toUpperCase())}</div>
      <div class="sp"><b id="pname">${esc(user.name)}</b><div class="small muted" id="pcode">${esc(user.code)}</div></div></div>
    <div class="note info" style="margin-top:12px">${info.checksLocation
      ? 'Товч дарахад хөтөч байршлын зөвшөөрөл хүснэ. Асуувал <b>Зөвшөөрөх / Allow</b> дарна уу.'
      : 'Багш энэ ирцийн байршлын шалгалтыг идэвхжүүлээгүй байна.'}</div>
    <p class="small" id="scan-error" role="alert" style="color:var(--bad);margin-bottom:0"></p>
    <button class="btn" id="go" type="button" style="margin-top:14px">${info.checksLocation ? 'Профайлаараа ирц өгөх (байршил шалгана)' : 'Профайлаараа ирц өгөх'}</button>
    <button class="btn sec" id="noloc" type="button" style="margin-top:10px;display:none">Байршилгүй бүртгүүлэх (багш шалгана)</button>
    <p class="small muted center" style="margin-top:10px">Энэ таны профайл биш үү? <a href="#" id="logout">Гарах</a></p>`;
  box.querySelector('#go').onclick = () => submit(false);
  box.querySelector('#noloc').onclick = () => submit(true);
  box.querySelector('#logout').onclick = (e) => { e.preventDefault(); setAuth(null); loginForm(); };
}

async function submit(noLocation) {
  const btn = box.querySelector('#go');
  const error = box.querySelector('#scan-error');
  const label = btn.textContent;
  error.textContent = '';
  btn.disabled = true;
  try {
    let pos = null;
    if (info.checksLocation && !noLocation) { btn.textContent = 'Байршлыг тодорхойлж байна…'; pos = await requestLocation(); }
    btn.textContent = 'Бүртгэж байна…';
    const r = await api({ action: 'submit', ticket, authToken: getAuth()?.token, lat: pos?.lat, lng: pos?.lng, accuracy: pos?.accuracy, noLocation: !!noLocation, deviceId: deviceId() });
    const t = new Date(r.at).toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit', hour12: false });
    box.innerHTML = `<div class="big">✅</div><h2 class="center" style="justify-content:center">${r.already ? 'Та аль хэдийн бүртгүүлсэн байна' : 'Ирц бүртгэгдлээ!'}</h2><p class="muted center">${esc(r.course)} · ${t}</p>${r.unverified ? '<p class="small center" style="color:var(--warn, #b7791f)">Байршил шалгагдаагүй тул багш баталгаажуулна.</p>' : ''}<p class="small muted center">${esc(r.name || '')} (${esc(r.code || '')})</p>`;
  } catch (e) {
    if (/нэвтэр/i.test(e.message)) { setAuth(null); loginForm(e.message); return; }
    error.textContent = e.message;
    if (e.locationFailed) box.querySelector('#noloc').style.display = '';
    btn.textContent = label;
    btn.disabled = false;
  }
}

/** Компьютерээс: багшийн дэлгэц дээрх 6 оронтой кодоор нэвтрэх. */
function codeForm(msg = '') {
  box.innerHTML = `<h2>Ирц бүртгүүлэх</h2>
    <p class="small muted">Багшийн дэлгэц дээрх QR-ийн доорх <b>6 оронтой кодыг</b> оруулна уу. Код 20 секунд тутам солигдоно.</p>
    <input id="pin" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123 456" aria-label="6 оронтой код"
      style="font-size:32px;letter-spacing:.15em;text-align:center;font-variant-numeric:tabular-nums;margin-top:8px"/>
    <p class="small" id="scan-error" role="alert" style="color:var(--bad);margin-bottom:0">${esc(msg)}</p>
    <button class="btn" id="pingo" type="button" style="margin-top:14px">Үргэлжлүүлэх</button>
    <p class="small muted center" style="margin-top:12px">Утсаар бол багшийн дэлгэц дээрх QR-г камераар уншуулна.</p>`;
  const inp = box.querySelector('#pin'), btn = box.querySelector('#pingo');
  inp.focus();
  inp.addEventListener('input', () => { const d = inp.value.replace(/\D/g, '').slice(0, 6); inp.value = d.length > 3 ? `${d.slice(0, 3)} ${d.slice(3)}` : d; if (d.length === 6) go(); });
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  btn.onclick = go;
  let busy = false;
  async function go() {
    const pin = inp.value.replace(/\D/g, '');
    if (pin.length !== 6) { box.querySelector('#scan-error').textContent = '6 оронтой кодоо оруулна уу.'; return; }
    if (busy) return;
    busy = true; btn.disabled = true; btn.textContent = 'Шалгаж байна…';
    try {
      const r = await api({ action: 'startCode', pin });
      ticket = r.ticket; info = r;
      profileView();
    } catch (e) {
      busy = false; btn.disabled = false; btn.textContent = 'Үргэлжлүүлэх';
      box.querySelector('#scan-error').textContent = e.message;
      inp.select();
    }
  }
}

const p = new URLSearchParams(location.search);
if (!p.get('s') || !p.get('t')) codeForm();
else api({ action: 'start', id: p.get('s'), t: p.get('t') })
  .then((r) => {
    ticket = r.ticket;
    info = r;
    history.replaceState(null, '', 'scan.html'); // токеныг хаягаас арилгана (screenshot дамжуулахаас сэргийлнэ)
    profileView();
  })
  .catch((e) => fail(e.message));
