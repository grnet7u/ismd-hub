# Supabase холболт (Track 2)

## Одоогийн төлөв (үнэнээр)
| Хэсэг | Supabase-тэй |
|---|---|
| QR ирц (`/api/qr`) | **Бэлэн**: `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` тавихад `kv_store` хүснэгтэд байнга хадгална (`api/_kv.js`). |
| Схем, RLS (`schema.sql`) | Бичсэн. Бүх хүснэгт RLS-тэй, дүнгийн хүснэгт байхгүй. **Бодит төсөл дээр хараахан ажиллуулж шалгаагүй.** |
| Нүүр, Зар, Профайл, Чат, бусад | Одоогоор localStorage (demo). Хүснэгтүүд нь бэлэн, frontend синк (`js/sync/`) хийгдээгүй — дараагийн алхам. |

## Алхам (хэн хийх)
1. **Та:** supabase.com → New project (Region: Singapore/Tokyo). Нууц үгээ хадгална.
2. **Та:** SQL Editor → `supabase/schema.sql`-г бүтнээр нь хуулж Run. Алдаа гарвал мессежийг Track 2-д явуулна.
3. **Та:** Authentication → Providers → Email асаана (имэйл домэйн `@ufe.edu.mn` шаардах бол Auth Hook / Track 2).
4. **Та:** Settings → API:
   - `Project URL` → `SUPABASE_URL`
   - `anon public` → `SUPABASE_ANON_KEY` (frontend-д болно, хамгаалалт нь RLS)
   - `service_role` → `SUPABASE_SERVICE_ROLE_KEY` — **зөвхөн Vercel env / локал `.env`-д. Frontend, repo, чатад хэзээ ч бүү тавь.**
5. **Та:** Vercel → Project → Settings → Environment Variables-д дээрх 3-ыг нэмээд Redeploy.
6. Локалд: `.env`-д мөн адил 3 мөр (gitignored).

Лекцийн материал (PDF): `materials` private bucket-д багш оруулна. Public repo-д PDF commit хийхгүй.
