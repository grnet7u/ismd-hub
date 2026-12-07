/* Нүүр (redesign v2 dashboard): мэндчилгээ, пастел статистик блок, өнөөдрийн хичээл, сар + өдрийн timeline.
 * Бүх тоо store-ийн бодит (demo) өгөгдлөөс. postCard/bindPosts-ийг Мэдээ, Профайл хуудас ашиглана. */
import { session } from '../ui.js';
import { esc } from '../util.js';
import * as store from '../store.js';
import { deletePost, toggleLikePost, toggleSavePost, commentPost, profileOf, avatarHtml, timeAgo, ensureCss, t2 } from '../ext/t2.js';
import { SCHED } from '../data.js';
import { icon, todayIdx, nowMin } from '../util.js';
import { DAYS, PERIODS, fmt, meetingsOf, freeRooms, roomFloor } from '../logic.js';
import { moodleEvents } from '../ext/t4.js';
import { pastelOf, monthGrid, deadlines, dailyCounts, sparkPath, sameDay } from '../ext/t2-dash.js';

export function postCard(p) {
  const au = profileOf(p.uid), me = session.uid;
  const liked = p.likes.includes(me), saved = (p.saved || []).includes(me);
  return `<article class="t2-post" data-post="${esc(p.id)}">
    <div class="who">${avatarHtml(au, 40)}<div><b>${esc(au.name)}</b><div class="small muted">@${esc(au.username)} · ${timeAgo(p.at)}</div></div>
      ${p.uid === me ? `<button class="t2-act" data-pdel="${esc(p.id)}" style="margin-left:auto" aria-label="Устгах">🗑</button>` : ''}</div>
    ${p.text ? `<p class="txt">${esc(p.text)}</p>` : ''}
    ${p.images?.length ? `<div class="imgs">${p.images.map((s) => `<img src="${s}" alt="">`).join('')}</div>` : ''}
    <div class="t2-acts">
      <button class="t2-act ${liked ? 'on' : ''}" data-plike="${esc(p.id)}">${liked ? '❤️' : '🤍'} ${p.likes.length}</button>
      <button class="t2-act" data-pcom="${esc(p.id)}">💬 ${p.comments.length}</button>
      <button class="t2-act ${saved ? 'on' : ''}" data-psave="${esc(p.id)}" style="margin-left:auto">${saved ? '🔖 Хадгалсан' : '📑 Хадгалах'}</button>
    </div>
    ${p.comments.map((c) => `<div class="t2-com"><b>${esc(profileOf(c.uid).name)}</b> ${esc(c.text)}</div>`).join('')}
    <div class="row" style="gap:6px;margin-top:8px;display:none" data-cbox="${esc(p.id)}"><input placeholder="Сэтгэгдэл бичих…" maxlength="500" style="flex:1"><button class="btn sm" data-csend="${esc(p.id)}">Илгээх</button></div>
  </article>`;
}

export function bindPosts(root) {
  const me = session.uid;
  root.querySelectorAll('[data-plike]').forEach((b) => (b.onclick = () => toggleLikePost(me, b.dataset.plike)));
  root.querySelectorAll('[data-psave]').forEach((b) => (b.onclick = () => toggleSavePost(me, b.dataset.psave)));
  root.querySelectorAll('[data-pdel]').forEach((b) => (b.onclick = () => { if (confirm('Постыг устгах уу?')) deletePost(me, b.dataset.pdel); }));
  root.querySelectorAll('[data-pcom]').forEach((b) => (b.onclick = () => { const box = root.querySelector(`[data-cbox="${b.dataset.pcom}"]`); box.style.display = 'flex'; box.querySelector('input').focus(); }));
  root.querySelectorAll('[data-csend]').forEach((b) => {
    const send = () => { const i = b.previousElementSibling; const t = i.value.trim(); if (t) commentPost(me, b.dataset.csend, t); };
    b.onclick = send;
    b.previousElementSibling.onkeydown = (e) => { if (e.key === 'Enter') send(); };
  });
}


