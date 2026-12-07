/*
 * Цэвэр логик (DOM-гүй, тестлэгдэнэ). Хуваарь, сул анги, баг таних, ирц, тайлангийн fallback.
 */

export const DAYS = ['Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба', 'Ням'];

// Цагийн хуваарь (хуваарийн Excel-ийн толгойноос)
export const PERIODS = [
  ['I', 460, 510], ['II', 520, 570], ['III', 580, 630], ['IV', 640, 690],
  ['V', 700, 750], ['VI', 760, 810], ['VII', 860, 910], ['VIII', 920, 970],
  ['IX', 980, 1030], ['X', 1040, 1090], ['XI', 1100, 1150], ['XII', 1160, 1210],
];
export const DAY_START = 460;
export const DAY_END = 1210;

export const pad = (n) => String(n).padStart(2, '0');
export const fmt = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export const pct = (present, total) => (total ? Math.round((present / total) * 100) : 0);

// B22... → 5-р курс (2026-2027 оны хичээлийн жил). B26 → 1-р курс.
export function studentYear(code, now = new Date()) {
  const m = /^[A-Za-z](\d{2})/.exec(String(code || '').trim());
  if (!m) return null;
  const academicYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const y = academicYear - (2000 + Number(m[1])) + 1;
  return y >= 1 && y <= 8 ? y : null;
}

// ---------- Өрөө ----------
// ufe_booking төслөөс: C барилгын захиалагддаг ангиуд
const RANGES = [[202, 208], [501, 508], [601, 608], [701, 708], [1101, 1108], [1301, 1306]];
export const BOOKING_ROOMS = RANGES.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => 'C' + (a + i)));

export const roomFloor = (room) => Math.floor(parseInt(String(room).replace(/^[A-Za-z]+/, ''), 10) / 100) || 0;
export const roomBuilding = (room) => String(room)[0].toUpperCase();

export function knownRooms(sched) {
  const set = new Set(BOOKING_ROOMS);
  for (const o of sched) if (!o.online && o.room) set.add(o.room);
  return [...set].sort(
    (a, b) =>
      roomBuilding(a).localeCompare(roomBuilding(b)) ||
      roomFloor(a) - roomFloor(b) ||
      a.localeCompare(b, 'en', { numeric: true }),
  );
}

/**
 * Өдөр + [from,to) минутын завсарт хичээлгүй өрөөнүүд.
 * freeUntil = дараагийн хичээл эхлэх минут (null → өдрийн эцэс хүртэл).
 */
export function freeRooms(sched, { day, from, to }) {
  const byRoom = new Map();
  for (const o of sched) {
    if (o.online || !o.room || o.day !== day) continue;
    if (!byRoom.has(o.room)) byRoom.set(o.room, []);
    byRoom.get(o.room).push(o);
  }
  const out = [];
  for (const room of knownRooms(sched)) {
    const list = byRoom.get(room) || [];
    if (list.some((o) => o.s < to && o.e > from)) continue;
    const next = list.filter((o) => o.s >= to).map((o) => o.s);
    out.push({
      room,
      building: roomBuilding(room),
      floor: roomFloor(room),
      freeUntil: next.length ? Math.min(...next) : null,
    });
  }
  return out;
}

/** Өдөр + [from,to) завсарт хичээллэж буй өрөөнүүд: [{ room, building, floor, meetings }] (барилга, давхар, өрөөгөөр эрэмбэлсэн). */
export function busyRooms(sched, { day, from, to }) {
  const byRoom = new Map();
  for (const o of sched) {
    if (o.online || !o.room || o.day !== day || !(o.s < to && o.e > from)) continue;
    if (!byRoom.has(o.room)) byRoom.set(o.room, []);
    byRoom.get(o.room).push(o);
  }
  return knownRooms(sched).filter((r) => byRoom.has(r)).map((room) => ({
    room, building: roomBuilding(room), floor: roomFloor(room), meetings: byRoom.get(room).sort((a, b) => a.s - b.s),
  }));
}

