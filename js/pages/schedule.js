import * as store from '../store.js';
import { SCHED } from '../data.js';
import { session, modal } from '../ui.js';
import { esc, icon, courseColor, nowMin } from '../util.js';
import { moodleEvents, loadMoodle } from '../ext/t4.js';
import { pastelOf, deadlines, sameDay, layoutLanes, monthGrid } from '../ext/t2-dash.js';
import { calendarItems, itemsOn, mondayOf } from '../t4-logic.js';
import { DAYS, DAY_START, DAY_END, fmt, meetingsOf, roomFloor } from '../logic.js';

const PX = 0.8; // минут тутамд px
const DSH = ['ДАВАА', 'МЯГМАР', 'ЛХАГВА', 'ПҮРЭВ', 'БААСАН', 'БЯМБА', 'НЯМ'];
const MONTHS = ['1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар', '7-р сар', '8-р сар', '9-р сар', '10-р сар', '11-р сар', '12-р сар'];
const view = { mode: 'week', anchor: null }; // mode: 'day' | 'week' | 'month'; anchor: харж буй огноо
try { const m = sessionStorage.getItem('ismd.cal'); if (m) { view.mode = m; sessionStorage.removeItem('ismd.cal'); } } catch {}

const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const anchor = () => view.anchor || today();
const hm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const dateLabel = (d) => `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} (${DSH[(d.getDay() + 6) % 7].toLowerCase()})`;

function data() {
  const s = store.get();
  const meets = session.role === 'admin' ? [] : meetingsOf(SCHED, s.courses);
  const tasks = session.role === 'admin' ? [] : deadlines(s.tasks, s.done[session.uid] || {}, []);
  const moodle = session.role === 'student' ? moodleEvents(session.uid, true) : [];
  return { s, meets, items: calendarItems(moodle, tasks), nMoodle: moodle.length };
}

/** Хуанлийн зүйлийн жижиг хайрцаг (7 хоног/өдөр). */
function itemBox(it) {
  const t = new Date(it.at);
  let m = t.getHours() * 60 + t.getMinutes();
  let dur = it.end ? Math.max(30, Math.min((it.end - it.at) / 60000, DAY_END - DAY_START)) : 40;
  if (it.allDay) { m = DAY_START; dur = 34; }
  m = Math.min(Math.max(m, DAY_START), DAY_END - 40);
  const tag = it.kind === 'moodle' ? 'Moodle' : 'Deadline';
  const when = it.allDay ? 'Бүтэн өдөр' : `${hm(t)}${it.end ? '–' + hm(new Date(it.end)) : ''}`;
  return `<button class="e p ${it.done ? 'done' : ''}" data-item="${esc(it.id)}" style="top:${(m - DAY_START) * PX}px;height:${dur * PX + 18}px" title="${esc(it.title)}"><span class="cd">${tag}</span><b>${esc(it.title)}</b>${esc(it.code)} · ${when}</button>`;
}

function weekOrDay({ meets, items }) {
  const H = (DAY_END - DAY_START) * PX;
  const nm = nowMin();
  const a = anchor();
  let dates;
  if (view.mode === 'day') dates = [a];
  else {
    const mon = mondayOf(a);
    dates = Array.from({ length: 7 }, (_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); return d; });
    // Амралтын өдөр зүйлгүй бол харуулахгүй
    dates = dates.filter((d, i) => i < 5 || itemsOn(items, d).length);
  }
  const hours = [];
  for (let m = 480; m <= DAY_END; m += 120) hours.push(m);
  const isToday = (d) => sameDay(d, new Date());
  const nowOn = dates.some(isToday) && nm >= DAY_START && nm <= DAY_END;
  const cols = dates.map((d) => {
    const w = (d.getDay() + 6) % 7;
    const evs = w > 4 ? '' : layoutLanes(meets.filter((o) => o.day === w)).map(({ ev: o, lane, lanes }) => `<button class="e ${pastelOf(o.code)}" data-i="${SCHED.indexOf(o)}" style="top:${(o.s - DAY_START) * PX}px;height:${(o.e - o.s) * PX - 4}px;left:calc(${(lane / lanes) * 100}% + 3px);right:auto;width:calc(${100 / lanes}% - 6px)"><span class="cd">${esc(o.code)}</span><b>${fmt(o.s)}–${fmt(o.e)}</b>${esc(o.online ? 'Онлайн' : o.room || 'Өрөө тодорхойгүй')}</button>`).join('');
    const dls = itemsOn(items, d).map(itemBox).join('');
    const now = isToday(d) && nowOn ? `<div class="nowline" style="top:${(nm - DAY_START) * PX}px"></div>` : '';
    return `<div class="col ${isToday(d) ? 'today' : ''}" style="height:${H}px">${evs}${dls}${now}</div>`;
  }).join('');
  const heads = dates.map((d) => `<div class="dh ${isToday(d) ? 'on' : ''}"><small>${DSH[(d.getDay() + 6) % 7]}</small><b>${String(d.getDate()).padStart(2, '0')}</b></div>`).join('');
  return `<div class="d-wk" style="grid-template-columns:52px repeat(${dates.length},minmax(0,1fr))">
    <div></div>${heads}
    <div class="hrs" style="height:${H}px">${hours.map((m) => `<span style="top:${(m - DAY_START) * PX}px">${fmt(m)}</span>`).join('')}${nowOn ? `<b class="nowtag" style="top:${(nm - DAY_START) * PX}px">${fmt(nm)}</b>` : ''}</div>
    ${cols}
  </div>`;
}

