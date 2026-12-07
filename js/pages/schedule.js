import * as store from '../store.js';
import { SCHED } from '../data.js';
import { session, modal } from '../ui.js';
import { esc, icon, courseColor, todayIdx, nowMin } from '../util.js';
import { moodleEvents } from '../ext/t4.js';
import { pastelOf, deadlines, sameDay, layoutLanes } from '../ext/t2-dash.js';
import { DAYS, DAY_START, DAY_END, fmt, meetingsOf, roomFloor } from '../logic.js';

const PX = 0.8; // минут тутамд px
const view = { mode: 'week' }; // 'week' | 'day'
const DSH = ['ДАВАА', 'МЯГМАР', 'ЛХАГВА', 'ПҮРЭВ', 'БААСАН'];

function build() {
  const s = store.get();
  const meets = session.role === 'admin' ? [] : meetingsOf(SCHED, s.courses);
  const dl = session.role === 'admin' ? [] : deadlines(s.tasks, s.done[session.uid] || {}, session.role === 'teacher' ? [] : moodleEvents(session.uid));
  const H = (DAY_END - DAY_START) * PX;
  const ti = todayIdx(), nm = nowMin();
  const mon = new Date(); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ti);
  const dates = DSH.map((_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); return d; });
  const days = view.mode === 'day' ? [Math.min(ti, 4)] : [0, 1, 2, 3, 4];
  const hours = [];
  for (let m = 480; m <= DAY_END; m += 120) hours.push(m);
  const nowOn = ti < 5 && nm >= DAY_START && nm <= DAY_END;
  const cols = days.map((i) => {
    const evs = layoutLanes(meets.filter((o) => o.day === i)).map(({ ev: o, lane, lanes }) => `<button class="e ${pastelOf(o.code)}" data-i="${SCHED.indexOf(o)}" style="top:${(o.s - DAY_START) * PX}px;height:${(o.e - o.s) * PX - 4}px;left:calc(${(lane / lanes) * 100}% + 3px);right:auto;width:calc(${100 / lanes}% - 6px)"><span class="cd">${esc(o.code)}</span><b>${fmt(o.s)}–${fmt(o.e)}</b>${esc(o.online ? 'Онлайн' : o.room || 'Өрөө тодорхойгүй')}</button>`).join('');
    const dls = dl.filter((d) => !d.done && sameDay(new Date(d.at), dates[i])).map((d) => {
      const t = new Date(d.at), m = Math.min(Math.max(t.getHours() * 60 + t.getMinutes(), DAY_START), DAY_END - 40);
      return `<div class="e p" style="top:${(m - DAY_START) * PX}px;height:${40 * PX + 18}px"><span class="cd">Deadline</span><b>${esc(d.title)}</b>${esc(d.code)} · ${fmt(t.getHours() * 60 + t.getMinutes())}</div>`;
    }).join('');
    const now = i === ti && nowOn ? `<div class="nowline" style="top:${(nm - DAY_START) * PX}px"></div>` : '';
    return `<div class="col ${i === ti ? 'today' : ''}" style="height:${H}px">${evs}${dls}${now}</div>`;
  }).join('');
  const heads = days.map((i) => `<div class="dh ${i === ti ? 'on' : ''}"><small>${DSH[i]}</small><b>${String(dates[i].getDate()).padStart(2, '0')}</b></div>`).join('');
  const range = `${dates[0].getMonth() + 1}/${dates[0].getDate()} – ${dates[4].getMonth() + 1}/${dates[4].getDate()}`;
  return `
  <div class="row-h" style="flex-wrap:wrap;margin-bottom:12px"><span class="chip dark">${range}</span>
    <div class="row" style="gap:8px"><span class="seg">${[['day', 'Өдөр'], ['week', '7 хоног']].map(([k, l]) => `<button data-mode="${k}" class="${view.mode === k ? 'on' : ''}">${l}</button>`).join('')}</span><a class="btn hide-m" href="#rooms">${icon('rooms', 18)} Сул анги</a></div></div>
  <div class="d-wk" style="grid-template-columns:52px repeat(${days.length},minmax(0,1fr))">
    <div></div>${heads}
    <div class="hrs" style="height:${H}px">${hours.map((m) => `<span style="top:${(m - DAY_START) * PX}px">${fmt(m)}</span>`).join('')}${nowOn && days.includes(ti) ? `<b class="nowtag" style="top:${(nm - DAY_START) * PX}px">${fmt(nm)}</b>` : ''}</div>
    ${cols}
  </div>
  <p class="small muted" style="margin-top:10px">${meets.length ? `Демо-д ${s.courses.length} курсийн бүлгийг оюутан, багш хоёр хуваалцсан гэж үзсэн. ` : ''}Эх сурвалж: UFE-ийн бакалаврын өдрийн ангийн хуваарь (Excel, 2026-2027 намар).${dl.length ? ' Ягаан нь хугацаатай ажил (багш, Moodle).' : ''}</p>`;
}

export default {
  title: 'Хичээлийн хуваарь',
  render() { return session.role === 'admin' ? '<div class="empty card">Админ дүр хуваарь хардаггүй. Оюутан эсвэл багш дүр сонгоно уу.</div>' : build(); },
  mount(root) {
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (b) { view.mode = b.dataset.mode; root.innerHTML = this.render(); bind(); } });
    const bind = () => root.querySelectorAll('.e[data-i]').forEach((el) => el.addEventListener('click', () => {
      const o = SCHED[+el.dataset.i];
      modal(`<h2 class="course-name" style="margin-top:0;--course-color:${courseColor(o.code)}">${esc(o.code)}</h2>
        <div class="stack"><div><b>${DAYS[o.day]}</b> · ${fmt(o.s)}–${fmt(o.e)}</div>
        <div>Бүлэг: <b>${esc(o.sec)}</b></div>
        <div>${o.online ? 'Онлайн' : o.room ? `Өрөө: <b>${esc(o.room)}</b> · ${roomFloor(o.room)}-р давхар` : 'Өрөө тодорхойгүй'}</div>
        <div class="row wrap"><a class="btn sm sec" href="https://online.ufe.edu.mn" target="_blank" rel="noopener">Moodle</a><a class="btn sm sec" href="https://teams.microsoft.com" target="_blank" rel="noopener">Teams</a></div></div>`);
    }));
    bind();
    const t = setInterval(() => { root.innerHTML = this.render(); bind(); }, 60000);
    return () => clearInterval(t);
  },
};
