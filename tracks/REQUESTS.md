# Track хоорондын хүсэлт

Бусдын эзэмшлийн файлд өөрчлөлт хэрэгтэй бол өөрөө засахгүй, энд 1 мөр нэм. Хариуцагч track шийдээд мөрийг `[x]` болгоно.
Формат: `- [ ] [track N → track M] юу хэрэгтэй, яагаад`

- [ ] [track 3 → track 1] `css/` дотор ирцийн QR хэсгийн responsive засвар хэрэгтэй (жишээ)
- [ ] [track 2 → track 1] `js/app.js`: `store.init(SCHED)`-ийн дараа 1 мөр `import('./sync/supabase.js').then((m) => m.startSync()).catch(() => {});` нэм. `config.local.js` байхгүй бол юу ч хийхгүй (demo зам өөрчлөгдөхгүй). Supabase горимд нэвтрэх товч хэрэгтэй бол `signIn(email)`/`signOut()` экспорт бэлэн (P1 #6).
