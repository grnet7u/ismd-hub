// Track 4 — Хоёр хэл (MN/EN). Хэрэглээ: import { t } from './i18n.js'; t('nav.home', 'Нүүр')
// Fallback нь Монгол текст: EN орчуулга байхгүй бол fallback-ийг буцаана (апп хэзээ ч эвдрэхгүй).
// Хэл өөрчлөгдөхөд window дээр 'langchange' event гарна → хуудсууд дахин зурна.
// ХАМРАХ ХҮРЭЭ (үнэнээр): навигац, тохиргоо, Moodle хуудас, ерөнхий товчнууд. Бусад хуудас Монголоор.

const KEY = 'ismd.lang';
export const LANGS = { mn: 'Монгол', en: 'English' };

export const EN = {
  // Навигац (registry.js-ийн хуудасны id)
  'nav.home': 'Home', 'nav.schedule': 'Schedule', 'nav.moodle': 'Moodle', 'nav.rooms': 'Free rooms',
  'nav.attendance': 'Attendance', 'nav.teams': 'Teams', 'nav.reports': 'AI reports', 'nav.feed': 'Feed',
  'nav.chat': 'Chat', 'nav.people': 'Teachers', 'nav.settings': 'Settings',
  // Дүр
  'role.student': 'Student', 'role.teacher': 'Teacher', 'role.admin': 'Admin',
  // Ерөнхий товч
  'btn.save': 'Save', 'btn.send': 'Send', 'btn.post': 'Post', 'btn.open': 'Open', 'btn.cancel': 'Cancel',
  'btn.delete': 'Delete', 'btn.close': 'Close', 'btn.search': 'Search',
  'common.empty': 'No data', 'common.loading': 'Loading…', 'common.notifications': 'Notifications',
  // Тохиргоо
  'settings.title': 'Settings', 'settings.lang': 'Language',
  'theme.label': 'Appearance', 'theme.system': 'System', 'theme.light': 'Light', 'theme.dark': 'Dark mode',
  'settings.lang.note': 'Translated: settings, Moodle page and common buttons (navigation once the shell uses t()). Other pages are still in Mongolian.',
  // Moodle
  'moodle.upcoming': 'Due soon', 'moodle.import': 'Import .ics file',
  'moodle.empty': 'No Moodle events yet. Import your .ics file using the steps below.',
  'moodle.privacy': 'We never ask for your Moodle password or log in. The file is read only in your browser. Not fully tested against the real UFE Moodle export (demo).',
  'moodle.clear': 'Delete my Moodle data',
};

let lang = 'mn';
try { const v = globalThis.localStorage?.getItem(KEY); if (v && LANGS[v]) lang = v; } catch {}

export const getLang = () => lang;

export function setLang(l) {
  if (!LANGS[l] || l === lang) return false;
  lang = l;
  try { globalThis.localStorage?.setItem(KEY, l); } catch {}
  try { globalThis.document && (document.documentElement.lang = l); } catch {}
  try { globalThis.dispatchEvent?.(new Event('langchange')); } catch {}
  return true;
}

/** t(key, fallback): EN горимд орчуулга байвал түүнийг, үгүй бол Монгол fallback-ийг буцаана. */
export function t(key, fallback = '') {
  if (lang === 'en' && Object.prototype.hasOwnProperty.call(EN, key)) return EN[key];
  return fallback || key;
}
