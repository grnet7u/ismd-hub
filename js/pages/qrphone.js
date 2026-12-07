/*
 * Багш: утсаар уншуулах QR ирц (сервертэй, /api/qr).
 * Оюутан утасныхаа камераар QR уншуулахад scan.html нээгдэж, байршил шалгагдан ирц серверт бүртгэгдэнэ.
 * Ирцийн одоогийн demo хуудаснаас (attendance.js, localStorage) тусдаа — өөр төхөөрөмжөөс бүртгүүлэх боломжтой.
 */
import * as store from '../store.js';
import { session, toast, modal } from '../ui.js';
import { esc } from '../util.js';
import { requestLocation } from '../geolocation.js';

const LS = 'ismd.qrphone.sessions';
const saved = () => { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch { return []; } };
const save = (list) => { try { localStorage.setItem(LS, JSON.stringify(list.slice(0, 30))); } catch {} };
let currentId = null;
let scanBase = null; // утас нээх хаяг (localhost биш)

async function api(body) {
  const r = await fetch('/api/qr', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Алдаа (${r.status})`);
  return j;
}

async function getScanBase() {
  if (scanBase === null) scanBase = (await api({ action: 'origin' }).catch(() => ({}))).base || location.origin;
  return scanBase;
}

const fmtT = (ts) => new Date(ts).toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const fmtD = (ts) => new Date(ts).toLocaleString('mn-MN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });

function startView() {
  const s = store.get();
  const list = saved();
  return `
  <div class="grid g2">
    <div class="card" style="max-width:560px">
      <h2>Утсаар уншуулах QR ирц</h2>
      <div class="note info">Оюутнууд <b>өөрсдийн утасны камераар</b> QR-г уншуулна. QR 20 секунд тутам солигдоно, байршил шалгагдана, нэг оюутан нэг л удаа бүртгүүлнэ.</div>
      <label class="f" style="margin-top:12px">Хичээл</label>
      <select id="qcourse">${s.courses.map((c) => `<option value="${esc(c.code)} · бүлэг ${esc(c.sec)}">${esc(c.code)} · бүлэг ${esc(c.sec)}</option>`).join('')}<option value="__other">Өөр…</option></select>
      <input type="text" id="qother" placeholder="Хичээлийн нэр" style="display:none;margin-top:8px"/>
      <label class="f" style="margin-top:12px">Зөвшөөрөх зай (м)</label>
      <input type="number" id="qrad" value="150" min="20" max="5000"/>
      <label class="row small" style="margin-top:12px;gap:8px"><input type="checkbox" id="qloc" checked style="width:auto"/> Оюутны байршлыг шалгах (миний одоогийн байршлаас)</label>
      <div style="margin-top:14px"><button class="btn" id="qstart">QR ирц эхлүүлэх</button></div>
      <div class="small" id="qmsg" role="status" style="margin-top:10px"></div>
    </div>
    <div class="card"><h2>Сүүлийн сешнүүд</h2>
      ${list.length ? list.map((x) => `<div class="li"><div class="sp"><b>${esc(x.course)}</b><div class="small muted">${fmtD(x.createdAt)}</div></div><button class="btn sm sec" data-open="${esc(x.id)}">Нээх</button></div>`).join('') : '<div class="empty">Одоогоор сешн алга.</div>'}
    </div>
  </div>`;
}

function sessionView() {
  return `
  <div class="grid g2">
    <div class="card" style="text-align:center">
      <h2 style="justify-content:center" id="qtitle">…</h2>
      <div id="qbody"><div class="muted">Ачаалж байна…</div></div>
      <div class="row" style="justify-content:center;margin-top:14px;gap:8px">
        <button class="btn sec" id="qback">← Бүх сешн</button>
        <button class="btn danger" id="qclose">Ирц хаах</button>
      </div>
      <div class="small muted" id="qstore" style="margin-top:10px"></div>
      <div class="small muted" id="qlan" style="margin-top:6px"></div>
    </div>
    <div class="card">
      <h2>Ирсэн оюутнууд<span class="sub" id="qcount">0</span></h2>
      <div class="row" style="gap:6px;margin-bottom:10px;flex-wrap:wrap">
        <input type="text" id="mcode" placeholder="Оюутны код" style="flex:1 1 90px"/>
        <input type="text" id="mname" placeholder="Нэр" style="flex:2 1 120px"/>
        <button class="btn sm" id="madd">Гараар нэмэх</button>
        <button class="btn sm sec" id="qcsv">CSV</button>
      </div>
      <button class="btn sm" id="qsend" style="width:100%;margin-bottom:10px">Moodle / infosys руу илгээх</button>
      <div id="qlist"><div class="empty">QR уншуулахыг хүлээж байна…</div></div>
    </div>
  </div>`;
}

function mount(root) {
  let poll = null, rot = null, tick = null, deadline = 0, period = 20000, records = [], sess = null;
  const cred = () => saved().find((x) => x.id === currentId);
  const stop = () => { clearInterval(poll); clearTimeout(rot); clearInterval(tick); };

  function showStart() {
    stop();
    currentId = null;
    root.innerHTML = startView();
    const sel = root.querySelector('#qcourse'), other = root.querySelector('#qother');
    sel.onchange = () => { other.style.display = sel.value === '__other' ? '' : 'none'; };
    root.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => showSession(b.dataset.open)));
    const start = root.querySelector('#qstart'), loc = root.querySelector('#qloc'), msg = root.querySelector('#qmsg');
    const setLabel = () => { start.textContent = loc.checked ? 'Байршлаа шалгаад QR нээх' : 'QR ирц эхлүүлэх'; };
    loc.onchange = () => { msg.textContent = ''; setLabel(); };
    setLabel();
    start.onclick = async () => {
      const course = sel.value === '__other' ? other.value.trim() : sel.value;
      if (!course) { toast('Хичээлийн нэрийг оруулна уу', 'bad'); return; }
      const radius = Number(root.querySelector('#qrad').value);
      start.disabled = true;
      loc.disabled = true;
      msg.style.color = '';
      try {
        let pos = null;
        if (loc.checked) {
          msg.textContent = 'Таны байршлыг тодорхойлж байна. Хөтөч асуувал Зөвшөөрөх дарна уу.';
          pos = await requestLocation();
          if (!/^https:\/\//i.test(await getScanBase())) {
            throw new Error('Утасны QR холбоос HTTP байна. ISMD Hub-ийн HTTPS сайтаас байршлын шалгалттай QR нээнэ үү.');
          }
        }
        msg.textContent = 'Сешн үүсгэж байна…';
        const r = await api({ action: 'create', course, radius, lat: pos?.lat, lng: pos?.lng });
        save([{ id: r.id, key: r.key, course, createdAt: Date.now() }, ...saved()]);
        showSession(r.id);
      } catch (e) {
        msg.style.color = 'var(--bad)';
        msg.textContent = e.message;
      } finally {
        start.disabled = false;
        loc.disabled = false;
      }
    };
  }

  async function refreshQr() {
    const c = cred();
    if (!c) return;
    try {
      const r = await api({ action: 'token', id: c.id, key: c.key });
      const body = root.querySelector('#qbody');
      if (!r.open) { renderClosed(); return; }
      await getScanBase();
      const url = `${scanBase}/scan.html?s=${encodeURIComponent(c.id)}&t=${encodeURIComponent(r.token)}`;
      if (!root.querySelector('#qr')) body.innerHTML = `<div class="qrbox"><div id="qr"></div></div><div class="timer" style="margin:12px 0 6px"><i id="qbar" style="width:100%"></i></div><div class="small muted"><span id="qsec">20</span> секундын дараа шинэ QR · <a id="qlink" target="_blank" rel="noreferrer">туршилтын холбоос</a></div>`;
      const box = root.querySelector('#qr');
      box.innerHTML = '';
      if (window.QRCode) new window.QRCode(box, { text: url, width: 260, height: 260, correctLevel: window.QRCode.CorrectLevel.M });
      else box.textContent = url;
      root.querySelector('#qlink').href = url;
      const lanNote = root.querySelector('#qlan');
      if (lanNote) lanNote.textContent = scanBase.startsWith('http://') && scanBase !== location.origin ? `Утас Mac-тай нэг Wi-Fi-д байх ёстой (${scanBase}). http дээр утасны GPS ажиллахгүй тул локал туршилтад "байршил шалгах"-ыг унтраана уу.` : '';
      period = r.periodMs; deadline = Date.now() + r.nextChangeMs;
      rot = setTimeout(refreshQr, r.nextChangeMs + 150);
    } catch { rot = setTimeout(refreshQr, 3000); }
  }

  function renderClosed() {
    clearTimeout(rot);
    root.querySelector('#qbody').innerHTML = `<div class="stat">${records.length}</div><div class="muted">оюутан бүртгүүлсэн · ирц хаагдсан</div>`;
    const b = root.querySelector('#qclose');
    b.textContent = 'Дахин нээх';
    b.className = 'btn';
  }

  async function refreshList() {
    const c = cred();
    if (!c) return;
    try {
      const r = await api({ action: 'list', id: c.id, key: c.key });
      const wasOpen = sess?.open;
      sess = r.session; records = r.records;
      root.querySelector('#qtitle').textContent = `${sess.course} · ${sess.open ? 'Идэвхтэй' : 'Хаагдсан'}`;
      root.querySelector('#qcount').textContent = records.length;
      root.querySelector('#qstore').textContent = (sess.checksLocation ? `Байршил: ${sess.radius} м дотор` : 'Байршил шалгахгүй') + (sess.persistent ? '' : ' · Demo: өгөгдөл серверийн санах ойд (Upstash холбоогүй)');
      root.querySelector('#qlist').innerHTML = records.length
        ? records.map((x, i) => `<div class="li"><div class="avatar">${i + 1}</div><div class="sp"><b>${esc(x.name)}</b><div class="small muted">${esc(x.code)} · ${x.source === 'manual' ? 'гараар' : x.unverified ? '<b style="color:var(--bad)">⚠ QR · байршилгүй — шалгана уу</b>' : x.distance != null ? `QR · ${x.distance} м` : 'QR'}</div></div><span class="small muted">${fmtT(x.at)}</span><button class="btn sm sec" data-rm="${esc(x.code)}">Хасах</button></div>`).join('')
        : '<div class="empty">QR уншуулахыг хүлээж байна…</div>';
      root.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = async () => {
        if (!confirm(`${b.dataset.rm}-г хасах уу?`)) return;
        await api({ action: 'remove', id: c.id, key: c.key, code: b.dataset.rm }).catch((e) => toast(e.message, 'bad'));
        refreshList();
      }));
      if (wasOpen !== sess.open) {
        const b = root.querySelector('#qclose');
        if (sess.open) { b.textContent = 'Ирц хаах'; b.className = 'btn danger'; if (!rot) refreshQr(); } else renderClosed();
      }
    } catch (e) { toast(e.message, 'bad'); }
  }

  // Moodle / infosys руу оруулахад бэлэн файл: оюутны код (Moodle-ийн ID number), нэр, төлөв, огноо, цаг, тайлбар
  function exportFile(kind) {
    const day = (t) => new Date(t).toLocaleDateString('sv-SE');
    const hm = (t) => new Date(t).toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit', hour12: false });
    const note = (x) => (x.source === 'manual' ? 'Багш гараар нэмсэн' : x.unverified ? 'QR, байршил шалгагдаагүй' : 'QR');
    const rows = kind === 'moodle'
      ? [['idnumber', 'fullname', 'status', 'date', 'time', 'remarks'], ...records.map((x) => [x.code, x.name, 'P', day(x.at), hm(x.at), note(x)])]
      : [['№', 'Оюутны код', 'Овог нэр', 'Хичээл', 'Огноо', 'Цаг', 'Ирц', 'Тайлбар'], ...records.map((x, i) => [i + 1, x.code, x.name, sess?.course || '', day(x.at), hm(x.at), 'Ирсэн', note(x)])];
    const csv = '\uFEFF' + rows.map((r) => r.map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `${kind}-irts-${(sess?.course || 'qr').replace(/[^\p{L}\p{N}]+/gu, '-')}-${day(Date.now())}.csv`;
    a.click();
  }

  function sendDialog() {
    const n = records.length;
    modal(`<h2>Ирцийг Moodle / infosys руу илгээх</h2>
      <p class="small muted">${esc(sess?.course || '')} · ${n} оюутан</p>
      <div class="note" style="margin-top:12px"><b>Moodle руу шууд илгээх: одоогоор холбогдоогүй.</b><br>
        Үүнийг идэвхжүүлэхэд дараах шаардлагатай:
        <ol class="small" style="padding-left:18px;margin:6px 0 0;line-height:1.6">
          <li>UFE-ийн Moodle админ <b>Web services</b>-ийг асааж, ISMD Hub-д зориулсан <b>token</b> үүсгэх</li>
          <li>Хичээл бүр дээр Moodle-ийн <b>Attendance</b> (Ирц) модуль нэмэгдсэн байх</li>
          <li>Оюутны код Moodle-ийн хэрэглэгчийн <b>ID number</b>-тэй таарч байх</li>
        </ol>
        Эдгээр бэлэн болмогц энэ товч ирцийг автоматаар илгээнэ.</div>
      <div class="note" style="margin-top:10px"><b>infosys руу шууд илгээх: одоогоор боломжгүй.</b><br>
        <span class="small">infosys-т гаднаас ирц хүлээж авах нээлттэй API байхгүй. Шууд холболт хийхэд UFE-ийн МТ-ийн төвтэй тохиролцох шаардлагатай.</span></div>
      <h3 style="margin-top:16px">Одоо хийх боломжтой</h3>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">
        <button class="btn" id="xmoodle" ${n ? '' : 'disabled'}>Moodle-д зориулсан файл татах</button>
        <button class="btn sec" id="xinfosys" ${n ? '' : 'disabled'}>infosys-д зориулсан файл татах</button>
      </div>
      <p class="small muted" style="margin-top:10px">Татсан файлаар Moodle-ийн Attendance → <b>Take attendance</b> хэсэгт, infosys-ийн ирцийн хуудсанд гараар тэмдэглэнэ. Файлд оюутны код, нэр, огноо, цаг, тайлбар (QR / байршилгүй / гараар) орсон.</p>`, {
      onMount(w) {
        w.querySelector('#xmoodle').onclick = () => exportFile('moodle');
        w.querySelector('#xinfosys').onclick = () => exportFile('infosys');
      },
    });
  }

  function showSession(id) {
    stop();
    currentId = id;
    sess = null; rot = null;
    root.innerHTML = sessionView();
    root.querySelector('#qback').onclick = showStart;
    root.querySelector('#qclose').onclick = async () => {
      const c = cred();
      const reopen = sess && !sess.open;
      if (!reopen && !confirm('Ирцийг хаах уу? Хаасны дараа оюутнууд бүртгүүлэх боломжгүй.')) return;
      await api({ action: 'close', id: c.id, key: c.key, reopen }).catch((e) => toast(e.message, 'bad'));
      rot = null;
      refreshList();
    };
    root.querySelector('#madd').onclick = async () => {
      const c = cred();
      const code = root.querySelector('#mcode').value, name = root.querySelector('#mname').value;
      try { await api({ action: 'manual', id: c.id, key: c.key, code, name }); root.querySelector('#mcode').value = ''; root.querySelector('#mname').value = ''; refreshList(); }
      catch (e) { toast(e.message, 'bad'); }
    };
    root.querySelector('#qsend').onclick = sendDialog;
    root.querySelector('#qcsv').onclick = () => {
      const rows = [['№', 'Оюутны код', 'Нэр', 'Хэлбэр', 'Цаг', 'Зай (м)'], ...records.map((x, i) => [i + 1, x.code, x.name, x.source === 'manual' ? 'Гараар' : x.unverified ? 'QR (байршилгүй)' : 'QR', new Date(x.at).toLocaleString('mn-MN', { hour12: false }), x.distance ?? ''])];
      const csv = '﻿' + rows.map((r) => r.map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(',')).join('\r\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      a.download = `irts-${sess?.course || 'qr'}.csv`;
      a.click();
    };
    refreshList(); // first answer starts the QR (open) or shows the closed summary
    poll = setInterval(refreshList, 3000);
    tick = setInterval(() => {
      const left = Math.max(0, deadline - Date.now());
      const bar = root.querySelector('#qbar'), sec = root.querySelector('#qsec');
      if (bar) bar.style.width = (left / period) * 100 + '%';
      if (sec) sec.textContent = Math.ceil(left / 1000);
    }, 250);
  }

  if (session.role !== 'teacher') { root.innerHTML = '<div class="card empty">Багш дүр сонгоно уу</div>'; return null; }
  currentId && cred() ? showSession(currentId) : showStart();
  return stop;
}

export default {
  title: 'QR ирц (утас)',
  render() { return '<div class="muted">Ачаалж байна…</div>'; },
  mount,
};
