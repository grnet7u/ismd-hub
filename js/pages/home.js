import * as store from '../store.js';
import { SCHED } from '../data.js';
import { session } from '../ui.js';
import { esc, icon, courseColor, courseTint, dueLabel, todayIdx, nowMin, ago } from '../util.js';
import { DAYS, fmt, meetingsOf, roomFloor, studentYear } from '../logic.js';

const where = (o) => (o.online ? 'Онлайн' : o.room ? `${o.room} · ${roomFloor(o.room)}-р давхар` : 'Өрөө тодорхойгүй');
const SRC = { Moodle: 'chip', Teams: 'chip', Багш: 'chip gray' };

function nextClass(meets) {
  const di = todayIdx(), nm = nowMin();
  const today = meets.filter((o) => o.day === di).sort((a, b) => a.s - b.s);
  const n = today.find((o) => o.e > nm);
  if (n) {
    const live = n.s <= nm;
    const diff = n.s - nm;
    const when = live ? 'Одоо болж байна' : diff < 60 ? `${diff} минутын дараа` : `${Math.floor(diff / 60)} цаг ${diff % 60} мин-ийн дараа`;
    return { o: n, label: 'Өнөөдөр', when };
  }
  for (let k = 1; k <= 7; k++) {
    const d = (di + k) % 7;
    const l = meets.filter((o) => o.day === d).sort((a, b) => a.s - b.s);
    if (l.length) return { o: l[0], label: k === 1 ? 'Маргааш' : DAYS[d], when: fmt(l[0].s) + ' цагт' };
  }
  return null;
}

