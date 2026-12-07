# Track хоорондын хүсэлт

Бусдын эзэмшлийн файлд өөрчлөлт хэрэгтэй бол өөрөө засахгүй, энд 1 мөр нэм. Хариуцагч track шийдээд мөрийг `[x]` болгоно.
Формат: `- [ ] [track N → track M] юу хэрэгтэй, яагаад`

- [ ] [track 3 → track 1] `css/` дотор ирцийн QR хэсгийн responsive засвар хэрэгтэй (жишээ)
- [x] [track 2 → track 1] ~~`app.js`-д startSync~~ — шаардлагагүй болсон: Track 2 `store.init` дотроос дуудна. Нэвтрэх товч хэрэгтэй бол `signIn(email)`/`signOut()` (`js/sync/supabase.js`) бэлэн (P1 #6).
- [ ] [track 4 → track 1] `js/util.js` ICONS-д `moodle` дүрс нэмэх (шинэ "Moodle" цэсний дүрс одоо хоосон). Жишээ нь `moodle: ICONS.schedule`-тэй ижил svg
- [ ] [track 4 → track 2] `store.js` persist(): localStorage дүүрэх (QuotaExceededError) үед чимээгүй алгасахын оронд `false` буцаах эсвэл event гаргах. t4 одоогоор урьдчилж шалгаж, toast харуулдаг
- [ ] [track 4 → track 1] Навигацийг MN/EN болгох (`js/i18n.js` бэлэн): `js/app.js`-д `import { t } from './i18n.js';` нэмээд цэсэнд `esc(p.title)` → `esc(t('nav.' + id, p.title))`, мөн `boot()` дотор `window.addEventListener('langchange', renderShell);`. Хэл сонгох нь "Тохиргоо" цэсэнд (бүх дүрд)
