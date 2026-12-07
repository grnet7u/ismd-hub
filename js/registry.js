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
import qrphone from './pages/qrphone.js'; // t2: утсаар QR ирц (сервер)

export const PAGES = { home, schedule, rooms, attendance, teams, reports, feed, chat, people, settings, qrphone };

export const NAV = {
  student: ['home', 'schedule', 'rooms', 'attendance', 'teams', 'feed', 'chat', 'people'],
  teacher: ['home', 'schedule', 'attendance', 'qrphone', 'teams', 'reports', 'rooms', 'feed', 'chat', 'people'],
  admin: ['settings', 'rooms', 'schedule', 'feed', 'people'],
};
