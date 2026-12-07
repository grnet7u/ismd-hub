import * as store from '../store.js';
import { SCHED } from '../data.js';
import { session, toast } from '../ui.js';
import { esc, icon, courseColor, initials } from '../util.js';
import { genToken, tokenValid, geoStatus, pct } from '../logic.js';

const ROTATE_MS = 20000;

function getPos() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { timeout: 4000, maximumAge: 30000 },
    );
  });
}

/* ---------- Багш ---------- */
function teacherView() {
  const s = store.get();
  const se = s.session;
  if (!se) {
    let pick = '';
    try { pick = sessionStorage.getItem('ismd.pick') || ''; } catch {}
    return `<div class="card" style="max-width:560px"><h2>${icon('attendance', 18)} Шинэ ирцийн сешн</h2>
      <label class="f">Хичээл</label>
      <select id="acode">${s.courses.map((c) => `<option value="${esc(c.code)}" ${c.code === pick ? 'selected' : ''}>${esc(c.code)} · бүлэг ${esc(c.sec)}</option>`).join('')}</select>
      <div class="note info" style="margin-top:12px">QR код 20 секунд тутам солигдоно. Эхлүүлэх үед таны байршлыг эх цэг болгон авна (зөвшөөрвөл). Оюутны байршил 150 м-ээс хол бол "байршил зөрсөн" гэж тэмдэглэгдэнэ.</div>
      <div style="margin-top:14px"><button class="btn" id="astart">${icon('attendance', 16)} Ирц эхлүүлэх</button></div></div>`;
  }
  const students = store.students();
  const presentN = Object.keys(se.present).length;
  return `
  <div class="grid g2">
    <div class="card" style="text-align:center">
      <h2 style="justify-content:center">${esc(se.code)} · ${se.open ? 'Идэвхтэй' : 'Хаагдсан'}</h2>
      ${se.open ? `
        <div class="qrbox"><div id="qr"></div></div>
        <div class="token" id="tok" style="margin-top:10px">${esc(se.token)}</div>
        <div class="timer" style="margin:8px 0"><i id="tbar" style="width:100%"></i></div>
        <div class="small muted">Код <span id="tsec">20</span> секундын дараа солигдоно</div>
        <div class="row" style="justify-content:center;margin-top:14px"><button class="btn danger" id="aclose">Ирц хаах</button></div>
      ` : `<div class="stat">${presentN}/${students.length}</div><div class="muted">оюутан ирсэн</div>
        <div class="row" style="justify-content:center;margin-top:14px"><button class="btn" id="anew">Шинэ сешн</button></div>`}
    </div>
    <div class="card"><h2>Оюутнууд<span class="sub" id="acount">${presentN}/${students.length}</span></h2>
      <div id="alist">${rosterHtml(se, students)}</div>
    </div>
  </div>`;
}

