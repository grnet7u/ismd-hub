/* Redesign v2 dashboard-ийн цэвэр туслах функцүүд (DOM, store, network ашиглахгүй → тестлэгдэнэ). */

export const PASTELS = ['y', 'p', 'o', 'b', 'l', 't'];

/** Хичээлийн кодоор тогтмол пастел өнгө (дизайны y/p/o/b/l/t класс). */
export function pastelOf(code) {
  let h = 0;
  for (const c of String(code)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PASTELS[h % PASTELS.length];
}

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export const sameDay = (a, b) => dayKey(a) === dayKey(b);

/** Даваагаар эхэлсэн сарын тор: 7-ийн үржвэр өдөр, { date, cur } (cur = тухайн сарынх). */
export function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells = Math.ceil((lead + days) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => {
    const date = new Date(year, month, 1 - lead + i);
    return { date, cur: date.getMonth() === month };
  });
}

/**
 * Багш/Moodle-ийн хугацаатай ажлууд нэг жагсаалтад: { id, code, title, at, source, done }.
 * tasks: store-ийн s.tasks (grade-ийг алгасна), done: s.done[uid], moodle: moodleEvents(uid).
 */
export function deadlines(tasks = [], done = {}, moodle = []) {
  const a = tasks.filter((t) => t.type !== 'grade' && t.due).map((t) => ({ id: t.id, code: t.code, title: t.title, at: Date.parse(t.due), source: t.source || 'Багш', done: !!done[t.id] }));
  const b = moodle.filter((e) => e.start).map((e) => ({ id: e.uid, code: e.course || 'Moodle', title: e.title, at: Date.parse(e.start), source: 'Moodle', done: false }));
  return [...a, ...b].filter((x) => Number.isFinite(x.at)).sort((x, y) => x.at - y.at);
}

/** Өнөөдрөөс эхлэн `days` хоногийн өдөр бүрийн дуусаагүй deadline-ийн тоо (sparkline). */
export function dailyCounts(list, from = new Date(), days = 14) {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(start); d.setDate(start.getDate() + i);
    return list.filter((x) => !x.done && sameDay(new Date(x.at), d)).length;
  });
}

/** Тоонуудаас 300×70 SVG path (sparkline). Хоосон эсвэл бүгд 0 бол хэвтээ шугам. */
export function sparkPath(nums, w = 300, h = 70) {
  if (!nums.length) return `M0 ${h / 2} L${w} ${h / 2}`;
  const max = Math.max(...nums, 1);
  const step = nums.length > 1 ? w / (nums.length - 1) : 0;
  return nums.map((n, i) => `${i ? 'L' : 'M'}${Math.round(i * step)} ${Math.round(h - 6 - (n / max) * (h - 12))}`).join(' ');
}

/** Давхцсан хугацаатай үйл явдлуудыг зэрэгцээ "lane"-д хуваана: [{ ev, lane, lanes }] ({s, e} минут). */
export function layoutLanes(evs) {
  const sorted = [...evs].sort((a, b) => a.s - b.s || a.e - b.e);
  const out = [];
  let group = [], ends = [], groupEnd = -1;
  const flush = () => { group.forEach((g) => { g.lanes = ends.length; }); out.push(...group); group = []; ends = []; };
  for (const ev of sorted) {
    if (ev.s >= groupEnd) { flush(); groupEnd = -1; }
    let lane = ends.findIndex((end) => end <= ev.s);
    if (lane < 0) { lane = ends.length; ends.push(ev.e); } else ends[lane] = ev.e;
    group.push({ ev, lane, lanes: 1 });
    groupEnd = Math.max(groupEnd, ev.e);
  }
  flush();
  return out;
}