function month({ items }) {
  const a = anchor();
  const cells = monthGrid(a.getFullYear(), a.getMonth());
  return `<div class="cal-m" role="grid" aria-label="${a.getFullYear()} ${MONTHS[a.getMonth()]}">
    ${DSH.map((d) => `<div class="cal-h">${d.slice(0, 2)}</div>`).join('')}
    ${cells.map(({ date, cur }) => {
      const its = itemsOn(items, date);
      return `<div class="cal-d ${cur ? '' : 'out'} ${sameDay(date, new Date()) ? 'on' : ''}" role="gridcell">
        <button class="cal-n" data-day="${date.getTime()}" aria-label="${dateLabel(date)}">${date.getDate()}</button>
        ${its.slice(0, 3).map((it) => `<button class="cal-i ${it.kind}" data-item="${esc(it.id)}" title="${esc(it.title)}">${it.allDay ? '' : `<span>${hm(new Date(it.at))}</span> `}${esc(it.title)}</button>`).join('')}
        ${its.length > 3 ? `<button class="cal-more" data-day="${date.getTime()}">+${its.length - 3} бусад</button>` : ''}
      </div>`;
    }).join('')}
  </div>`;
}

function rangeLabel() {
  const a = anchor();
  if (view.mode === 'month') return `${a.getFullYear()} · ${MONTHS[a.getMonth()]}`;
  if (view.mode === 'day') return dateLabel(a);
  const mon = mondayOf(a), sun = new Date(mon); sun.setDate(mon.getDate() + 6);
  return `${mon.getMonth() + 1}/${mon.getDate()} – ${sun.getMonth() + 1}/${sun.getDate()}`;
}

function build() {
  const d = data();
  const body = view.mode === 'month' ? month(d) : weekOrDay(d);
  return `
  <div class="row-h" style="flex-wrap:wrap;gap:8px;margin-bottom:12px">
    <div class="row" style="gap:6px;align-items:center">
      <button class="btn sm sec" data-nav="-1" aria-label="Өмнөх">‹</button>
      <span class="chip dark">${rangeLabel()}</span>
      <button class="btn sm sec" data-nav="1" aria-label="Дараах">›</button>
      <button class="btn sm sec" data-nav="0">Өнөөдөр</button>
    </div>
    <div class="row" style="gap:8px"><span class="seg">${[['day', 'Өдөр'], ['week', '7 хоног'], ['month', 'Сар']].map(([k, l]) => `<button data-mode="${k}" class="${view.mode === k ? 'on' : ''}">${l}</button>`).join('')}</span><a class="btn hide-m" href="#rooms">${icon('rooms', 18)} Сул анги</a></div></div>
  ${body}
  <p class="small muted" style="margin-top:10px">${d.meets.length ? `Демо-д ${d.s.courses.length} курсийн бүлгийг оюутан, багш хоёр хуваалцсан гэж үзсэн. ` : ''}Эх сурвалж: UFE-ийн бакалаврын өдрийн ангийн хуваарь (Excel, 2026-2027 намар).${d.items.length ? ' Ягаан нь хугацаатай ажил (багш, Moodle); дээр нь дарвал дэлгэрэнгүй.' : ''}${session.role === 'student' && !d.nMoodle ? ' <a href="#moodle">Moodle .ics оруулах →</a>' : ''}</p>`;
}

