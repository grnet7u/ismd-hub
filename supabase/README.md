# Supabase тохиргоо (Track 2)

Апп default-оор **localStorage demo горимд** ажиллана. Доорх алхмууд нь нэмэлт, Supabase горимд зориулсан. Синк (`js/sync/supabase.js`): одоогоор **зөвхөн `scope='all'` мэдээ** хоёр чиглэлд (local → DB, DB → Realtime → store). Курс/баг/чатын синк хийгдээгүй (demo id-ууд DB-д байхгүй).

> **`service_role` / `sb_secret_` түлхүүрийг frontend-д, repo-д, чатад хэзээ ч бүү тавь.** Frontend-д зөвхөн `anon` (publishable) түлхүүр орно. Аюулгүй байдлыг RLS хангана. `js/config.js` нь secret түлхүүр илрүүлбэл Supabase-ийг унтрааж, console-д алдаа бичнэ.

| # | Алхам | Хэн хийх |
|---|---|---|
| 1 | supabase.com → New project (жишээ: `ismd-hub-dev`). DB нууц үгийг нууц менежерт хадгал. | Хэрэглэгч өөрөө |
| 2 | SQL Editor-т `schema.sql`, дараа нь `rls.sql`-ийг **энэ дарааллаар** ажиллуул. `rls.sql`-ийг дахин ажиллуулж болно (policy-уудыг устгаад дахин үүсгэнэ). | Track 2 |
| 3 | Auth → Providers → Email (magic link/OTP). `@ufe.edu.mn` шаардлагыг `rls.sql`-ийн `handle_new_user` trigger хэрэгжүүлнэ: өөр домэйнтэй бол бүртгэл алдаа өгнө. | Track 2 |
| 4 | Анхны админ: тухайн хүн нэвтэрсний дараа SQL Editor-т `update public.profiles set role='admin' where email='...@ufe.edu.mn';`. Багшийн дүрийг админ олгоно. Хэрэглэгч өөрийн `role`, `student_code`, `email`-ийг өөрчилж чадахгүй. | Админ |
| 5 | Storage: `chat-images` **private** bucket ба policy-г `rls.sql` үүсгэнэ. Файлын зам: `<chat_id>/<file>`. Зөвхөн чатын гишүүн уншиж, оруулна. Dashboard → Storage-аас bucket `Public` **биш** эсэхийг шалга. | Track 2 |
| 6a | Auth → URL Configuration → Redirect URLs-д `http://localhost:3000` (болон deploy URL) нэм (magic link буцаж ирэх хаяг). | Track 2 |
| 6b | `t2-cosmo.sql`-ийг ажиллуул (сервер талын QR KV, лекцийн материал). | Track 2 |
| 6 | `js/config.local.js` (gitignored) үүсгэ: `window.ISMD_CONFIG = { supabaseUrl: 'https://<ref>.supabase.co', supabaseAnonKey: '<anon/publishable key>' };` | Тохиргоо хийж буй хүн бүр |

## Хандалтын дүрэм (товч)
- Нэвтрээгүй (`anon`): ямар ч хүснэгт уншихгүй.
- `profiles`: нэвтэрсэн хүн бүр лавлахыг (имэйл, утас орно) уншина. Хүн бүр зөвхөн өөрийн нэр, курс, утсыг засна.
- `messages`/`chats`: зөвхөн `chat_members`. Чатыг багш эсвэл админ үүсгэнэ.
- `posts`: `all` бол нэвтэрсэн бүх хүн, `course` бол курсийн гишүүд (оюутан + багш), `team` бол багийн гишүүд ба курсийн багш. `notice`-г зөвхөн багш эсвэл админ нийтэлнэ.
- Ирц: сессийг (QR token орно) зөвхөн эзэмшигч багш харна. Оюутан зөвхөн нээлттэй сессэд, өөрийн бүртгэлтэй курсэд, зөв token-оор (одоогийн эсвэл өмнөх) өөрийгөө бүртгэнэ.
- `reports`: draft-ийг зөвхөн курсийн багш харна. Оюутан `approved` болсон өөрийн тайланг л харна. **Дүнгийн хүснэгт байхгүй.**
- `notifications`: өөрийнхөө мэдэгдлийг л харна. *Хязгаарлалт:* нэвтэрсэн хэн ч өөр хүнд мэдэгдэл илгээж чадна (spam эрсдэл). Синк ажиллаж эхлэхэд DB trigger руу шилжүүлнэ.

## Туршилтын төлөв (2026-12-07)
- **Бодит Supabase төсөл дээр ажиллуулаагүй.**
- Локал **Postgres 17** (Docker) дээр Supabase-ийн `auth`/`storage`-ийг **stub**-ээр орлуулж туршсан. `schema.sql` ба `rls.sql` алдаагүй ажилласан, `rls.sql`-ийг 2 дахь удаагаа ажиллуулахад ч алдаагүй. 3 хэрэглэгчээр (багш t1, чатын гишүүн s1, гишүүн биш s2) дараахыг нотолсон:
  - `gmail.com` бүртгэл → татгалзсан
  - s2 нь чатын мессеж 0, чат 0, зураг 0 харсан; мессеж болон зураг оруулах оролдлого RLS-ээр татгалзагдсан
  - s1 draft тайлан 0 харсан, батлагдсаны дараа 1 харсан
  - оюутан сессийн token уншиж чадаагүй; буруу token-оор бүртгүүлэх татгалзагдсан, зөв token-оор бүртгэгдсэн; s2 нь s1-ийн нэрээр бүртгэж чадаагүй
  - s1 өөрийгөө admin болгох → татгалзсан; багш бусдын `role`-ийг өөрчилж чадаагүй (0 мөр)
  - `anon` → `profiles` унших эрхгүй
- Бодит Supabase-ийн GoTrue/Storage-тай яг ижил ажиллана гэж батлагдаагүй. Бодит төсөл дээр 2-р алхмыг ажиллуулсны дараа энэ хэсгийг шинэчил.

## Синкийг гараар турших (бодит төсөл бэлэн болсны дараа)
1. `config.local.js` тавиад `npm run dev`. Console-оос: `(await import("/js/sync/supabase.js")).signIn("you@ufe.edu.mn")` → имэйлийн линкээр буцаж орход `store.init` синкийг өөрөө асаана.
2. 2 өөр браузерт (2 хэрэглэгч) "Бүх ISMD"-д нийтлэл бич → нөгөөд нь гарч ирэх ёстой.
- Синкийн логик нь хуурамч client-ээр тестлэгдсэн (`tests/t2-sync.test.mjs`). **Бодит Supabase/Realtime-тэй туршаагүй.**

## Сервер талын холболт (`/api/qr`, `/api/materials`)
- `supabase/t2-cosmo.sql`-ийг `schema.sql`, `rls.sql`-ийн **дараа** ажиллуул (`rls.sql`-ийг дахин ажиллуулбал public-ийн бүх policy устана → `t2-cosmo.sql`-ийг мөн дахин ажиллуул): `kv_store` (QR ирц, зөвхөн service role), `course_materials`, private `materials` bucket.
- Сервер (Vercel env / локал `.env`, gitignored): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. **`service_role` зөвхөн сервер талд**, frontend (`config.local.js`)-д зөвхөн anon/publishable.
- Тохиргоогүй үед `/api/qr` санах ойн KV-ээр ажиллана (`api/_kv.js`).
- Лекцийн PDF-ийг public repo-д commit хийхгүй; `scripts/t2-upload-materials.mjs`-ээр bucket руу хуулна.
