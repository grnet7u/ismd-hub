# Track 2 — Backend, өгөгдлийн сан, Supabase (санал болгох хариуцагч: Оргил)

> Эхлээд `../../CLAUDE.md`-ийг унш. Энэ README нь зөвхөн Track 2-ийн ажил.

## Үнэн яриа (хугацааны тухай)
Pitch 16:30, merge freeze 15:30 → ~1.5 цаг. `store.js`-ийг бүтнээр нь Supabase руу шилжүүлэх нь **энэ хугацаанд амжихгүй, pitch-ийн демог эвдэх эрсдэлтэй**. Тиймээс стратеги:

1. **Демо default-оор localStorage-аар (одоогийн store.js) ажиллана.** Энэ нь pitch-ийн найдвартай зам.
2. Supabase-ийг **нэмэлт, асаах/унтраах (flag)** хэлбэрээр хийнэ: `js/sync/supabase.js` нь `store.subscribe`-аар өөрчлөлтийг ажиглаж Supabase руу бичнэ, Realtime-аар буцаан авна. Flag байхгүй/тохиргоо байхгүй үед юу ч хийхгүй.
3. Pitch-д "Supabase-ийн схем, RLS бэлэн; бодит синк туршилтын шатанд" гэж **үнэнээр** хэлэх боломжтой байхаар P0-г дуусга.

## Эзэмшдэг файлууд
- `js/store.js` (**зөвхөн энэ track засна**), `js/sync/` (шинэ), `js/config.js`
- `supabase/` (шинэ): `schema.sql`, `rls.sql`, `seed.sql`, `README.md`
- `tests/t2-*.test.mjs`
- `dev-server.js` (зөвхөн backend-тэй холбоотой хэсэг)

## Бүү хөд
`css/`, `js/pages/*` (хуудсууд store-ийн нэр, оролтыг өөрчлөхгүйгээр ажиллах ёстой), `js/ai.js`, `api/ai.js`, `js/logic.js`.

## Гэрээ — store.js-ийн нийтийн интерфэйс (**өөрчлөхгүй**)
Бусад 3 track эдгээрийг ашиглаж байна. Нэр, параметр, буцаах утга хэвээр байх ёстой:
`init, get, update, subscribe, reset, notify, toggleDone, students, teachers, attStats, audienceOf, canSee, addPost, toggleLike, chatsOf, messagesOf, unread, markRead, sendMessage(u, chatId, text, img?), startSession, rotateToken, recordPresent, removePresent, closeSession, clearSession, createTeams, addTeamTask, toggleTeamTask, saveReport, approveReport`.
- Бусад track `state.ext.<track>` дор өгөгдөл хадгална (`js/ext/t<N>.js` ашиглан). Synce-д энийг ч оруул.
- Шинэ field нэмэх бол **хуучин localStorage өгөгдлийг эвдэхгүй** (`init` дотор default утга/migration).
- `get()` синхрон хэвээр. Async хэрэгтэй бол sync давхарга тусад нь (store-ийн API-г async болгохгүй).

## Даалгаврууд

### P0 (15:00 гэхэд)
1. **`supabase/schema.sql`**: хүснэгтүүд — `profiles (id uuid → auth.users, student_code, full_name, role: student|teacher|admin, year)`, `courses`, `class_meetings (course_code, day, period, room, teacher_id?)`, `enrollments`, `tasks`, `attendance_sessions`, `attendance_records`, `teams`, `team_members`, `team_tasks`, `chats`, `chat_members`, `messages (img_path)`, `posts (scope: all|course|team, target)`, `reports (status: draft|approved)`, `notifications`. Индекс, foreign key.
2. **`supabase/rls.sql`** — хамгийн чухал хэсэг. Бүх хүснэгтэд `enable row level security`:
   - `profiles`: өөрийнхөө мөрийг уншина/засна. Имэйл/утас зөвхөн нэвтэрсэн хэрэглэгчид. Багш бусад хэрэглэгчийн `role`-ийг засаж чадахгүй.
   - `role` хэрэглэгч өөрөө өөрчлөхгүй (багш дүрийг админ олгоно).
   - `messages/chats`: зөвхөн `chat_members` гишүүн уншиж, бичнэ.
   - `posts`: scope-оор — `all` бүх нэвтэрсэн; `course` тухайн курсийн гишүүд; `team` багийн гишүүд.
   - `attendance_*`: багш өөрийн сессийг; оюутан зөвхөн өөрийн бүртгэлийг (insert) харна.
   - `reports`: `status='approved'` үед л оюутан өөрийнхөө тайланг харна; draft нь зөвхөн багшид.
   - Оюутны дүн хүснэгт **үүсгэхгүй** (дүн infosys-д, энд хадгалахгүй).