function studentView() {
  const s = store.get();
  const u = session.uid;
  const me = s.users[u];
  const meets = meetingsOf(SCHED, s.courses);
  const nx = nextClass(meets);
  const di = todayIdx(), nm = nowMin();
  const today = meets.filter((o) => o.day === di).sort((a, b) => a.s - b.s);
  const tasks = s.tasks.filter((t) => t.type !== 'grade').sort((a, b) => new Date(a.due) - new Date(b.due));
  const grades = s.tasks.filter((t) => t.type === 'grade');
  const reports = Object.entries(s.reports).filter(([k, r]) => k.startsWith(u + '|') && r.status === 'approved');
  const yr = studentYear(me.code);

  return `
  <div class="grid g2">
    <div class="stack">
      <section class="hero">
        <div class="lab">${DAYS[di]} · ${new Date().toLocaleDateString('mn-MN')}</div>
        <h2>Сайн байна уу, ${esc(me.name.split(' ').slice(-1)[0])}</h2>
        <div class="small" style="opacity:.85">${yr ? yr + '-р курс · ' : ''}${esc(me.code)}</div>
        ${nx ? `<div class="next">
          <div><div class="lab">${nx.label} · дараагийн хичээл</div><div class="big">${esc(nx.o.code)} <span style="font-weight:600;opacity:.85">· бүлэг ${esc(nx.o.sec)}</span></div></div>
          <div class="sp"></div>
          <div style="text-align:right"><div class="big">${fmt(nx.o.s)}–${fmt(nx.o.e)}</div><div class="small">${esc(where(nx.o))}</div></div>
          <span class="chip" style="background:#ffb020;color:#0f1f4b">${esc(nx.when)}</span>
        </div>` : '<div class="next">Хуваарьт хичээл олдсонгүй</div>'}
      </section>

      <section class="card"><h2>${icon('schedule', 18)} Өнөөдрийн хичээл<span class="sub">${today.length} хичээл</span></h2>
        ${today.length ? today.map((o) => {
          const st = o.e <= nm ? 'өнгөрсөн' : o.s <= nm ? 'одоо' : '';
          return `<div class="li" style="${st === 'өнгөрсөн' ? 'opacity:.5' : ''}">
            <span class="dot" style="background:${courseColor(o.code)}"></span>
            <div class="sp"><b>${esc(o.code)}</b> <span class="muted small">бүлэг ${esc(o.sec)}</span><div class="small muted">${icon('pin', 13)} ${esc(where(o))}</div></div>
            <div style="text-align:right"><b>${fmt(o.s)}</b><div class="small muted">${fmt(o.e)} хүртэл</div></div>
            ${st === 'одоо' ? '<span class="chip ok">Одоо</span>' : ''}
          </div>`;
        }).join('') : '<div class="empty">Өнөөдөр хичээл алга. Сайхан амраарай.</div>'}
      </section>

      ${grades.length ? `<section class="card"><h2>${icon('check', 18)} Дүн<span class="sub">infosys</span></h2>
        ${grades.map((g) => `<div class="li"><span class="chip ok">Шинэ</span><div class="sp"><b>${esc(g.code)}</b> · ${esc(g.title)}<div class="small muted">Дүнг манай систем хадгалдаггүй. infosys дээрээс харна уу.</div></div></div>`).join('')}
      </section>` : ''}

      ${reports.length ? `<section class="card"><h2>${icon('reports', 18)} Миний хөгжлийн тайлан<span class="sub">багш баталсан</span></h2>
        ${reports.map(([k, r]) => `<div class="li" style="align-items:flex-start"><span class="dot" style="background:${courseColor(k.split('|')[1])};margin-top:8px"></span><div class="sp"><b>${esc(k.split('|')[1])}</b><div style="white-space:pre-wrap">${esc(r.text)}</div></div></div>`).join('')}
      </section>` : ''}
    </div>

    <div class="stack">
      <section class="card"><h2>${icon('clock', 18)} Ойрын хугацаа<span class="sub">Moodle · Teams · багш</span></h2>
        ${tasks.map((t) => {
          const done = !!s.done[u]?.[t.id];
          const late = new Date(t.due) < new Date() && !done;
          return `<div class="li">
            <button class="chk ${done ? 'on' : ''}" data-task="${t.id}" aria-label="Дууссан тэмдэглэх" aria-pressed="${done}">${done ? icon('check', 14) : ''}</button>
            <div class="sp"><div class="${done ? 'done-t' : ''}"><b class="course-name" style="--course-color:${courseColor(t.code)}">${esc(t.code)}</b> ${esc(t.title)}</div>
            <div class="small ${late ? '' : 'muted'}" style="${late ? 'color:var(--bad)' : ''}">${t.type === 'exam' ? 'Шалгалт · ' : ''}${dueLabel(t.due)}</div></div>
            <span class="${SRC[t.source] || 'chip'}">${esc(t.source)}</span>
          </div>`;
        }).join('')}
        <div class="small muted" style="margin-top:8px">Дууссан тэмдэглэгээ нь зөвхөн танд харагдана.</div>
      </section>

      <section class="card"><h2>${icon('attendance', 18)} Миний ирц</h2>
        ${s.courses.map((c) => {
          const a = store.attStats(c.code, u);
          const cls = a.pct < 70 ? 'bad' : a.pct < 80 ? 'warn' : '';
          return `<div style="margin:10px 0"><div class="row"><b class="course-name" style="--course-color:${courseColor(c.code)}">${esc(c.code)}</b><span class="sp"></span><b>${a.pct}%</b><span class="small muted">${a.present}/${a.total}</span></div><div class="bar ${cls}"><i style="width:${a.pct}%"></i></div></div>`;
        }).join('')}
      </section>

      <section class="card"><h2>${icon('link', 18)} Холбоосууд</h2>
        <div class="row wrap">
          <a class="btn sec sm" href="https://online.ufe.edu.mn" target="_blank" rel="noopener">Moodle</a>
          <a class="btn sec sm" href="https://teams.microsoft.com" target="_blank" rel="noopener">Teams</a>
          <a class="btn sec sm" href="#attendance">Ирц бүртгүүлэх</a>
          <a class="btn sec sm" href="#rooms">Сул анги</a>
        </div>
      </section>
    </div>
  </div>`;
}

