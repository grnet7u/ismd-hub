/*
 * Хуваарийн өгөгдөл. Анхдагч нь data/sched.json (UFE-ийн бодит хуваарийн Excel-ээс, багшийн нэргүй).
 * Админ шинэ Excel оруулбал localStorage-д хадгалагдана.
 * Дараа нь: Supabase-ийн class_meetings хүснэгтээс уншдаг болгоно.
 */
export let SCHED = [];

export async function loadSchedule() {
  try {
    const raw = localStorage.getItem('ismd.sched');
    if (raw) {
      const j = JSON.parse(raw);
      if (Array.isArray(j) && j.length) return (SCHED = j);
    }
  } catch {}
  const r = await fetch('data/sched.json');
  SCHED = await r.json();
  return SCHED;
}

export function saveImportedSchedule(list) {
  SCHED = list;
  try { localStorage.setItem('ismd.sched', JSON.stringify(list)); } catch {}
}
export function resetSchedule() {
  try { localStorage.removeItem('ismd.sched'); } catch {}
}

/** Хуваарийн Excel (SheetJS-ийн 2D массив) → meetings. data/sched.json-той ижил бүтэц. */
export function parseScheduleRows(rows) {
  const hdr = rows.findIndex((r) => (r || []).some((v) => String(v ?? '').trim() === 'Багш'));
  const dayRow = rows.findIndex((r) => (r || []).some((v) => String(v ?? '').trim() === 'Даваа'));
  if (hdr < 0 || dayRow < 0) throw new Error('Хуваарийн бүтэц танигдсангүй ("Багш", "Даваа" толгой олдсонгүй)');
  const c0 = rows[dayRow].findIndex((v) => String(v ?? '').trim() === 'Даваа');
  const out = [];
  for (const r of rows.slice(hdr + 1)) {
    for (let c = c0; c < c0 + 7 * 12; c++) {
      const v = r?.[c];
      if (!v) continue;
      const parts = String(v).split('\n').map((x) => x.trim()).filter(Boolean);
      const m = /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/.exec(String(v));
      if (!m || parts.length < 3) continue;
      const loc = parts[parts.length - 1].replace(/[СВАЕНКМОРТХ]/g, (ch) => 'CBAEHKMOPTX'['СВАЕНКМОРТХ'.indexOf(ch)]);
      const mm = /^([A-Za-z])\s*-\s*([A-Za-z]?\s*\d{3,4}[A-Za-z]?)\s*$/.exec(loc);
      out.push({
        day: Math.floor((c - c0) / 12),
        s: +m[1] * 60 + +m[2],
        e: +m[3] * 60 + +m[4],
        code: parts[0],
        sec: parts[1],
        online: /online/i.test(loc),
        b: mm ? mm[1].toUpperCase() : null,
        room: mm ? mm[2].replace(/\s/g, '').toUpperCase() : null,
      });
    }
  }
  if (!out.length) throw new Error('Хичээл олдсонгүй');
  return out;
}