3. **`supabase/README.md`**: алхам алхмаар (алхам бүр хэн хийх): 1) Supabase төсөл үүсгэх (хэрэглэгч өөрөө) 2) SQL-г SQL editor-д ажиллуулах 3) Auth: email домэйн `@ufe.edu.mn` шаардах 4) Storage: `chat-images` **private** bucket + policy 5) `js/config.local.js` (gitignored) дотор `window.ISMD_CONFIG = { supabaseUrl, supabaseAnonKey }`.
   - **`service_role` түлхүүрийг frontend-д, repo-д, чатад хэзээ ч бүү тавь.** Зөвхөн `anon` (publishable) түлхүүр frontend-д орно, аюулгүй байдал RLS-ээр.
4. `.gitignore`-д `js/config.local.js` нэмэх, `js/config.js` нь config.local.js-ийг `try { await import() } catch {}`-аар сайн дураар ачаална (байхгүй бол `null` → localStorage горим).

### P1 (15:30 гэхэд) — #7 хийгдсэн; #5 зөвхөн `all` мэдээ (хуурамч client-ээр тестлэсэн, бодитоор туршаагүй); startSync нь store.init-ээс дуудагдана; #6 (нэвтрэх товч) Track 1-ээс хүссэн
5. **`js/sync/supabase.js`**: config байвал л идэвхжинэ. Нэвтрэлт (magic link/email OTP) → `profiles` → Realtime-ээр `posts`, `messages`, `attendance_records` синк. Тест: 2 браузер tab-аар нэг бичлэг хоёуланд харагдах.
6. **Нэвтрэх UI-ийн тусгаарлалт**: одоогийн "дүр сэлгэгч" нь demo mode-д л харагдана. Supabase mode-д бодит нэвтрэлт. (UI засварыг `tracks/REQUESTS.md`-ээр Track 1-ээс хүс.)
7. `tests/t2-store.test.mjs`: store-ийн нийтийн интерфэйс хэвээр байгааг шалгах (бүх экспорт байгаа, `sendMessage` img параметртэй, `state.ext` migration).

### P2
8. Edge Function (эсвэл `api/`)-д server талын rate-limit; Anthropic түлхүүр хэвээр сервер талд.
9. Seed script: зохиомол өгөгдлийг Supabase-д ачаалах.

## Хүлээн авах шалгуур
- [ ] `schema.sql`, `rls.sql` Supabase SQL editor-д алдаагүй ажиллана (**та өөрөө туршсан бол л "ажилласан" гэж бич**; туршаагүй бол "туршаагүй" гэж ил бич).
- [ ] RLS-ийн шалгалт: 2 тестийн хэрэглэгчээр "бусдын чат уншиж болохгүй" гэдгийг нотол (SQL query-ээр).
- [x] Config байхгүй үед апп яг одоогийнхоор ажиллана (pitch-ийн замд өөрчлөлт 0).
- [x] `store.js` нийтийн интерфэйс хэвээр, `npm run check && npm test` ногоон.
- [x] Репод нууц түлхүүр, бодит хувийн өгөгдөл 0. (2026-12-07 14:2x: main + t2 салбар, бүх түүх — API/JWT/service_role/private key загвар 0; .env, config.local.js, private/, *.xlsx gitignored; имэйл зөвхөн example.com/ufe.edu.mn)

## Төлөв
- [x] P0 1  - [x] P0 2  - [x] P0 3  - [x] P0 4 — локал Postgres 17 + stub auth/storage дээр туршсан; **бодит Supabase төсөл дээр туршаагүй** (`supabase/README.md`-ийн "Туршилтын төлөв").
