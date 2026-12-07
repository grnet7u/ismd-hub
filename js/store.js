/*
 * ӨГӨГДЛИЙН ДАВХАРГА (demo). localStorage + BroadcastChannel (2 tab дотор бодит цагт синк).
 *
 * Дараа нь Supabase руу шилжүүлэхдээ ЗӨВХӨН энэ файлыг солино: get(), update(), subscribe() болон
 * доорх action функцүүдийн нэр, оролт/гаралт хэвээр үлдэнэ. Хуудсууд өөр газар өгөгдөлд шууд хүрэхгүй.
 */
import { uid } from './util.js';
import { pickSections, pct } from './logic.js';
import { CURRICULUM } from './curriculum.js';

const KEY = 'ismd.v1';
let state = null;
const subs = new Set();
let bc = null;
try { bc = 'BroadcastChannel' in globalThis ? new BroadcastChannel('ismd') : null; } catch {}

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STUDENT_NAMES = ['Б. Тэмүүлэн', 'Г. Номин', 'Д. Билгүүн', 'Э. Саруул', 'А. Анужин', 'Н. Дөлгөөн', 'М. Мөнхжин', 'У. Уянга', 'Ц. Эрдэнэ', 'Х. Хулан', 'О. Болормаа', 'Ж. Ганзориг'];

export function seed(sched) {
  const rnd = mulberry32(7);
  // Хамгийн олон хичээлтэй 2xx-4xx түвшний курсүүдээс, өнөөдөр (одооноос хойш) хичээлтэй нь тэргүүлнэ
  const nowD = new Date();
  const dayNow = (nowD.getDay() + 6) % 7;
  const minNow = nowD.getHours() * 60 + nowD.getMinutes();
  const prefer = (o) => o.day === dayNow && o.e > minNow;
  const cnt = new Map();
  const today = new Map();
  // ISMD program courses (professional base 2.x + professional 3.x) that exist in the real schedule;
  // if none do (e.g. admin imported another schedule), fall back to any 2xx-4xx course.
  const prog = new Set(CURRICULUM.filter((c) => /^[23]\./.test(c.group)).map((c) => c.code));
  const usable = sched.some((o) => prog.has(o.code)) ? (code) => prog.has(code) : (code) => /^[A-Z]{3}[2-4]\d\d$/.test(code);
  for (const o of sched) {
    if (!usable(o.code)) continue;
    cnt.set(o.code, (cnt.get(o.code) || 0) + 1);
    if (prefer(o) && o.room) today.set(o.code, (today.get(o.code) || 0) + 1);
  }
  const codes = [...cnt.entries()]
    .sort((a, b) => (today.has(b[0]) - today.has(a[0])) || b[1] - a[1])
    .slice(0, 4)
    .map((x) => x[0]);
  const titles = new Map(CURRICULUM.map((c) => [c.code, c.title]));
  const courses = pickSections(sched, codes, prefer).map((c) => ({ ...c, title: titles.get(c.code) || '', teacher: 't1' }));

  const users = {};
  STUDENT_NAMES.forEach((name, i) => {
    users['s' + (i + 1)] = { id: 's' + (i + 1), role: 'student', name, code: 'B23SM' + String(101 + i).padStart(4, '0') };
  });
  const T = [
    ['t1', 'Д. Сарнай', 'Ахлах багш', 'Доктор (PhD)', ['Мэдээллийн систем', 'Өгөгдлийн шинжилгээ']],
    ['t2', 'Б. Эрдэнэбат', 'Дэд профессор', 'Доктор (PhD)', ['Бизнесийн процесс', 'ERP']],
    ['t3', 'Л. Оюунцэцэг', 'Багш', 'Магистр', ['Вэб хөгжүүлэлт', 'UX']],
    ['t4', 'Ч. Батбаяр', 'Багш', 'Магистр', ['Мэдээллийн аюулгүй байдал']],
  ];
  T.forEach(([id, name, position, degree, interests], i) => {
    users[id] = { id, role: 'teacher', name, position, degree, interests, email: `teacher${i + 1}@example.com`, room: null, phone: '' };
  });
  users.a1 = { id: 'a1', role: 'admin', name: 'Админ (demo)' };

  // Ирцийн түүх (10 сешн)
  const att = {};
  courses.forEach((c, ci) => {
    att[c.code] = {};
    for (let i = 1; i <= 12; i++) {
      const sid = 's' + i;
      let present = 6 + Math.floor(rnd() * 5);
      if (sid === 's1') present = [9, 6, 10, 8][ci] ?? 9;
      att[c.code][sid] = { present, total: 10 };
    }
  });

  const day = (n, h = 23, m = 59) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const c = (i) => courses[i % courses.length].code;
  const tasks = [
    { id: 'k1', code: c(0), title: 'Хэсэгчилсэн даалгавар №2', type: 'assignment', due: day(1), source: 'Moodle' },
    { id: 'k2', code: c(1), title: 'Кейс шинжилгээ', type: 'assignment', due: day(2), source: 'Teams' },
    { id: 'k3', code: c(0), title: 'Эссэ: сонгосон сэдвээр', type: 'assignment', due: day(4), source: 'Moodle' },
    { id: 'k4', code: c(2), title: 'Дунд шалгалт', type: 'exam', due: day(6, 10, 40), source: 'Багш' },
    { id: 'k5', code: c(3), title: 'Бүлгийн төсөл: танилцуулга', type: 'assignment', due: day(9), source: 'Teams' },
    { id: 'k6', code: c(1), title: 'Явцын 1-ийн дүн infosys-д орлоо', type: 'grade', due: day(-1), source: 'Багш' },
  ];

  const teamId = 'tm1';
  const chatId = 'ch1';
  const now = Date.now();
  const st = {
    v: 1,
    users, courses, att, tasks, done: {},
    session: null,
    teams: [{ id: teamId, code: c(2), name: 'Баг 1', topic: 'Оюутны ирцийн систем', chatId, members: ['s1', 's2', 's3', 's4'].map((sid) => ({ sid, name: users[sid].name, status: 'ok' })) }],
    teamTasks: [
      { id: 'tt1', teamId, title: 'Шаардлагын жагсаалт бичих', assignee: 's1', done: true },
      { id: 'tt2', teamId, title: 'Өгөгдлийн сангийн схем', assignee: 's2', done: false },
      { id: 'tt3', teamId, title: 'UI загвар (Figma)', assignee: 's3', done: false },
    ],
    chats: { [chatId]: { id: chatId, title: 'Баг 1 · ' + c(2), members: ['s1', 's2', 's3', 's4', 't1'], teamId } },
    messages: [
      { id: 'm1', chatId, uid: 't1', text: 'Баг 1, сэдвээ баталлаа. Даалгавраа хуваарилсан, шалгаарай.', at: now - 3600e3 * 5 },
      { id: 'm2', chatId, uid: 's2', text: 'Ойлголоо багш. Схемээ маргааш хүртэл гаргая.', at: now - 3600e3 * 4 },
      { id: 'm3', chatId, uid: 's3', text: 'Би Figma-н эхний хувилбарыг орой оруулна.', at: now - 3600e3 * 2 },
    ],
    reads: {},
    posts: [
      { id: 'p1', uid: 't1', scope: 'all', target: null, kind: 'notice', text: 'ISMD нэгдсэн платформын demo эхэллээ. Энэ бол зохиомол өгөгдөлтэй туршилтын хувилбар.', at: now - 3600e3 * 26, likes: ['s2'] },
      { id: 'p2', uid: 't1', scope: 'course', target: c(0), kind: 'notice', text: `${c(0)}: хэсэгчилсэн даалгаврыг Moodle дээр хуваарилсан хугацаанд өгнө үү.`, at: now - 3600e3 * 9, likes: [] },
      { id: 'p3', uid: 's2', scope: 'team', target: teamId, kind: 'post', text: 'Баг 1: маргааш 14:00-д санал нэг уулзъя.', at: now - 3600e3 * 3, likes: ['s1', 's3'] },
    ],
    reports: {},
    ext: {},
    notifs: [
      { id: 'n1', uid: 's1', text: `${c(1)}: Явцын 1-ийн дүн infosys-д орлоо`, at: now - 3600e3 * 20, read: false, href: 'home' },
      { id: 'n2', uid: 's1', text: 'Шинэ нийтлэл: ISMD платформын demo эхэллээ', at: now - 3600e3 * 26, read: false, href: 'feed' },
    ],
  };
  return st;
}