// ---------- Курсийн хуваарь ----------
export function pickSection(sched, code) {
  const cnt = new Map();
  for (const o of sched) if (o.code === code) cnt.set(o.sec, (cnt.get(o.sec) || 0) + 1);
  return [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
/**
 * Курс бүрт бүлэг сонгоно: өрөөтэй, цагийн давхцалгүй бүлгийг эрхэмлэнэ.
 * (Demo-д нэг оюутны хуваарь давхцахгүй байх ёстой.)
 */
export function pickSections(sched, codes, prefer = null) {
  const chosen = [];
  const taken = [];
  for (const code of codes) {
    const bySec = new Map();
    for (const o of sched) if (o.code === code) {
      if (!bySec.has(o.sec)) bySec.set(o.sec, []);
      bySec.get(o.sec).push(o);
    }
    const cands = [...bySec.entries()]
      .map(([sec, list]) => ({
        sec,
        list,
        rooms: list.every((o) => o.room) ? 1 : 0,
        pref: prefer ? list.filter(prefer).length : 0,
      }))
      .sort((a, b) => b.pref - a.pref || b.rooms - a.rooms || b.list.length - a.list.length);
    const clash = (list) => list.some((o) => taken.some((t) => t.day === o.day && t.s < o.e && t.e > o.s));
    const pick = cands.find((c) => !clash(c.list)) || cands[0];
    if (pick) { chosen.push({ code, sec: pick.sec }); taken.push(...pick.list); }
  }
  return chosen;
}
export const meetingsOf = (sched, enrollments) =>
  sched.filter((o) => enrollments.some((e) => e.code === o.code && e.sec === o.sec));

// ---------- Excel → баг ----------
const tok = (s) =>
  String(s || '')
    .toLowerCase()
    .split(/[^a-zа-яёөү0-9]+/i)
    .filter((t) => t.length >= 2);

export function heuristicMapping(headers) {
  const rules = {
    code: /код|code|\bid\b/i,
    name: /нэр|name|овог/i,
    team: /баг|team|групп|group/i,
    topic: /сэдэв|topic|төсөл|гарчиг|theme|project/i,
  };
  const used = new Set();
  const out = { name: null, code: null, team: null, topic: null };
  // код → сэдэв → баг → нэр дарааллаар (нэр хамгийн ерөнхий тул сүүлд)
  for (const key of ['code', 'topic', 'team', 'name']) {
    const i = headers.findIndex((h, idx) => !used.has(idx) && rules[key].test(String(h ?? '')));
    if (i >= 0) {
      out[key] = i;
      used.add(i);
    }
  }
  return out;
}

export function matchStudent(nameCell, codeCell, roster) {
  const code = String(codeCell || '').trim().toLowerCase();
  if (code) {
    const hit = roster.filter((r) => r.code.toLowerCase() === code);
    if (hit.length === 1) return { status: 'ok', sid: hit[0].id };
  }
  const rowTokens = tok(nameCell);
  const hits = roster.filter((r) => {
    const t = tok(r.name);
    return t.length && t.every((x) => rowTokens.includes(x));
  });
  if (hits.length === 1) return { status: 'ok', sid: hits[0].id };
  return { status: hits.length > 1 ? 'ambiguous' : 'none', sid: null };
}

export function buildTeams(rows, map, roster) {
  const teams = new Map();
  for (const r of rows) {
    const teamName = String(r[map.team] ?? '').trim();
    const name = String(r[map.name] ?? '').trim();
    if (!teamName || !name) continue;
    if (!teams.has(teamName)) teams.set(teamName, { name: teamName, topic: '', members: [] });
    const t = teams.get(teamName);
    const topic = map.topic != null ? String(r[map.topic] ?? '').trim() : '';
    if (topic && !t.topic) t.topic = topic;
    const m = matchStudent(name, map.code != null ? r[map.code] : '', roster);
    t.members.push({ name, sid: m.sid, status: m.status });
  }
  return [...teams.values()];
}

// ---------- Ирц ----------
export function genToken() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = new Uint8Array(6);
  globalThis.crypto.getRandomValues(b);
  return [...b].map((x) => A[x % A.length]).join('');
}

export function haversine(a, b) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Токен хүчинтэй эсэх: одоогийн болон өмнөх (сүлжээний саатал). */
export const tokenValid = (session, token) =>
  !!session &&
  session.open &&
  !!token &&
  [session.token, session.prevToken].includes(String(token).trim().toUpperCase());

export function geoStatus(ref, pos, radius = 150) {
  if (!ref || !pos) return 'unknown';
  return haversine(ref, pos) <= radius ? 'ok' : 'far';
}

// ---------- Тайлангийн fallback (AI холбогдоогүй үед) ----------
export function fallbackReport({ name, code, present, total, scores, note }) {
  const p = pct(present, total);
  const avg = (scores.activity + scores.team + scores.responsibility) / 3;
  const level = avg >= 4 ? 'сайн' : avg >= 3 ? 'дундаж' : 'сайжруулах шаардлагатай';
  const ranked = Object.entries({
    идэвх: scores.activity,
    'багийн ажил': scores.team,
    хариуцлага: scores.responsibility,
  }).sort((a, b) => b[1] - a[1]);
  const lines = [
    `${name}-ийн ${code} хичээлийн ирц ${p}% (${present}/${total}). Идэвх ${scores.activity}/5, багийн ажил ${scores.team}/5, хариуцлага ${scores.responsibility}/5 байна. Ерөнхий түвшин: ${level}.`,
    `Хамгийн сайн тал нь ${ranked[0][0]}, сайжруулах боломжтой тал нь ${ranked[2][0]}.`,
  ];
  if (note) lines.push(`Багшийн тэмдэглэл: ${note}`);
  lines.push(
    p < 80
      ? 'Зөвлөмж: ирцээ 80%-иас дээш болгох; хоцорсон сэдвээ багшаас асуух.'
      : 'Зөвлөмж: одоогийн түвшнээ хадгалж, багийн ажилд тэргүүлэх үүрэг авах.',
  );
  return lines.join('\n');
}
