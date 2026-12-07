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
import hub from './pages/hub.js'; // t2: шинэ Нүүр (Chatly)
import ads from './pages/ads.js'; // t2: Зар (Chatly)
import profile from './pages/profile.js'; // t2: оюутны профайл (Chatly)
const lessons = { ...home, title: 'Хичээл' }; // t2: хуучин нүүр → "Хичээл" (home.js-д хүрэхгүй)

export const PAGES = { hub, home: lessons, ads, profile, schedule, rooms, attendance, teams, reports, feed, chat, people, settings, qrphone };

export const NAV = {
  student: ['hub', 'home', 'ads', 'schedule', 'rooms', 'attendance', 'teams', 'feed', 'chat', 'people', 'profile'],
  teacher: ['hub', 'home', 'ads', 'schedule', 'attendance', 'qrphone', 'teams', 'reports', 'rooms', 'feed', 'chat', 'people', 'profile'],
  admin: ['settings', 'rooms', 'schedule', 'feed', 'people'],
};
