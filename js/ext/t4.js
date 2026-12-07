// Track 4-ийн store өргөтгөл. Өгөгдөл: state.ext.t4. store.js-ийн нийтийн интерфейсийг (get/update/notify) л ашиглана.
import * as store from '../store.js';
import { session } from '../ui.js';
import { parseIcs, mergeByUid, sortByDeadline, upcoming } from '../moodle-ical.js';
import { normalizeTeachers } from '../t4-logic.js';

function t4(s) {
  s.ext = s.ext || {};
  s.ext.t4 = s.ext.t4 || { moodle: {}, notified: {} };
  s.ext.t4.moodle = s.ext.t4.moodle || {};
  s.ext.t4.notified = s.ext.t4.notified || {};
  return s.ext.t4;
}

/** Хэрэглэгчийн Moodle үйл явдлууд (deadline-аар эрэмбэлсэн). */
export function moodleEvents(uid, includePast = false) {
  const m = store.get()?.ext?.t4?.moodle?.[uid] || {};
  return sortByDeadline(m, Date.now(), includePast);
}

/**
 * .ics текстийг импортлох. Буцаах: { added, updated, errors, total }
 * Ойрын 3 хоногт дуусах үйл явдлыг хонхонд нэг л удаа мэдэгдэнэ (UID-аар давхардлаас сэргийлнэ).
 */
export function importIcs(uid, text) {
  const { events, errors } = parseIcs(text);
  if (!events.length) return { added: 0, updated: 0, errors, total: 0 };
  let res;
  store.update((s) => {
    const x = t4(s);
    res = mergeByUid(x.moodle[uid] || {}, events);
    x.moodle[uid] = res.byUid;
  });
  notifyUpcoming(uid);
  saveMoodle(uid); // бүртгэлтэй бол серверт хадгална (await хийхгүй — UI-г саатуулахгүй)
  return { added: res.added, updated: res.updated, errors, total: Object.keys(res.byUid).length };
}

// ---------- Серверт хадгалах (бүртгэлтэй хэрэглэгч; demo бол зөвхөн энэ хөтөчид) ----------
export const moodleSync = { state: 'local', savedAt: null, error: '' }; // 'local' | 'saving' | 'saved' | 'error'

async function moodleApi(body) {
  const r = await fetch('/api/moodle', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, token: session.token }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Алдаа (${r.status})`);
  return j;
}

/** Хэрэглэгчийн бүх Moodle үйл явдлыг серверт хадгална. */
export async function saveMoodle(uid) {
  if (!session.token || uid !== session.uid) return false;
  moodleSync.state = 'saving';
  try {
    const events = Object.values(store.get()?.ext?.t4?.moodle?.[uid] || {});
    const r = await moodleApi({ action: 'save', events });
    Object.assign(moodleSync, { state: 'saved', savedAt: r.savedAt, error: '' });
    return true;
  } catch (e) {
    Object.assign(moodleSync, { state: 'error', error: e.message });
    return false;
  }
}

/** Серверээс татаж локалтай нэгтгэнэ (өөр төхөөрөмж/хөтчөөс оруулсныг авчирна). Локалд илүү байвал буцааж хадгална. */
export async function loadMoodle(uid) {
  if (!session.token || uid !== session.uid) return false;
  try {
    const r = await moodleApi({ action: 'list' });
    const local = store.get()?.ext?.t4?.moodle?.[uid] || {};
    const remote = Object.fromEntries((r.events || []).map((e) => [e.uid, e]));
    const extraLocal = Object.keys(local).some((k) => !remote[k]);
    store.update((s) => { const x = t4(s); x.moodle[uid] = { ...local, ...remote }; });
    Object.assign(moodleSync, { state: 'saved', savedAt: r.savedAt, error: '' });
    if (extraLocal) await saveMoodle(uid);
    return true;
  } catch (e) {
    Object.assign(moodleSync, { state: 'error', error: e.message });
    return false;
  }
}

export function notifyUpcoming(uid, days = 3) {
  const s = store.get();
  const done = s?.ext?.t4?.notified?.[uid] || {};
  const fresh = upcoming(s?.ext?.t4?.moodle?.[uid] || {}, Date.now(), days).filter((e) => !done[e.uid]);
  if (!fresh.length) return 0;
  store.update((st) => {
    const x = t4(st);
    x.notified[uid] = x.notified[uid] || {};
    fresh.forEach((e) => { x.notified[uid][e.uid] = Date.now(); });
  });
  fresh.forEach((e) => store.notify([uid], `Moodle: "${e.title.slice(0, 50)}" удахгүй дуусна`, 'moodle'));
  return fresh.length;
}

export function clearMoodle(uid) {
  store.update((s) => { const x = t4(s); delete x.moodle[uid]; delete x.notified[uid]; });
  if (session.token && uid === session.uid) moodleApi({ action: 'clear' }).catch(() => {});
}

/** localStorage-д одоо ашиглагдаж буй тэмдэгтийн тоо (ойролцоо). */
export function storageUsedChars() {
  try {
    let n = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      n += k.length + (localStorage.getItem(k) || '').length;
    }
    return n;
  } catch { return 0; }
}

// ---------- Багшийн лавлах ----------
let priv = null; // null = шалгаагүй; { teachers, errors } эсвэл { teachers: [], errors }

/**
 * private/teachers.json (gitignored) байвал түүнийг, үгүй бол demo багш нарыг буцаана.
 * Буцаах: { source: 'private'|'demo', teachers, errors }. Файл алга/буруу JSON үед унахгүй.
 */
export async function loadTeachers() {
  // Нэвтэрсэн хэрэглэгч (бүртгэлтэй эсвэл demo): тэнхимийн бодит лавлах серверээс (/api/teachers). Алдаа/хоосон бол доорх дараалал.
  let serverError = '';
  if (session.authed) {
    try {
      const r = await fetch('/api/teachers', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(session.token ? { token: session.token } : {}) });
      const j = r.ok ? await r.json() : null;
      if (j?.teachers?.length) {
        const directory = normalizeTeachers(j.teachers);
        if (directory.teachers.length) return { source: 'server', ...directory };
      }
      serverError = r.status === 401 ? 'Нэвтрэлтийн хугацаа дууссан байна. Дахин нэвтэрнэ үү.'
        : r.ok ? 'Серверээс багшийн бүртгэл ирсэнгүй.' : 'Багшийн лавлах серверт алдаа гарлаа.';
    } catch { serverError = 'Багшийн лавлах сервертэй холбогдож чадсангүй.'; }
  }
  if (!priv) {
    try {
      const r = await fetch('private/teachers.json', { cache: 'no-store' });
      priv = r.ok ? normalizeTeachers(await r.json()) : { teachers: [], errors: [] };
      if (r.ok && !priv.teachers.length && !priv.errors.length) priv.errors.push('teachers.json хоосон байна.');
    } catch (e) {
      priv = { teachers: [], errors: ['teachers.json уншиж чадсангүй (' + e.message + ').'] };
    }
  }
  if (priv.teachers.length) return { source: 'private', teachers: priv.teachers, errors: priv.errors };
  // Зохиомол (demo) багш харуулахгүй — бодит лавлах ирээгүй бол хоосон
  return { source: 'none', teachers: [], errors: [...(serverError ? [serverError] : []), ...priv.errors] };
}
