import * as store from '../store.js';
import { SCHED } from '../data.js';
import { session, modal } from '../ui.js';
import { esc, courseColor, courseTint, todayIdx, nowMin } from '../util.js';
import { DAYS, PERIODS, DAY_START, DAY_END, fmt, meetingsOf, roomFloor } from '../logic.js';

const PX = 0.85; // минут тутамд px

function build() {
  const s = store.get();
  const meets = session.role === 'admin' ? [] : meetingsOf(SCHED, s.courses);
  const H = (DAY_END - DAY_START) * PX;
  const ti = todayIdx(), nm = nowMin();
  const hours = [];
  for (let m = 480; m <= DAY_END; m += 60) hours.push(m);
  const cols = DAYS.slice(0, 5).map((d, i) => {
    const evs = meets.filter((o) => o.day === i).map((o, idx) => {
      const c = courseColor(o.code);
      return `<div class="sg-ev" data-i="${SCHED.indexOf(o)}" style="top:${(o.s - DAY_START) * PX}px;height:${(o.e - o.s) * PX - 2}px;background:${courseTint(o.code)};border-color:${c};color:${c}"><b>${esc(o.code)}</b>${fmt(o.s)}–${fmt(o.e)}<br>${esc(o.online ? 'Онлайн' : o.room || '')}</div>`;
    }).join('');
    const now = i === ti && nm >= DAY_START && nm <= DAY_END ? `<div class="sg-now" style="top:${(nm - DAY_START) * PX}px"></div>` : '';
    return `<div class="sg-col"><div class="sg-head ${i === ti ? 'today' : ''}">${d}</div><div style="position:relative;height:${H}px;background:repeating-linear-gradient(to bottom,transparent 0,transparent ${60 * PX - 1}px,#f1eee4 ${60 * PX - 1}px,#f1eee4 ${60 * PX}px)">${evs}${now}</div></div>`;
  }).join('');
  return `
  <div class="card" style="padding:12px 8px">
    <div class="sg">
      <div><div class="sg-head">&nbsp;</div><div class="sg-time" style="height:${H}px">${hours.map((m) => `<span style="top:${(m - DAY_START) * PX}px">${fmt(m)}</span>`).join('')}</div></div>
      ${cols}
    </div>
  </div>
  <p class="small muted" style="margin-top:10px">${meets.length ? `Демо-д ${s.courses.length} курсийн бүлгийг оюутан, багш хоёр хуваалцсан гэж үзсэн. ` : ''}Эх сурвалж: UFE-ийн бакалаврын өдрийн ангийн хуваарь (Excel, 2026-2027 намар).</p>`;
}

export default {
  title: 'Хичээлийн хуваарь',
  render() { return session.role === 'admin' ? '<div class="empty card">Админ дүр хуваарь хардаггүй. Оюутан эсвэл багш дүр сонгоно уу.</div>' : build(); },
  mount(root) {
    const bind = () => root.querySelectorAll('.sg-ev').forEach((el) => el.addEventListener('click', () => {
      const o = SCHED[+el.dataset.i];
      modal(`<h2 style="margin-top:0;color:${courseColor(o.code)}">${esc(o.code)}</h2>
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
