/* Оюутны утас: багшийн QR-г камераар уншуулахад нээгдэнэ (scan.html?s=<сешн>&t=<токен>). */
import { esc } from './util.js';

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

function getPos() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Энэ хөтөч байршил тодорхойлж чадахгүй.'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => reject(new Error(e.code === 1
        ? 'Байршлын зөвшөөрөл өгөөгүй байна. Хөтчийн тохиргооноос энэ сайтад байршлыг зөвшөөрнө үү.'
        : 'Байршлыг тодорхойлж чадсангүй. GPS асаалттай эсэхийг шалгаад дахин оролдоно уу.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

function fail(msg) {
  box.innerHTML = `<div class="big">⏱️</div><h2 class="center" style="justify-content:center">Бүртгэж чадсангүй</h2><p class="muted center">${esc(msg)}</p>`;
}

function form(err = '') {
  box.innerHTML = `
    <h2>${esc(info.course)}</h2>
    ${info.title ? `<div class="small muted">${esc(info.title)}</div>` : ''}
    <label class="f" style="margin-top:12px">Оюутны код</label>
    <input id="code" placeholder="ж: B23SM0101" autocapitalize="characters" autocomplete="off" value="${esc(localStorage.getItem('ismd.code') || '')}"/>
    <label class="f" style="margin-top:10px">Овог нэр</label>
    <input id="name" placeholder="ж: Б. Тэмүүлэн" autocomplete="name" value="${esc(localStorage.getItem('ismd.name') || '')}"/>
    ${info.checksLocation ? '<div class="note info" style="margin-top:12px">Ирц бүртгэхэд таны байршлыг шалгана. Утас асуухад <b>“Allow / Зөвшөөрөх”</b> дарна уу.</div>' : ''}
    ${err ? `<div class="note" style="margin-top:12px;background:#fdecec;color:#9b1c1c">${esc(err)}</div>` : ''}
    <button class="btn" id="go" style="margin-top:14px">Ирц бүртгүүлэх</button>`;
  box.querySelector('#go').onclick = submit;
}

async function submit() {
  const code = box.querySelector('#code').value.trim();
  const name = box.querySelector('#name').value.trim();
  const btn = box.querySelector('#go');
  btn.disabled = true;
  try {
    let pos = null;
    if (info.checksLocation) { btn.textContent = 'Байршлыг тодорхойлж байна…'; pos = await getPos(); }
    btn.textContent = 'Бүртгэж байна…';
    localStorage.setItem('ismd.code', code);
    localStorage.setItem('ismd.name', name);
    const r = await api({ action: 'submit', ticket, code, name, lat: pos?.lat, lng: pos?.lng, accuracy: pos?.accuracy, deviceId: deviceId() });
    const t = new Date(r.at).toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit', hour12: false });
    box.innerHTML = `<div class="big">✅</div><h2 class="center" style="justify-content:center">${r.already ? 'Та аль хэдийн бүртгүүлсэн байна' : 'Ирц бүртгэгдлээ!'}</h2><p class="muted center">${esc(r.course)} · ${t}</p><p class="small muted center">${esc(name)} (${esc(code.toUpperCase())})</p>`;
  } catch (e) {
    form(e.message);
  }
}

const p = new URLSearchParams(location.search);
api({ action: 'start', id: p.get('s'), t: p.get('t') })
  .then((r) => {
    ticket = r.ticket;
    info = r;
    history.replaceState(null, '', 'scan.html'); // токеныг хаягаас арилгана (screenshot дамжуулахаас сэргийлнэ)
    form();
  })
  .catch((e) => fail(e.message));