const MONTHS = ['1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар', '7-р сар', '8-р сар', '9-р сар', '10-р сар', '11-р сар', '12-р сар'];
const DSHORT = ['ДА', 'МЯ', 'ЛХ', 'ПҮ', 'БА', 'БЯ', 'НЯ'];
const ui = { month: 0, sel: null, pick: null }; // month = одоогоос хэдэн сар; sel = timeline-ийн өдөр; pick = дэлгэрэнгүй харах хичээл
const where = (o) => (o.online ? 'Онлайн' : o.room || 'Өрөө тодорхойгүй');
const avs = (ids) => `<div class="d-avs">${ids.slice(0, 3).map((id) => avatarHtml(profileOf(id), 26)).join('')}${ids.length > 3 ? `<span class="t2-av d-more" style="width:26px;height:26px;font-size:9.5px">+${ids.length - 3}</span>` : ''}</div>`;

function data() {
  const s = store.get(), u = session.uid, teacher = session.role === 'teacher';
  const meets = meetingsOf(SCHED, s.courses);
  const di = todayIdx(), nm = nowMin();
  const today = meets.filter((o) => o.day === di).sort((a, b) => a.s - b.s);
  const dl = deadlines(s.tasks, s.done[u] || {}, teacher ? [] : moodleEvents(u));
  const myTeams = teacher ? s.teams : s.teams.filter((t) => t.members.some((m) => m.sid === u));
  return { s, u, teacher, meets, di, nm, today, dl, myTeams };
}

function nextMeeting(meets, di, nm) {
  for (let k = 0; k < 7; k++) {
    const d = (di + k) % 7;
    const l = meets.filter((o) => o.day === d && (k > 0 || o.e > nm)).sort((a, b) => a.s - b.s);
    if (l.length) return { o: l[0], k };
  }
  return null;
}

function lead(x) {
  const nx = nextMeeting(x.meets, x.di, x.nm);
  const tmr = new Date(); tmr.setDate(tmr.getDate() + 1);
  const dueT = x.dl.filter((d) => !d.done && sameDay(new Date(d.at), tmr)).length;
  const parts = [x.today.length ? `Өнөөдөр <b>${x.today.length} хичээл</b>тэй` : 'Өнөөдөр хичээлгүй'];
  if (nx) parts.push(nx.k === 0 ? (nx.o.s <= x.nm ? `одоо <b>${esc(nx.o.code)}</b> <b>${esc(where(nx.o))}</b>-д явж байна` : `дараагийнх нь <b>${fmt(nx.o.s)}-д ${esc(where(nx.o))}</b>`) : `дараагийн хичээл <b>${DAYS[(x.di + nx.k) % 7]} ${fmt(nx.o.s)}</b>`);
  return `${parts.join(', ')}.${dueT ? ` Маргааш <b>${dueT} даалгаврын</b> хугацаа дуусна.` : ''}`;
}

