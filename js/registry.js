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
import qrphone from './pages/qrphone.js'; // t2: утсаар QR ирц (сервер)
import hub from './pages/hub.js'; // t2: шинэ Нүүр (Chatly)
import ads from './pages/ads.js'; // t2: Зар (Chatly)
import profile from './pages/profile.js'; // t2: оюутны профайл (Chatly)
import news from './pages/news.js'; // redesign v2: Мэдээ (stories + чат + зар); хуучин feed нь "Миний анги" таб
import { mountMaterials } from './ext/t2-materials.js'; // t2: лекцийн материал + AI quiz
// t2: хуучин нүүр → "Хичээл" + доор нь хичээлийн материал (home.js-д хүрэхгүй)
const lessons = {
  title: 'Хичээл',
  render: () => `<div id="t2-home">${home.render()}</div><div id="t2-mat"></div>`,
  mount(root) { const un = home.mount?.(root.querySelector('#t2-home')); mountMaterials(root.querySelector('#t2-mat')); return un; },
};
// t2: багшид утсаар уншигддаг QR (URL) нь үндсэн "Ирц"; хуучин 2-tab demo нь токен текст QR тул утасны камер Google хайлт хийдэг
const qrMain = { ...qrphone, title: 'Ирц (QR)' };
const attendanceDemo = { ...attendance, title: 'Ирц (demo)' };

export const PAGES = { hub, home: lessons, ads, profile, schedule, rooms, attendance, attendanceDemo, teams, reports, feed: news, chat, people, settings, moodle, qrphone: qrMain };

// Таб бүлэг: хүүхэд хуудас → эцэг цэс. Хүүхэд нь sidebar-д харагдахгүй, эцгийн хуудас дотор таб болно; #hash нь хэвээр (мэдэгдлийн холбоос ажиллана).
export const TAB_PARENT = { moodle: 'schedule', attendance: 'schedule', qrphone: 'schedule', attendanceDemo: 'schedule', chat: 'feed' };
export const TAB_LABEL = { schedule: '7 хоног', moodle: 'Moodle', attendance: 'Ирц', qrphone: 'Ирц (QR)', attendanceDemo: 'Ирц (demo)', feed: 'Мэдээ', chat: 'Чат' };

export const NAV = {
  student: ['hub', 'schedule', 'home', 'moodle', 'attendance', 'rooms', 'teams', 'feed', 'chat', 'ads', 'people', 'profile', 'settings'],
  teacher: ['hub', 'schedule', 'home', 'qrphone', 'attendanceDemo', 'reports', 'rooms', 'teams', 'feed', 'chat', 'ads', 'people', 'profile', 'settings'],
  admin: ['settings', 'rooms', 'schedule', 'feed', 'people'],
};
