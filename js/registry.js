/* Хуудасны бүртгэл. Шинэ хуудас нэмэхдээ ЗӨВХӨН энэ файлд 1 мөр (import) + NAV-д нэр нэмнэ. */
import home from './pages/home.js';
import schedule from './pages/schedule.js';
import rooms from './pages/rooms.js';
import attendance from './pages/attendance.js';
import teams from './pages/teams.js';
import reports from './pages/reports.js';
import feed from './pages/feed.js';
import chat from './pages/chat.js';
import people from './pages/people.js';
import settings from './pages/settings.js';
import moodle from './pages/moodle.js'; // t4

export const PAGES = { home, schedule, rooms, attendance, teams, reports, feed, chat, people, settings, moodle };

export const NAV = {
  student: ['home', 'schedule', 'moodle', 'rooms', 'attendance', 'teams', 'feed', 'chat', 'people', 'settings'],
  teacher: ['home', 'schedule', 'attendance', 'teams', 'reports', 'rooms', 'feed', 'chat', 'people', 'settings'],
  admin: ['settings', 'rooms', 'schedule', 'feed', 'people'],
};