function blocks(x) {
  const { s, u } = x;
  // Ирц
  let att;
  if (x.teacher) {
    const open = s.session?.open ? s.session : null;
    att = `<div class="d-blk y"><h3>Ирц:</h3><div class="d-stats"><div><b>${open ? Object.keys(open.present).length : '—'}</b><small>${open ? esc(open.code) + ' · ирсэн' : 'Нээлттэй сешн алга'}</small></div><div><b>${s.courses.length}</b><small>Курс</small></div></div>
      <a class="btn sm d-blk-a" href="#qrphone">${icon('attendance', 15)} QR ирц</a>${SHAPES.y}</div>`;
  } else {
    const rows = s.courses.map((c) => ({ c, ...store.attStats(c.code, u) }));
    const P = rows.reduce((n, r) => n + r.present, 0), T = rows.reduce((n, r) => n + r.total, 0);
    att = `<div class="d-blk y"><h3>Ирц:</h3><div class="d-stats"><div><b>${T ? Math.round((P / T) * 100) + '%' : '—'}</b><small>Улирал</small></div><div><b>${P}/${T}</b><small>Ирсэн / нийт</small></div></div>
      <div class="d-bars" aria-label="Курс бүрийн ирц">${rows.map((r) => `<i title="${esc(r.c.code)} ${r.pct}%" class="${r.total ? '' : 'd'}" style="height:${Math.max(r.pct, 12)}%"></i>`).join('')}</div>${SHAPES.y}</div>`;
  }
  // Даалгавар / тайлан
  let task;
  if (x.teacher) {
    const rep = Object.values(s.reports);
    task = `<div class="d-blk p"><h3>Тайлан:</h3><div class="d-stats"><div><b>${rep.filter((r) => r.status === 'draft').length}</b><small>Батлах</small></div><div><b>${rep.filter((r) => r.status === 'approved').length}</b><small>Баталсан</small></div></div>
      <a class="btn sm d-blk-a" href="#reports">${icon('reports', 15)} AI тайлан</a>${SHAPES.p}</div>`;
  } else {
    const now = Date.now(), tmr = new Date(); tmr.setDate(tmr.getDate() + 1);
    const todo = x.dl.filter((d) => !d.done && d.at >= now).length, done = x.dl.filter((d) => d.done).length, t1 = x.dl.filter((d) => !d.done && sameDay(new Date(d.at), tmr)).length;
    task = `<div class="d-blk p"><h3>Даалгаврын явц:</h3><div class="d-stats"><div><b>${todo}</b><small>Хийх</small></div><div><b>${done}</b><small>Дууссан</small></div><div><b>${t1}</b><small>Маргааш</small></div></div>
      <svg class="d-spark" viewBox="0 0 300 70" preserveAspectRatio="none" aria-label="Ойрын 14 хоногийн deadline"><path d="${sparkPath(dailyCounts(x.dl))}" fill="none" stroke="#141414" stroke-width="2"/></svg>${SHAPES.p}</div>`;
  }
  // Баг
  const open = s.teamTasks.filter((t) => !t.done && x.myTeams.some((m) => m.id === t.teamId)).length;
  const mem = [...new Set(x.myTeams.flatMap((t) => t.members.map((m) => m.sid).filter(Boolean)))];
  const team = `<div class="d-blk o"><h3>Баг:</h3><div class="d-stats"><div><b>${x.myTeams.length}</b><small>${x.teacher ? 'Идэвхтэй баг' : 'Миний баг'}</small></div><div><b>${open}</b><small>Нээлттэй таск</small></div></div>
    ${mem.length ? `<a href="#teams" class="d-rel">${avs(mem)}</a>` : '<a class="link d-rel" href="#teams">Баг үүсгэх / харах</a>'}${SHAPES.o}</div>`;
  // Сул анги одоо
  const pi = PERIODS.findIndex((p) => x.nm < p[2]);
  let room;
  if (x.di > 4 || pi < 0) room = `<div class="d-blk b"><h3>Сул анги:</h3><div class="d-stats"><div><b>—</b><small>Хичээлийн цаг биш</small></div></div><a class="link d-rel" href="#rooms">Өөр цагаар хайх</a>${SHAPES.b}</div>`;
  else {
    const [lab, from, to] = PERIODS[pi];
    const free = freeRooms(SCHED, { day: x.di, from, to });
    const best = [...free].sort((a, b) => (b.freeUntil ?? 9999) - (a.freeUntil ?? 9999))[0];
    room = `<div class="d-blk b"><h3>Сул анги ${from <= x.nm ? 'одоо' : 'дараагийн цаг'}:</h3><div class="d-stats"><div><b>${free.length}</b><small>Өрөө</small></div><div><b>${lab} цаг</b><small>${fmt(from)}–${fmt(to)}</small></div>${best ? `<div><b>${esc(best.room)}</b><small>${best.freeUntil ? fmt(best.freeUntil) + ' хүртэл' : 'Өдөржин сул'}</small></div>` : ''}</div>
      <a class="link d-rel" href="#rooms">Бүгдийг харах</a>${SHAPES.b}</div>`;
  }
  return `<div class="d-blocks">${att}${task}${team}${room}</div>`;
}

const SHAPES = {
  y: '<svg class="d-shape" viewBox="0 0 100 100" style="width:150px;right:-30px;top:-20px" aria-hidden="true"><path d="M50 0 61 39 100 50 61 61 50 100 39 61 0 50 39 39z" fill="#e9b93b"/></svg>',
  p: '<svg class="d-shape" viewBox="0 0 100 100" style="width:130px;right:-20px;top:-30px" aria-hidden="true"><path d="M50 90C20 65 5 50 5 30A22 22 0 0 1 50 18a22 22 0 0 1 45 12c0 20-15 35-45 60z" fill="#ec93bd"/></svg>',
  o: '<svg class="d-shape" viewBox="0 0 100 100" style="width:120px;right:10px;bottom:-40px" aria-hidden="true"><path d="M10 10h80L50 90z" fill="#8f9656"/></svg>',
  b: '<svg class="d-shape" viewBox="0 0 100 100" style="width:140px;right:-20px;bottom:-50px" aria-hidden="true"><path d="M50 0l12 30 33-8-20 28 25 22-33 3-2 33-17-28-28 18 8-33-28-15 32-10z" fill="#89a7e6"/></svg>',
};