function teacherView() {
  const s = store.get();
  const u = session.uid;
  const di = todayIdx(), nm = nowMin();
  const meets = meetingsOf(SCHED, s.courses);
  const today = meets.filter((o) => o.day === di).sort((a, b) => a.s - b.s);
  const pending = Object.values(s.reports).filter((r) => r.status === 'draft').length;
  const open = s.session?.open ? s.session : null;
  const posts = s.posts.filter((p) => store.canSee(p, u)).slice(0, 3);
  return `
  <div class="grid g2">
    <div class="stack">
      <section class="hero">
        <div class="lab">${DAYS[di]} · ${new Date().toLocaleDateString('mn-MN')}</div>
        <h2>Сайн байна уу, ${esc(s.users[u].name)}</h2>
        <div class="small" style="opacity:.85">${s.courses.length} курс · ${today.length} хичээл өнөөдөр</div>
        ${open ? `<div class="next"><div><div class="lab">Ирцийн сешн нээлттэй</div><div class="big">${esc(open.code)} · ${Object.keys(open.present).length} оюутан</div></div><div class="sp"></div><a class="btn acc" href="#attendance">QR харах</a></div>` : ''}
      </section>
      <section class="card"><h2>${icon('schedule', 18)} Өнөөдрийн хичээл</h2>
        ${today.length ? today.map((o) => `<div class="li" style="${o.e <= nm ? 'opacity:.5' : ''}">
          <span class="dot" style="background:${courseColor(o.code)}"></span>
          <div class="sp"><b>${esc(o.code)}</b> <span class="muted small">бүлэг ${esc(o.sec)}</span><div class="small muted">${icon('pin', 13)} ${esc(where(o))}</div></div>
          <div style="text-align:right"><b>${fmt(o.s)}–${fmt(o.e)}</b></div>
          <button class="btn sm" data-start="${esc(o.code)}">${icon('attendance', 14)} Ирц</button>
        </div>`).join('') : '<div class="empty">Өнөөдөр хичээл алга</div>'}
      </section>
      <section class="card"><h2>${icon('feed', 18)} Сүүлийн мэдээ</h2>
        ${posts.map((p) => `<div class="li"><div class="avatar">${esc(s.users[p.uid].name[0])}</div><div class="sp"><b>${esc(s.users[p.uid].name)}</b> <span class="muted small">${ago(p.at)}</span><div>${esc(p.text)}</div></div></div>`).join('')}
      </section>
    </div>
    <div class="stack">
      <div class="grid g2" style="grid-template-columns:1fr 1fr">
        <div class="card"><div class="muted small">Баталгаа хүлээж буй тайлан</div><div class="stat">${pending}</div><a href="#reports">Тайлан руу</a></div>
        <div class="card"><div class="muted small">Идэвхтэй баг</div><div class="stat">${s.teams.length}</div><a href="#teams">Багууд</a></div>
      </div>
      <section class="card"><h2>Түргэн үйлдэл</h2>
        <div class="row wrap">
          <a class="btn sm" href="#attendance">${icon('attendance', 15)} QR ирц</a>
          <a class="btn sm sec" href="#teams">${icon('upload', 15)} Excel → баг</a>
          <a class="btn sm sec" href="#reports">${icon('reports', 15)} AI тайлан</a>
          <a class="btn sm sec" href="#feed">${icon('feed', 15)} Зарлал</a>
        </div>
      </section>
    </div>
  </div>`;
}

export default {
  title: 'Нүүр',
  render() { return session.role === 'teacher' ? teacherView() : studentView(); },
  mount(root) {
    const redraw = () => { root.innerHTML = this.render(); bind(); };
    const bind = () => {
      root.querySelectorAll('[data-task]').forEach((b) => b.addEventListener('click', () => store.toggleDone(session.uid, b.dataset.task)));
      root.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', () => {
        try { sessionStorage.setItem('ismd.pick', b.dataset.start); } catch {}
        location.hash = 'attendance';
      }));
    };
    bind();
    const un = store.subscribe(redraw);
    const t = setInterval(redraw, 60000);
    return () => { un(); clearInterval(t); };
  },
};
