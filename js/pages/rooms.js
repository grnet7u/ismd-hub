import { SCHED } from '../data.js';
import { esc, icon, todayIdx, nowMin } from '../util.js';
import { DAYS, PERIODS, fmt, freeRooms, busyRooms, knownRooms } from '../logic.js';
import { CURRICULUM } from '../curriculum.js';
import { pastelOf } from '../ext/t2-dash.js';
import { unknownRoomMeetings } from '../t4-logic.js';

const f = { day: Math.min(todayIdx(), 4), from: 0, to: 0, b: 'all' };
function nowPeriod() {
  const nm = nowMin();
  const i = PERIODS.findIndex((p) => nm < p[2]);
  return i < 0 ? 0 : i;
}
let init = false;

const TITLE = new Map(CURRICULUM.map((c) => [c.code, c.title]));
let tab = 'free'; // 'free' | 'busy'

// Барилга → давхар (тоогоор) дарааллаар бүлэглэнэ
function byFloor(list) {
  const groups = new Map();
  list.forEach((r) => { const k = `${r.building}|${r.floor}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
  return [...groups.entries()].sort(([a], [b]) => { const [ba, fa] = a.split('|'), [bb, fb] = b.split('|'); return ba.localeCompare(bb) || fa - fb; });
}

function results() {
  const from = PERIODS[f.from][1], to = PERIODS[Math.max(f.from, f.to)][2];
  let free = freeRooms(SCHED, { day: f.day, from, to });
  let busy = busyRooms(SCHED, { day: f.day, from, to });
  if (f.b !== 'all') { free = free.filter((r) => r.building === f.b); busy = busy.filter((r) => r.building === f.b); }
  const total = knownRooms(SCHED).length;
  const unk = unknownRoomMeetings(SCHED, { day: f.day, from, to });
  const unkHtml = unk.length ? `<details class="note" style="margin-top:12px"><summary><b>Өрөө тодорхойгүй: ${unk.length} хичээл</b> энэ цагт явагдана. Хуваарьт өрөө нь танигдаагүй тул дээрх "сул" ангийн аль нэгэнд орж байж магадгүй.</summary><div class="rooms" style="margin-top:8px">${unk.map((o) => `<div class="room"><b>${esc(o.code)}</b><span>${fmt(o.s)}–${fmt(o.e)} · Өрөө тодорхойгүй</span></div>`).join('')}</div></details>` : '';
  const head = `<div class="row wrap" style="margin:6px 0 2px;gap:8px"><span class="seg">${[['free', `Сул · ${free.length}`], ['busy', `Хичээллэж буй · ${busy.length}`]].map(([k, l]) => `<button data-rtab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</span><span class="small muted">${total} өрөөнөөс · ${DAYS[f.day]} ${fmt(from)}–${fmt(to)}</span></div>`;
  if (tab === 'busy') {
    return head + (byFloor(busy).map(([k, list]) => {
      const [b, fl] = k.split('|');
      return `<div class="floor"><h3>${b} барилга · ${fl}-р давхар</h3><div class="rooms">${list.map((r) => r.meetings.map((o) => `<div class="room busy ${pastelOf(o.code)}"><b>${esc(r.room)}</b><span><b class="code">${esc(o.code)}</b>${TITLE.get(o.code) ? ' · ' + esc(TITLE.get(o.code)) : ''}</span><span>Бүлэг ${esc(o.sec)} · ${fmt(o.s)}–${fmt(o.e)}</span></div>`).join('')).join('')}</div></div>`;
    }).join('') || '<div class="empty">Энэ цагт хичээллэж буй анги алга</div>') + unkHtml
      + '<div class="small muted" style="margin-top:10px">Багшийн нэр хуваарийн нийтийн өгөгдөлд ороогүй (хувийн мэдээлэл тул repo-оос хассан).</div>';
  }
  return head + (byFloor(free).map(([k, list]) => {
    const [b, fl] = k.split('|');
    return `<div class="floor"><h3>${b} барилга · ${fl}-р давхар</h3><div class="rooms">${list.map((r) => `<div class="room"><b>${esc(r.room)}</b><span>${r.freeUntil ? fmt(r.freeUntil) + ' хүртэл' : 'өдрийн эцэс хүртэл'}</span></div>`).join('')}</div></div>`;
  }).join('') || '<div class="empty">Энэ цагт сул анги олдсонгүй</div>') + unkHtml;
}

export default {
  title: 'Сул анги хайх',
  render() {
    if (!init) { f.from = f.to = nowPeriod(); init = true; }
    const opts = PERIODS.map((p, i) => `<option value="${i}">${p[0]} · ${fmt(p[1])}</option>`);
    return `
    <div class="card">
      <div class="row wrap">
        <div><label class="f">Өдөр</label><select id="rd" class="sel-sm">${DAYS.slice(0, 5).map((d, i) => `<option value="${i}" ${i === f.day ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
        <div><label class="f">Эхлэх цаг</label><select id="rf" class="sel-sm">${opts.map((o, i) => o.replace('value', i === f.from ? 'selected value' : 'value')).join('')}</select></div>
        <div><label class="f">Дуусах цаг</label><select id="rt" class="sel-sm">${PERIODS.map((p, i) => `<option value="${i}" ${i === f.to ? 'selected' : ''}>${p[0]} · ${fmt(p[2])}</option>`).join('')}</select></div>
        <div><label class="f">Барилга</label><select id="rb" class="sel-sm"><option value="all">Бүгд</option><option value="C" ${f.b === 'C' ? 'selected' : ''}>C</option><option value="B" ${f.b === 'B' ? 'selected' : ''}>B</option></select></div>
        <div style="align-self:flex-end"><button class="btn acc" id="rnow">${icon('clock', 16)} Одоо чөлөөтэй</button></div>
      </div>
      <div id="rres">${results()}</div>
    </div>
    <div class="note" style="margin-top:14px"><b>Анхаарах:</b> "Сул" гэдэг нь зөвхөн бакалаврын өдрийн ангийн хуваарьт хичээлгүй гэсэн утгатай. Магистр, оройн анги, шалгалт, арга хэмжээ орсонгүй. C барилгын ангиудыг ufe_booking төслөөс нэмсэн. Энэ нь өрөөний захиалга биш.</div>`;
  },
  mount(root) {
    const upd = () => { root.querySelector('#rres').innerHTML = results(); };
    root.querySelector('#rres').addEventListener('click', (e) => { const b = e.target.closest('[data-rtab]'); if (b) { tab = b.dataset.rtab; upd(); } });
    root.querySelector('#rd').addEventListener('change', (e) => { f.day = +e.target.value; upd(); });
    root.querySelector('#rf').addEventListener('change', (e) => { f.from = +e.target.value; if (f.to < f.from) { f.to = f.from; root.querySelector('#rt').value = f.to; } upd(); });
    root.querySelector('#rt').addEventListener('change', (e) => { f.to = +e.target.value; if (f.to < f.from) { f.from = f.to; root.querySelector('#rf').value = f.from; } upd(); });
    root.querySelector('#rb').addEventListener('change', (e) => { f.b = e.target.value; upd(); });
    root.querySelector('#rnow').addEventListener('click', () => {
      f.day = Math.min(todayIdx(), 4); f.from = f.to = nowPeriod();
      root.querySelector('#rd').value = f.day; root.querySelector('#rf').value = f.from; root.querySelector('#rt').value = f.to; upd();
    });
  },
};