export function init(sched) {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.v === 1) { state = s; }
  } catch {}
  if (!state) { state = seed(sched); persist(); }
  if (!state.ext) { state.ext = {}; persist(); } // migration: older saved state has no ext (track data lives in state.ext.<track>)
  if (bc) bc.onmessage = () => { reload(); emit(); };
  window.addEventListener('storage', (e) => { if (e.key === KEY) { reload(); emit(); } });
  // Optional Supabase sync; without js/config.local.js it is a no-op and demo mode is unchanged.
  import('./sync/supabase.js').then((m) => m.startSync()).catch((e) => console.warn('sync disabled', e));
}
function reload() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.v === 1) state = s; } catch {}
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  try { bc?.postMessage({ t: 'sync' }); } catch {}
}
function emit() { subs.forEach((f) => { try { f(state); } catch (e) { console.error(e); } }); }

export const get = () => state;
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export function update(fn) { fn(state); persist(); emit(); }
export function reset(sched) { state = seed(sched); persist(); emit(); }

// ---------- Action-ууд ----------
export function notify(uids, text, href = 'home') {
  update((s) => uids.forEach((u) => s.notifs.unshift({ id: uid('n'), uid: u, text, at: Date.now(), read: false, href })));
}
export const toggleDone = (u, taskId) => update((s) => { s.done[u] = s.done[u] || {}; s.done[u][taskId] = !s.done[u][taskId]; });

export const students = () => Object.values(state.users).filter((u) => u.role === 'student');
export const teachers = () => Object.values(state.users).filter((u) => u.role === 'teacher');

