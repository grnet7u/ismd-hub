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

function form() {
  box.innerHTML = `
    <h2>${esc(info.course)}</h2>
    ${info.title ? `<div class="small muted">${esc(info.title)}</div>` : ''}
    <label class="f" style="margin-top:12px">Оюутны код</label>
    <input id="code" placeholder="ж: B23SM0101" autocapitalize="characters" autocomplete="off" value="${esc(localStorage.getItem('ismd.code') || '')}"/>
    <label class="f" style="margin-top:10px">Овог нэр</label>
    <input id="name" placeholder="ж: Б. Тэмүүлэн" autocomplete="name" value="${esc(localStorage.getItem('ismd.name') || '')}"/>
    <div class="note info" style="margin-top:12px">${info.checksLocation
      ? 'Товч дарахад хөтөч байршлын зөвшөөрөл хүснэ. Асуувал <b>Зөвшөөрөх / Allow</b> дарна уу.'
      : 'Багш энэ ирцийн байршлын шалгалтыг идэвхжүүлээгүй байна.'}</div>
    <p class="small" id="scan-error" role="alert" style="color:var(--bad);margin-bottom:0"></p>
    <button class="btn sec" id="noloc" type="button" style="margin-top:10px;display:none">Байршилгүй бүртгүүлэх (багш шалгана)</button>
    <button class="btn" id="go" type="button" style="margin-top:14px">${info.checksLocation ? 'Байршлаа шалгаад бүртгүүлэх' : 'Ирц бүртгүүлэх'}</button>`;
  box.querySelector('#go').onclick = () => submit(false);
  box.querySelector('#noloc').onclick = () => submit(true);
}

async function submit(noLocation) {
  const code = box.querySelector('#code').value.trim();
  const name = box.querySelector('#name').value.trim();
  const btn = box.querySelector('#go');
  const error = box.querySelector('#scan-error');
  const label = btn.textContent;
  error.textContent = '';
  btn.disabled = true;
  try {
    let pos = null;
    if (info.checksLocation && !noLocation) { btn.textContent = 'Байршлыг тодорхойлж байна…'; pos = await requestLocation(); }
    btn.textContent = 'Бүртгэж байна…';
    localStorage.setItem('ismd.code', code);
    localStorage.setItem('ismd.name', name);
    const r = await api({ action: 'submit', ticket, code, name, lat: pos?.lat, lng: pos?.lng, accuracy: pos?.accuracy, noLocation: !!noLocation, deviceId: deviceId() });
    const t = new Date(r.at).toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit', hour12: false });
    box.innerHTML = `<div class="big">✅</div><h2 class="center" style="justify-content:center">${r.already ? 'Та аль хэдийн бүртгүүлсэн байна' : 'Ирц бүртгэгдлээ!'}</h2><p class="muted center">${esc(r.course)} · ${t}</p>${r.unverified ? '<p class="small center" style="color:var(--warn, #b7791f)">Байршил шалгагдаагүй тул багш баталгаажуулна.</p>' : ''}<p class="small muted center">${esc(name)} (${esc(code.toUpperCase())})</p>`;
  } catch (e) {
    error.textContent = e.message;
    if (e.locationFailed) box.querySelector('#noloc').style.display = '';
    btn.textContent = label;
    btn.disabled = false;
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
