// Track 4 — Moodle iCal (.ics) parser. Цэвэр функцүүд: DOM, store, сүлжээ ашиглахгүй.
// Moodle-д нэвтрэхгүй, нууц үг цуглуулахгүй. Хэрэглэгч Moodle-ээс экспортолсон .ics файлаа өөрөө оруулна.
// АНХААР: бодит UFE Moodle-ийн экспорт дээр хараахан шалгагдаагүй (RFC 5545 стандартаар бичсэн).

const MAX_BYTES = 2 * 1024 * 1024; // 2MB-аас том файлыг татгалзана

/** RFC 5545 "line folding"-ийг задлах: мөр зай/таб-аар эхэлбэл өмнөх мөрийн үргэлжлэл. */
export function unfoldLines(text) {
  return String(text)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n[ \t]/g, '')
    .split('\n');
}

/** iCal TEXT утгын escape-ийг тайлах: \n \, \; \\ */
export function unescapeText(v) {
  return String(v).replace(/\\([nN,;\\])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));
}

/** "DTSTART;TZID=Asia/Ulaanbaatar:20261210T150000" → { name, params, value } */
export function parseLine(line) {
  const colon = indexOfUnquoted(line, ':');
  if (colon < 0) return null;
  const head = line.slice(0, colon);
  const value = line.slice(colon + 1);
  const [name, ...rawParams] = head.split(';');
  const params = {};
  for (const p of rawParams) {
    const eq = p.indexOf('=');
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, '');
  }
  return { name: name.toUpperCase().trim(), params, value };
}

function indexOfUnquoted(s, ch) {
  let q = false;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '"') q = !q;
    else if (s[i] === ch && !q) return i;
  }
  return -1;
}

/**
 * iCal огноог ISO string болгох.
 * 20261210T150000Z → UTC; 20261210T150000 (TZID-тэй эсвэл floating) → Улаанбаатар (+08:00) гэж үзнэ;
 * 20261210 (VALUE=DATE) → тухайн өдрийн 23:59 Улаанбаатар (deadline тул өдрийн төгсгөл).
 * Буруу формат → null.
 */
export function parseIcalDate(value) {
  const v = String(value || '').trim();
  let m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (m) {
    const [, y, mo, d, h, mi, s, z] = m;
    const iso = `${y}-${mo}-${d}T${h}:${mi}:${s}${z ? 'Z' : '+08:00'}`;
    const t = Date.parse(iso);
    return Number.isNaN(t) ? null : new Date(t).toISOString();
  }
  m = v.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) {
    const t = Date.parse(`${m[1]}-${m[2]}-${m[3]}T23:59:00+08:00`);
    return Number.isNaN(t) ? null : new Date(t).toISOString();
  }
  return null;
}

/**
 * .ics текстийг задлах.
 * Буцаах: { events: [{uid,title,description,start,end,url,course,source}], errors: [string] }
 * Хоосон/буруу файл дээр throw хийхгүй — errors-д бичнэ.
 */
export function parseIcs(text) {
  const errors = [];
  if (typeof text !== 'string' || !text.trim()) {
    return { events: [], errors: ['Файл хоосон байна.'] };
  }
  if (text.length > MAX_BYTES) {
    return { events: [], errors: ['Файл хэт том байна (2MB-аас их).'] };
  }
  if (!/BEGIN:VCALENDAR/i.test(text)) {
    return { events: [], errors: ['Энэ .ics (iCalendar) файл биш байна.'] };
  }

  const events = [];
  let cur = null;
  let n = 0;
  for (const line of unfoldLines(text)) {
    if (!line.trim()) continue;
    const up = line.toUpperCase();
    if (up === 'BEGIN:VEVENT') { cur = {}; n++; continue; }
    if (up === 'END:VEVENT') {
      if (cur) {
        const ev = finishEvent(cur);
        if (ev.error) errors.push(`Үйл явдал #${n}: ${ev.error}`);
        else events.push(ev.event);
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    const p = parseLine(line);
    if (!p) continue;
    // Давхардсан шинж чанарын эхнийхийг авна (CATEGORIES-ээс бусад)
    if (!(p.name in cur)) cur[p.name] = p;
  }
  if (n === 0) errors.push('Файлд нэг ч үйл явдал (VEVENT) алга.');
  return { events, errors };
}

function finishEvent(raw) {
  const get = (k) => (raw[k] ? unescapeText(raw[k].value).trim() : '');
  const uid = get('UID');
  if (!uid) return { error: 'UID алга, алгаслаа.' };
  // Moodle-ийн даалгаврын deadline ихэвчлэн DTSTART (эсвэл DUE) дээр ирдэг
  const startRaw = raw.DUE?.value ?? raw.DTSTART?.value ?? raw.DTEND?.value;
  const start = parseIcalDate(startRaw);
  if (!start) return { error: `"${get('SUMMARY') || uid}" огноо буруу, алгаслаа.` };
  const end = raw.DTEND ? parseIcalDate(raw.DTEND.value) : null;
  const allDay = /^\d{8}$/.test(String(startRaw).trim());
  return {
    event: {
      uid,
      title: get('SUMMARY') || '(гарчиггүй)',
      description: get('DESCRIPTION').slice(0, 4000),
      start,
      end: end && Date.parse(end) > Date.parse(start) ? end : null,
      allDay,
      location: get('LOCATION').slice(0, 200),
      url: safeUrl(get('URL')),
      course: get('CATEGORIES').split(',')[0].trim(),
      modified: parseIcalDate(raw['LAST-MODIFIED']?.value) || null,
      source: 'moodle-ics',
    },
  };
}

/** Зөвхөн http(s) холбоос зөвшөөрнө (javascript: гэх мэтийг хаана). */
export function safeUrl(u) {
  return /^https?:\/\//i.test(u) ? u : '';
}

/** UID-аар нэгтгэх: шинэ нь хуучнаа дарна. Буцаах: { byUid, added, updated } */
export function mergeByUid(existing = {}, events = []) {
  const byUid = { ...existing };
  let added = 0, updated = 0;
  for (const ev of events) {
    if (byUid[ev.uid]) updated++; else added++;
    byUid[ev.uid] = ev;
  }
  return { byUid, added, updated };
}

/** Deadline-аар эрэмбэлсэн жагсаалт. includePast=false бол өнгөрсөнийг хасна. */
export function sortByDeadline(byUid = {}, now = Date.now(), includePast = true) {
  return Object.values(byUid)
    .filter((e) => includePast || Date.parse(e.start) >= now)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}

/** Ойрын `days` хоногт дуусах (өнгөрөөгүй) үйл явдлууд — мэдэгдэлд. */
export function upcoming(byUid = {}, now = Date.now(), days = 3) {
  const limit = now + days * 86400000;
  return sortByDeadline(byUid, now, false).filter((e) => Date.parse(e.start) <= limit);
}
