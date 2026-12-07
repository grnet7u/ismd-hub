// Track 4 — feed/chat/багшийн лавлахын цэвэр функцүүд (DOM, store-гүй → node:test-ээр шалгагдана).

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2MB
// localStorage ихэнх хөтөчид ~5M тэмдэгт. Аюулгүйн нөөц үлдээнэ.
export const STORAGE_SOFT_LIMIT = 4_500_000;

/** Чатад илгээх файлыг шалгах. Буцаах: null (зөв) эсвэл алдааны текст. */
export function validateImage(file) {
  if (!file) return 'Файл сонгогдоогүй байна.';
  if (!/^image\//.test(file.type || '')) return 'Зөвхөн зураг (jpg, png, …) илгээнэ.';
  if (file.size > MAX_IMAGE_BYTES) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    return `Зураг хэт том байна (${mb}MB). 2MB-аас бага зураг сонгоно уу.`;
  }
  return null;
}

/** localStorage-д `addChars` тэмдэгт нэмэхэд багтах эсэх. */
export function fitsStorage(usedChars, addChars, limit = STORAGE_SOFT_LIMIT) {
  return usedChars + addChars <= limit;
}

/**
 * Нийтлэлийг хэрэглэгч харж болох эсэх (store.canSee-ийн нэмэлт хамгаалалт).
 * Багийн нийтлэл: зөвхөн тухайн багийн гишүүн, курсын багш, админ.
 * Курсын нийтлэл: оюутан бол тухайн курсын аль нэг багт байгаа эсвэл курст бүртгэлтэй (demo-д бүх оюутан курст бүртгэлтэй).
 */
export function canSeePost(post, user, teams = []) {
  if (!post || !user) return false;
  if (user.role === 'admin' || post.scope === 'all') return true;
  if (post.scope === 'team') {
    const t = teams.find((x) => x.id === post.target);
    if (!t) return false;
    if (user.role === 'teacher') return true; // demo: t1 бүх багийн багш
    return t.members.some((m) => m.sid === user.id);
  }
  if (post.scope === 'course') return user.role === 'teacher' || user.role === 'student';
  return false;
}

/** Чатын гишүүн эсэх. */
export const isChatMember = (chat, uid) => !!chat && Array.isArray(chat.members) && chat.members.includes(uid);

/**
 * private/teachers.json-ийг шалгаж цэвэрлэх. Схем: docs/teachers.schema.md
 * Буцаах: { teachers: [...], errors: [...] }
 */
export function normalizeTeachers(json) {
  const errors = [];
  const arr = Array.isArray(json) ? json : Array.isArray(json?.teachers) ? json.teachers : null;
  if (!arr) return { teachers: [], errors: ['teachers.json буруу бүтэцтэй (массив хүлээж байсан).'] };
  const teachers = [];
  arr.forEach((t, i) => {
    if (!t || typeof t.name !== 'string' || !t.name.trim()) { errors.push(`#${i + 1}: name алга`); return; }
    const str = (v, n = 120) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    const photo = typeof t.photo === 'string' ? t.photo.trim() : '';
    teachers.push({
      id: str(t.id, 40) || 'pt' + (i + 1),
      role: 'teacher',
      name: str(t.name),
      position: str(t.position),
      degree: str(t.degree),
      interests: Array.isArray(t.interests) ? t.interests.filter((x) => typeof x === 'string').slice(0, 8).map((x) => x.slice(0, 60)) : [],
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str(t.email)) ? str(t.email) : '',
      room: str(t.room, 20) || null,
      phone: str(t.phone, 20),
      photo: /^(?:https?:\/\/|\/?private\/|data:image\/(?:png|jpe?g|webp|gif);base64,)/i.test(photo) ? photo : '',
      bio: str(t.bio, 2000),
      courses: Array.isArray(t.courses) ? t.courses.filter((course) => typeof course === 'string').map((course) => str(course)).filter(Boolean) : [],
    });
  });
  return { teachers, errors };
}

/**
 * Өрөө нь танигдаагүй (online биш, room=null) бөгөөд тухайн өдөр/цагийн завсартай давхцах хичээлүүд.
 * Эдгээр нь аль нэг "сул" гэж харагдсан өрөөнд орж байж магадгүй тул нуухгүй, ил харуулна.
 */
export function unknownRoomMeetings(sched = [], { day, from, to }) {
  return sched
    .filter((o) => !o.online && !o.room && o.day === day && o.s < to && o.e > from)
    .sort((a, b) => a.s - b.s || String(a.code).localeCompare(String(b.code)));
}

/** Хуваарийн импортын тайлан: нийт, өрөө танигдаагүй, online, давхардсан мөр. */
export function scheduleReport(list = []) {
  const seen = new Set();
  let dup = 0;
  for (const o of list) {
    const k = `${o.day}|${o.s}|${o.code}|${o.sec}|${o.room}`;
    if (seen.has(k)) dup++; else seen.add(k);
  }
  return {
    total: list.length,
    unknownRoom: list.filter((o) => !o.online && !o.room).length,
    online: list.filter((o) => o.online).length,
    duplicates: dup,
  };
}

// ---------- Хуанли (Moodle + багшийн даалгавар) ----------
/** Тухайн огнооны долоо хоногийн Даваа (00:00). */
export function mondayOf(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
const dkey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

/**
 * Хуанлид харуулах нэгдсэн жагсаалт: { id, kind: 'moodle'|'task', title, code, at, end, allDay, done, ev }.
 * moodle: Moodle .ics үйл явдлууд (бүтэн объект — дэлгэрэнгүйд хэрэгтэй), tasks: deadlines()-ийн мөрүүд.
 */
export function calendarItems(moodle = [], tasks = []) {
  const m = moodle.filter((e) => e && e.start && !Number.isNaN(Date.parse(e.start))).map((e) => ({
    id: 'm:' + e.uid, kind: 'moodle', title: e.title || '(гарчиггүй)', code: e.course || 'Moodle',
    at: Date.parse(e.start), end: e.end ? Date.parse(e.end) : null, allDay: !!e.allDay, done: false, ev: e,
  }));
  const t = tasks.filter((x) => x.source !== 'Moodle' && Number.isFinite(x.at)).map((x) => ({
    id: 't:' + x.id, kind: 'task', title: x.title, code: x.code, at: x.at, end: null, allDay: false, done: !!x.done, ev: x,
  }));
  return [...m, ...t].sort((a, b) => a.at - b.at);
}

/** Тухайн өдрийн зүйлс (эхлэх цагаар). */
export function itemsOn(items, date) {
  const k = dkey(date);
  return items.filter((i) => dkey(new Date(i.at)) === k);
}