function todayList(x) {
  const nx = nextMeeting(x.meets, x.di, x.nm);
  const list = x.today;
  const cur = (ui.pick != null && x.meets[ui.pick]) || nx?.o || list[0];
  const item = (o) => {
    const i = x.meets.indexOf(o), on = o === cur, past = o.e <= x.nm;
    return `<button class="d-li ${on ? 'on' : ''}" data-pick="${i}" style="${past && !on ? 'opacity:.55' : ''}"><span class="d-ic ${on ? 'card' : pastelOf(o.code)}">${icon('home', 18)}</span><div><b>${esc(o.code)} · бүлэг ${esc(o.sec)}</b><small>${esc(where(o))}</small></div><span class="tm ${on ? 'dk' : ''}">${fmt(o.s)}</span></button>`;
  };
  let detail = '<div class="d-detail s"><b>Энэ 7 хоногт хуваарьт хичээл алга</b></div>';
  if (cur) {
    const c = x.s.courses.find((k) => k.code === cur.code);
    const live = cur.day === x.di && cur.s <= x.nm && cur.e > x.nm;
    const due = x.dl.find((d) => d.code === cur.code && !d.done && d.at >= Date.now());
    const a = store.attStats(cur.code, x.u);
    detail = `<div class="d-detail ${pastelOf(cur.code)}">
      <div class="row-h"><b style="text-decoration:underline">${esc(cur.code)}${c?.title ? ' · ' + esc(c.title) : ''}</b>${live ? '<span class="chip">Одоо болж байна</span>' : cur.day !== x.di ? `<span class="chip">${DAYS[cur.day]}</span>` : ''}</div>
      <div class="row wrap" style="gap:6px;margin-top:10px"><span class="chip line">Бүлэг ${esc(cur.sec)}</span>${cur.room ? `<span class="chip line">${roomFloor(cur.room)}-р давхар</span>` : ''}${cur.online ? '<span class="chip line">Онлайн</span>' : ''}</div>
      <div class="kv"><span>Цаг</span><b>${fmt(cur.s)} – ${fmt(cur.e)}</b><span>Өрөө</span><b>${esc(where(cur))}</b>
        <span>Даалгавар</span><b>${due ? esc(due.title) + ' — ' + new Date(due.at).toLocaleDateString('mn-MN') : 'Хугацаатай ажил алга'}</b>
        ${x.teacher ? '' : `<span>Ирц</span><b>${a.total ? `${a.present}/${a.total} (${a.pct}%)` : 'Бүртгэлгүй'}</b>`}</div>
      <a class="btn" style="margin-top:14px;width:100%" href="#${x.teacher ? 'qrphone' : 'attendance'}">${icon('attendance', 18)} ${x.teacher ? 'QR ирц нээх' : 'Ирц бүртгүүлэх'}</a></div>`;
  }
  return `<div class="row-h" style="margin:22px 0 0"><h2 class="h2">Өнөөдрийн хичээл</h2><span class="chip dark">${DAYS[x.di]}</span></div>
    <div class="d-list"><div style="display:grid;gap:8px;align-content:start">${list.map(item).join('') || '<div class="empty card">Өнөөдөр хичээл алга. Сайхан амраарай.</div>'}</div>${detail}</div>`;
}

