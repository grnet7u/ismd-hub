# Track хоорондын хүсэлт

Бусдын эзэмшлийн файлд өөрчлөлт хэрэгтэй бол өөрөө засахгүй, энд 1 мөр нэм. Хариуцагч track шийдээд мөрийг `[x]` болгоно.
Формат: `- [ ] [track N → track M] юу хэрэгтэй, яагаад`

- [ ] [track 3 → track 1] `css/` дотор ирцийн QR хэсгийн responsive засвар хэрэгтэй (жишээ)
- [x] [track 2 → track 1] ~~`app.js`-д startSync~~ — шаардлагагүй болсон: Track 2 `store.init` дотроос дуудна. Нэвтрэх товч хэрэгтэй бол `signIn(email)`/`signOut()` (`js/sync/supabase.js`) бэлэн (P1 #6).
- [x] [track 4 → track 1] `js/util.js` ICONS-д `moodle` дүрс нэмэх (шинэ "Moodle" цэсний дүрс одоо хоосон). Жишээ нь `moodle: ICONS.schedule`-тэй ижил svg
- [ ] [track 4 → track 2] `store.js` persist(): localStorage дүүрэх (QuotaExceededError) үед чимээгүй алгасахын оронд `false` буцаах эсвэл event гаргах. t4 одоогоор урьдчилж шалгаж, toast харуулдаг
- [x] [track 4 → track 1] Навигацийг MN/EN болгох (`js/i18n.js` бэлэн): `js/app.js`-д `import { t } from './i18n.js';` нэмээд цэсэнд `esc(p.title)` → `esc(t('nav.' + id, p.title))`, мөн `boot()` дотор `window.addEventListener('langchange', renderShell);`. Хэл сонгох нь "Тохиргоо" цэсэнд (бүх дүрд)
- [ ] [track 2 → track 1] `js/util.js` ICONS-д `qrphone` дүрс нэмэх (шинэ "QR ирц (утас)" цэс одоо дүрсгүй харагдана)
- [ ] [track 2 → track 3] `attendance.js`-ийн "Камераар уншуулах" хэсгийг хүсвэл `/api/qr` + `scan.html` (t2) руу холбож болно — давхардлыг pitch-ийн өмнө хамт шийдье
- [ ] [track 2 → track 1] Зүүн цэсийн rail загвар, Нүүр/Зар/Профайлын CSS одоогоор `js/ext/t2-shell.js`, `js/ext/t2.js` дотор `<style>`-оор. Track 1 хүсвэл `css/t2.css` болгож, ICONS-д `hub/ads/profile/qrphone` нэмнэ
- [ ] [track 2 → track 3] `attendance.js`-ийн QR нь `ISMD|<id>|<token>` текст тул утасны камер Google хайлт хийдэг. Багшийн цэсэнд одоогоор t2-ийн "Ирц (QR)" (URL, `/api/qr`) үндсэн, хуучин нь "Ирц (demo)" нэртэй (registry-д). Хүсвэл QR-г URL болгох эсвэл t2 руу нэгтгэе
- [ ] [track 1 → track 4] `js/i18n.js` EN-д t2-ын шинэ цэсний түлхүүр дутуу: `nav.hub` ('Home'), `nav.ads` ('Ads'), `nav.profile` ('Profile'), `nav.qrphone` ('Attendance (QR)'), `nav.attendanceDemo` ('Attendance (demo)'). Мөн `home` нь одоо "Хичээл" тул `nav.home` → 'Lessons' болгох (одоо "Хичээл" англиар "Home" гэж гарч байна). Pitch-ийн ⑥ алхамд харагдана