/** Moodle / багшийн даалгаврын бүрэн мэдээлэл. */
function showItem(it) {
  const t = new Date(it.at);
  const when = it.allDay ? `${dateLabel(t)} · бүтэн өдөр` : `${dateLabel(t)} · ${hm(t)}${it.end ? ' – ' + (sameDay(t, new Date(it.end)) ? hm(new Date(it.end)) : dateLabel(new Date(it.end)) + ' ' + hm(new Date(it.end))) : ''}`;
  const left = it.at - Date.now();
  const status = it.done ? 'Хийгдсэн' : left < 0 ? 'Хугацаа өнгөрсөн' : left < 86400000 ? '24 цагийн дотор' : `${Math.ceil(left / 86400000)} хоногийн дараа`;
  if (it.kind === 'moodle') {
    const e = it.ev;
    modal(`<p class="small muted" style="margin:0">Moodle</p><h2 style="margin-top:4px">${esc(e.title)}</h2>
      <div class="stack">
        ${e.course ? `<div>Хичээл: <b>${esc(e.course)}</b></div>` : ''}
        <div>Хугацаа: <b>${esc(when)}</b> <span class="chip">${esc(status)}</span></div>
        ${e.location ? `<div>Байршил: <b>${esc(e.location)}</b></div>` : ''}
        ${e.description ? `<div class="note" style="white-space:pre-line;max-height:40vh;overflow:auto">${esc(e.description)}</div>` : '<div class="small muted">Тайлбаргүй</div>'}
        <div class="row wrap">${e.url ? `<a class="btn sm" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">Moodle-д нээх</a>` : ''}<a class="btn sm sec" href="#moodle">Moodle хуудас</a></div>
        ${e.modified ? `<div class="small muted">Moodle-д сүүлд өөрчлөгдсөн: ${esc(new Date(e.modified).toLocaleString('mn-MN', { hour12: false }))}</div>` : ''}
      </div>`, { wide: true });
  } else {
    const x = it.ev;
    modal(`<p class="small muted" style="margin:0">${esc(x.source || 'Багш')}</p><h2 style="margin-top:4px">${esc(x.title)}</h2>
      <div class="stack"><div>Хичээл: <b>${esc(x.code || '')}</b></div><div>Хугацаа: <b>${esc(when)}</b> <span class="chip">${esc(status)}</span></div></div>`);
  }
}

export default {
  title: 'Хичээлийн хуваарь',
  render() { return session.role === 'admin' ? '<div class="empty card">Админ дүр хуваарь хардаггүй. Оюутан эсвэл багш дүр сонгоно уу.</div>' : build(); },
  mount(root) {
    const redraw = () => { root.innerHTML = this.render(); };
    root.addEventListener('click', (e) => {
      const md = e.target.closest('[data-mode]');
      if (md) { view.mode = md.dataset.mode; redraw(); return; }
      const nv = e.target.closest('[data-nav]');
      if (nv) {
        const k = +nv.dataset.nav;
        if (k === 0) view.anchor = null;
        else {
          const a = new Date(anchor());
          if (view.mode === 'month') { a.setDate(1); a.setMonth(a.getMonth() + k); } else a.setDate(a.getDate() + (view.mode === 'day' ? k : 7 * k));
          view.anchor = a;
        }
        redraw(); return;
      }
      const dy = e.target.closest('[data-day]');
      if (dy) { view.anchor = new Date(+dy.dataset.day); view.mode = 'day'; redraw(); return; }
      const it = e.target.closest('[data-item]');
      if (it) { const found = data().items.find((x) => x.id === it.dataset.item); if (found) showItem(found); return; }
      const cl = e.target.closest('.e[data-i]');
      if (cl) {
        const o = SCHED[+cl.dataset.i];
        modal(`<h2 class="course-name" style="margin-top:0;--course-color:${courseColor(o.code)}">${esc(o.code)}</h2>
          <div class="stack"><div><b>${DAYS[o.day]}</b> · ${fmt(o.s)}–${fmt(o.e)}</div>
          <div>Бүлэг: <b>${esc(o.sec)}</b></div>
          <div>${o.online ? 'Онлайн' : o.room ? `Өрөө: <b>${esc(o.room)}</b> · ${roomFloor(o.room)}-р давхар` : 'Өрөө тодорхойгүй'}</div>
          <div class="row wrap"><a class="btn sm sec" href="https://online.ufe.edu.mn" target="_blank" rel="noopener">Moodle</a><a class="btn sm sec" href="https://teams.microsoft.com" target="_blank" rel="noopener">Teams</a></div></div>`);
      }
    });
    if (session.role === 'student') loadMoodle(session.uid).then((ok) => ok && redraw());
    const t = setInterval(redraw, 60000);
    return () => clearInterval(t);
  },
};