function rightCol(x) {
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + ui.month);
  const y = base.getFullYear(), m = base.getMonth(), today = new Date();
  const sel = ui.sel ? new Date(ui.sel) : today;
  const cells = monthGrid(y, m).map(({ date, cur }) => {
    const ev = x.dl.some((d) => !d.done && sameDay(new Date(d.at), date));
    const cls = [cur ? '' : 'x', sameDay(date, today) ? 'td' : '', sameDay(date, sel) && !sameDay(date, today) ? 'sel' : '', ev ? 'ev' : ''].join(' ');
    return `<button class="${cls}" data-day="${+date}" aria-label="${date.toLocaleDateString('mn-MN')}${ev ? ', хугацаатай ажилтай' : ''}">${date.getDate()}</button>`;
  }).join('');
  const wd = (sel.getDay() + 6) % 7;
  const isToday = sameDay(sel, today);
  const meets = x.meets.filter((o) => o.day === wd).sort((a, b) => a.s - b.s);
  const dls = x.dl.filter((d) => sameDay(new Date(d.at), sel));
  const rows = [...meets.map((o) => ({ t: o.s, html: `<div class="d-r"><small>${fmt(o.s)}</small><div class="d-ev ${isToday && o.e <= x.nm ? 's' : pastelOf(o.code)}"><span class="d-ic">${icon('home', 16)}</span><div><b>${esc(o.code)}</b><small>${esc(where(o))}${isToday && o.e <= x.nm ? ' · дууссан' : isToday && o.s <= x.nm ? ' · одоо' : ''}</small></div></div></div>` })),
    ...dls.map((d) => { const dt = new Date(d.at), t = dt.getHours() * 60 + dt.getMinutes(); return { t, html: `<div class="d-r"><small>${fmt(t)}</small><div class="d-ev p"><span class="d-ic">${icon('clock', 16)}</span><div><b class="${d.done ? 'done-t' : ''}">${esc(d.title)}</b><small>${esc(d.code)} · ${esc(d.source)}</small></div></div></div>` }; })]
    .sort((a, b) => a.t - b.t);
  if (isToday) {
    const at = rows.findIndex((r) => r.t > x.nm);
    rows.splice(at < 0 ? rows.length : at, 0, { html: `<div class="d-now"><small>${fmt(x.nm)}</small><i></i></div>` });
  }
  return `<div class="d-right">
    <div class="d-cal"><div class="hd"><button data-mon="-1" aria-label="Өмнөх сар">${'‹'}</button><span class="mo">${MONTHS[m]} ${y}</span><button data-mon="1" aria-label="Дараагийн сар">${'›'}</button></div>
      <div class="g">${DSHORT.map((d) => `<span class="w">${d}</span>`).join('')}${cells}</div></div>
    ${x.teacher ? '' : `<a class="btn" style="width:100%" href="#moodle">${icon('moodle', 18)} Moodle .ics оруулах</a>`}
    <div class="row-h"><b style="font-size:16px">${sel.getMonth() + 1}/${sel.getDate()} · ${DAYS[wd]}</b>${isToday ? '' : '<button class="chip dark" data-today>Өнөөдөр</button>'}</div>
    <div class="d-tl">${rows.map((r) => r.html).join('') || '<div class="small muted">Энэ өдөр хичээл, хугацаатай ажил алга.</div>'}</div>
    <a class="btn" style="width:100%" href="#schedule">Хуваарь бүтнээр</a>
  </div>`;
}

function view() {
  const x = data();
  const me = profileOf(x.u);
  const h = new Date().getHours();
  const hi = h < 12 ? 'Өглөөний мэнд' : h < 18 ? 'Өдрийн мэнд' : 'Оройн мэнд';
  return `<div class="d-dash"><div>
      <h1 class="hello">${hi}, ${esc(me.name.split(' ').slice(-1)[0])}</h1>
      <p class="lead">${lead(x)}</p>
      <div class="row-h" style="margin:18px 0 10px"><span></span><a class="link" href="#${x.teacher ? 'teams' : 'attendance'}">Бүгдийг харах</a></div>
      ${blocks(x)}
      ${todayList(x)}
    </div>${rightCol(x)}</div>`;
}

export default {
  title: 'Нүүр',
  noTitle: true,
  render() { ensureCss(); t2(); return view(); },
  mount(root) {
    const draw = () => { root.innerHTML = view(); };
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pick],[data-mon],[data-day],[data-today]');
      if (!b) return;
      if (b.dataset.pick != null) ui.pick = +b.dataset.pick;
      else if (b.dataset.mon) ui.month += +b.dataset.mon;
      else if (b.dataset.day) ui.sel = +b.dataset.day;
      else { ui.sel = null; ui.month = 0; }
      draw();
    });
    const un = store.subscribe(() => { if (!document.querySelector('.modal-wrap')) draw(); });
    const t = setInterval(draw, 60000);
    return () => { un(); clearInterval(t); };
  },
};
