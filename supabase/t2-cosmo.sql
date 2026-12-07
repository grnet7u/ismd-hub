-- ISMD Hub — server-side extras for /api/qr (api/_kv.js) and /api/materials. Run AFTER schema.sql and rls.sql.
-- These are accessed only by the server with SUPABASE_SERVICE_ROLE_KEY (bypasses RLS). Safe to re-run.

-- QR attendance KV store. RLS on with NO policies = only service role can touch it.
create table if not exists public.kv_store (
  k text not null,
  f text not null default '',
  v text not null,
  primary key (k, f)
);
alter table public.kv_store enable row level security;
revoke all on public.kv_store from anon, authenticated;

-- Lecture materials (PDF in private bucket 'materials', path <course_code>/<file>.pdf).
create table if not exists public.course_materials (
  id bigserial primary key,
  course_code text not null references public.courses (code) on delete cascade,
  n int,
  title text not null,
  storage_path text not null,
  pages int,
  text_content text
);
create index if not exists course_materials_course_idx on public.course_materials (course_code, n);
alter table public.course_materials enable row level security;
drop policy if exists mat_read on public.course_materials;
create policy mat_read on public.course_materials for select to authenticated
  using (public.in_course(course_code) or public.is_admin());

insert into storage.buckets (id, name, public) values ('materials', 'materials', false)
  on conflict (id) do update set public = false;
drop policy if exists materials_read on storage.objects;
drop policy if exists materials_teacher_upload on storage.objects;
create policy materials_read on storage.objects for select to authenticated
  using (bucket_id = 'materials' and (public.in_course((storage.foldername(name))[1]) or public.is_admin()));
create policy materials_teacher_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and public.teaches((storage.foldername(name))[1]));

-- API privileges (new Supabase projects don't auto-grant). kv_store stays service-role only.
grant all on public.kv_store, public.course_materials to service_role;
grant usage, select on sequence public.course_materials_id_seq to service_role;
grant select on public.course_materials to authenticated;