/** Ирц: түүх + хаагдсан сешнүүд. */
export function attStats(code, sid) {
  const a = state.att?.[code]?.[sid] || { present: 0, total: 0 };
  return { present: a.present, total: a.total, pct: pct(a.present, a.total) };
}

export function audienceOf(post) {
  const s = state;
  if (post.scope === 'all') return Object.keys(s.users);
  if (post.scope === 'course') return Object.keys(s.users).filter((u) => s.users[u].role !== 'admin');
  if (post.scope === 'team') {
    const t = s.teams.find((x) => x.id === post.target);
    return t ? [...t.members.filter((m) => m.sid).map((m) => m.sid), 't1'] : [];
  }
  return [];
}
export const canSee = (post, u) => state.users[u]?.role === 'admin' || audienceOf(post).includes(u);

export function addPost(u, { scope, target, kind, text }) {
  const post = { id: uid('p'), uid: u, scope, target, kind: kind || 'post', text, at: Date.now(), likes: [] };
  update((s) => s.posts.unshift(post));
  const label = kind === 'grade' ? 'Дүн infosys-д орлоо' : 'Шинэ нийтлэл';
  notify(audienceOf(post).filter((x) => x !== u && state.users[x].role !== 'admin'), `${label}: ${text.slice(0, 60)}`, 'feed');
  return post;
}
export const toggleLike = (u, id) => update((s) => {
  const p = s.posts.find((x) => x.id === id); if (!p) return;
  p.likes = p.likes.includes(u) ? p.likes.filter((x) => x !== u) : [...p.likes, u];
});

export const chatsOf = (u) => Object.values(state.chats).filter((c) => c.members.includes(u));
export const messagesOf = (chatId) => state.messages.filter((m) => m.chatId === chatId).sort((a, b) => a.at - b.at);
export const unread = (u, chatId) => state.messages.filter((m) => m.chatId === chatId && m.uid !== u && m.at > (state.reads[u]?.[chatId] || 0)).length;
export const markRead = (u, chatId) => update((s) => { s.reads[u] = s.reads[u] || {}; s.reads[u][chatId] = Date.now(); });
export function sendMessage(u, chatId, text, img = null) {
  update((s) => s.messages.push({ id: uid('m'), chatId, uid: u, text, img, at: Date.now() }));
  const chat = state.chats[chatId];
  notify(chat.members.filter((x) => x !== u), `${chat.title}: ${img && !text ? '🖼 зураг' : text.slice(0, 50)}`, 'chat');
}

// ---------- Ирцийн сешн ----------
export const startSession = (sess) => update((s) => { s.session = sess; });
export function rotateToken(token) {
  update((s) => { if (s.session?.open) { s.session.prevToken = s.session.token; s.session.token = token; s.session.tokenAt = Date.now(); } });
}
export const recordPresent = (sid, info) => update((s) => { if (s.session?.open) s.session.present[sid] = info; });
export const removePresent = (sid) => update((s) => { if (s.session) delete s.session.present[sid]; });
export function closeSession() {
  update((s) => {
    const se = s.session; if (!se || !se.open) return;
    se.open = false;
    s.att[se.code] = s.att[se.code] || {};
    Object.values(s.users).filter((u) => u.role === 'student').forEach((u) => {
      const a = (s.att[se.code][u.id] = s.att[se.code][u.id] || { present: 0, total: 0 });
      a.total += 1;
      if (se.present[u.id]) a.present += 1;
    });
  });
}
export const clearSession = () => update((s) => { s.session = null; });

// ---------- Баг ----------
export function createTeams(code, teams, teacherId) {
  update((s) => {
    teams.forEach((t) => {
      const id = uid('tm');
      const chatId = uid('ch');
      const members = t.members.map((m) => ({ sid: m.sid, name: m.name, status: m.sid ? 'ok' : 'pending' }));
      s.teams.push({ id, code, name: t.name, topic: t.topic, chatId, members });
      s.chats[chatId] = { id: chatId, title: `${t.name} · ${code}`, members: [...members.filter((m) => m.sid).map((m) => m.sid), teacherId], teamId: id };
    });
  });
  teams.forEach((t) => notify(t.members.filter((m) => m.sid).map((m) => m.sid), `Таныг "${t.name}" багт нэмлээ (${code})`, 'teams'));
}
export const addTeamTask = (teamId, title, assignee) => update((s) => s.teamTasks.push({ id: uid('tt'), teamId, title, assignee, done: false }));
export const toggleTeamTask = (id) => update((s) => { const t = s.teamTasks.find((x) => x.id === id); if (t) t.done = !t.done; });

// ---------- Тайлан ----------
export const saveReport = (key, data) => update((s) => { s.reports[key] = { ...(s.reports[key] || {}), ...data, at: Date.now() }; });
export function approveReport(key, sid, code) {
  saveReport(key, { status: 'approved' });
  notify([sid], `${code}: багш таны хөгжлийн тайланг баталлаа`, 'home');
}