function rosterHtml(se, students) {
  return students.map((u) => {
    const p = se.present[u.id];
    const geo = p ? { ok: '<span class="chip ok">байршил зөв</span>', far: '<span class="chip warn">байршил зөрсөн</span>', unknown: '<span class="chip gray">байршил тодорхойгүй</span>', manual: '<span class="chip gray">гараар</span>' }[p.geo] : '';
    return `<div class="li"><div class="avatar" ${p ? '' : 'style="background:#eee9dc;color:#8a8574"'}>${esc(initials(u.name))}</div>
      <div class="sp"><b>${esc(u.name)}</b><div class="small muted">${esc(u.code)}</div></div>
      ${p ? `<span class="small muted">${new Date(p.at).toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit' })}</span>${geo}` : '<span class="chip gray">ирээгүй</span>'}
      ${se.open ? `<button class="btn sm sec" data-tog="${u.id}">${p ? 'Хасах' : 'Ирсэн'}</button>` : ''}
    </div>`;
  }).join('');
}

function mountTeacher(root) {
  let timer = null, qr = null;
  const draw = () => {
    const se = store.get().session;
    if (!se?.open) return;
    const el = root.querySelector('#qr');
    if (el && window.QRCode) {
      el.innerHTML = '';
      qr = new window.QRCode(el, { text: `ISMD|${se.id}|${se.token}`, width: 200, height: 200, correctLevel: window.QRCode.CorrectLevel.M });
    } else if (el) el.textContent = se.token;
  };
  const tick = () => {
    const se = store.get().session;
    if (!se?.open) return;
    const left = ROTATE_MS - (Date.now() - se.tokenAt);
    if (left <= 0) { store.rotateToken(genToken()); return; }
    const bar = root.querySelector('#tbar'), sec = root.querySelector('#tsec');
    if (bar) bar.style.width = (left / ROTATE_MS) * 100 + '%';
    if (sec) sec.textContent = Math.ceil(left / 1000);
  };
  const full = () => { root.innerHTML = teacherView(); bind(); draw(); };
  let lastToken = store.get().session?.token;
  const bind = () => {
    root.querySelector('#astart')?.addEventListener('click', async () => {
      const code = root.querySelector('#acode').value;
      const ref = await getPos();
      store.startSession({ id: 'S' + Date.now().toString(36), code, open: true, token: genToken(), prevToken: null, tokenAt: Date.now(), ref, present: {}, startedAt: Date.now() });
      toast(ref ? 'Байршлын эх цэг тэмдэглэгдлээ' : 'Байршил авч чадсангүй. Байршлын шалгалтгүйгээр явна', ref ? 'ok' : '');
      try { sessionStorage.removeItem('ismd.pick'); } catch {}
    });
    root.querySelector('#aclose')?.addEventListener('click', () => { store.closeSession(); toast('Ирц хаагдлаа. Ирцийн түүх шинэчлэгдлээ', 'ok'); });
    root.querySelector('#anew')?.addEventListener('click', () => store.clearSession());
    root.querySelectorAll('[data-tog]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.tog;
      store.get().session.present[id] ? store.removePresent(id) : store.recordPresent(id, { at: Date.now(), geo: 'manual' });
    }));
  };
  bind(); draw();
  const un = store.subscribe((st) => {
    const se = st.session;
    const hasForm = !!root.querySelector('#astart');
    const hasQr = !!root.querySelector('#qr');
    if (!se) { if (!hasForm) full(); return; }
    if (hasForm || se.open !== hasQr) { full(); return; }
    if (!se.open) return;
    if (se.token !== lastToken) {
      lastToken = se.token;
      draw();
      const t = root.querySelector('#tok');
      if (t) t.textContent = se.token;
    }
    const list = root.querySelector('#alist');
    if (list) { list.innerHTML = rosterHtml(se, store.students()); bind(); }
    const c = root.querySelector('#acount');
    if (c) c.textContent = `${Object.keys(se.present).length}/${store.students().length}`;
  });
  timer = setInterval(tick, 1000);
  return () => { un(); clearInterval(timer); };
}

/* ---------- Оюутан ---------- */
function studentView() {
  const s = store.get();
  const u = session.uid;
  const se = s.session;
  const mine = se?.present?.[u];
  return `
  <div class="grid g2">
    <div class="card"><h2>${icon('attendance', 18)} Ирц бүртгүүлэх</h2>
      ${se?.open ? `
        <div class="note info">Идэвхтэй сешн: <b>${esc(se.code)}</b>${mine ? ' · <b>Та бүртгэгдсэн</b>' : ''}</div>
        <div style="margin-top:14px"><label class="f">Багшийн QR доорх 6 тэмдэгт код</label>
        <div class="row"><input type="text" id="tokin" maxlength="6" placeholder="ABC123" style="text-transform:uppercase;letter-spacing:.2em;font-weight:800" ${mine ? 'disabled' : ''}/><button class="btn" id="tokgo" ${mine ? 'disabled' : ''}>Бүртгүүлэх</button></div></div>
        <div class="small muted" style="margin-top:12px">Утсаар QR-ийг камераар уншуулах хэсэг backend холбогдсоны дараа ажиллана. Одоогийн demo-д кодыг гараар оруулна.
        <br><button class="btn ghost sm" id="demoscan" ${mine ? 'disabled' : ''}>Demo: QR-ийг уншсан гэж үзэх</button></div>
      ` : '<div class="empty">Одоогоор идэвхтэй ирцийн сешн алга.<div class="small" style="margin-top:6px">Багш (өөр tab дээр "Багш" дүр сонгоод) ирц эхлүүлэхэд энд шууд харагдана.</div></div>'}
    </div>
    <div class="card"><h2>Ирцийн түүх</h2>
      ${s.courses.map((c) => {
        const a = store.attStats(c.code, u);
        const cls = a.pct < 70 ? 'bad' : a.pct < 80 ? 'warn' : '';
        return `<div style="margin:12px 0"><div class="row"><b style="color:${courseColor(c.code)}">${esc(c.code)}</b><span class="sp"></span><b>${a.pct}%</b><span class="small muted">${a.present}/${a.total}</span></div><div class="bar ${cls}"><i style="width:${a.pct}%"></i></div></div>`;
      }).join('')}
    </div>
  </div>`;
}

async function submit(token) {
  const u = session.uid;
  const se = store.get().session;
  if (!tokenValid(se, token)) { toast('Код буруу эсвэл хугацаа дууссан', 'bad'); return; }
  if (se.present[u]) { toast('Та аль хэдийн бүртгүүлсэн'); return; }
  const pos = se.ref ? await getPos() : null;
  const geo = geoStatus(se.ref, pos);
  store.recordPresent(u, { at: Date.now(), geo });
  toast(geo === 'far' ? 'Бүртгэгдлээ, гэхдээ байршил зөрсөн гэж тэмдэглэгдлээ' : 'Ирц амжилттай бүртгэгдлээ', geo === 'far' ? '' : 'ok');
}

function mountStudent(root) {
  const bind = () => {
    root.querySelector('#tokgo')?.addEventListener('click', () => submit(root.querySelector('#tokin').value));
    root.querySelector('#tokin')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(e.target.value); });
    root.querySelector('#demoscan')?.addEventListener('click', () => submit(store.get().session?.token));
  };
  bind();
  const un = store.subscribe(() => {
    const typed = root.querySelector('#tokin')?.value || '';
    root.innerHTML = studentView();
    const i = root.querySelector('#tokin'); if (i) i.value = typed;
    bind();
  });
  return un;
}

export default {
  title: 'Ирц',
  render() { return session.role === 'teacher' ? teacherView() : session.role === 'student' ? studentView() : '<div class="card empty">Оюутан эсвэл багш дүр сонгоно уу</div>'; },
  mount(root) { return session.role === 'teacher' ? mountTeacher(root) : session.role === 'student' ? mountStudent(root) : null; },
};
