-- ISMD Hub · Supabase схем + RLS (Track 2)
-- Supabase → SQL Editor → энэ файлыг бүтнээр нь ажиллуулна. Дахин ажиллуулж болно (if not exists).
-- ЖИЧ: оюутны дүнгийн хүснэгт ЗОРИУДААР байхгүй (дүн infosys-д). Туршаагүй: энэ файлыг бодит Supabase төсөл дээр
-- хараахан ажиллуулж шалгаагүй — эхний ажиллуулалтын алдааг Track 2 засна.

create extension if not exists pgcrypto;

-- ---------- Хэрэглэгч ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  student_code text unique,
  full_name text not null,
  username text unique,
  role text not null default 'student' check (role in ('student','teacher','admin')),
  year int,
  avatar_path text,
  bio text default '',
  links text[] default '{}',
  skills text[] default '{}',
  created_at timestamptz not null default now()
);

-- хэрэглэгч өөрийн role-ийг өөрчлөх эрхгүй (админ л)
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;
create or replace function public.is_teacher() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role in ('teacher','admin')) $$;

-- ---------- Хичээл ----------
create table if not exists public.courses (code text primary key, title text not null);
create table if not exists public.class_meetings (
  id bigserial primary key, course_code text references courses(code) on delete cascade,
  day int check (day between 0 and 6), period int, room text, teacher_id uuid references profiles(id)
);
create table if not exists public.enrollments (
  course_code text references courses(code) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  primary key (course_code, user_id)
);
create table if not exists public.course_materials (
  id bigserial primary key, course_code text references courses(code) on delete cascade,
  n int, title text not null, storage_path text not null, pages int, text_content text
);

-- ---------- Ирц (QR) ----------
create table if not exists public.attendance_sessions (
  id text primary key, course_code text, title text, teacher_id uuid references profiles(id),
  lat double precision, lng double precision, radius_m int default 150,
  created_at timestamptz default now(), closed_at timestamptz
);
create table if not exists public.attendance_records (
  session_id text references attendance_sessions(id) on delete cascade,
  student_code text not null, user_id uuid references profiles(id),
  name text, source text default 'qr', distance_m int, device_id text,
  at timestamptz not null default now(),
  primary key (session_id, student_code)
);
create unique index if not exists attendance_records_device on attendance_records(session_id, device_id) where device_id is not null;

-- серверийн KV (api/_kv.js: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY) — зөвхөн service role хандана
create table if not exists public.kv_store (k text not null, f text not null default '', v text not null, primary key (k, f));

-- ---------- Нүүр (пост), Зар ----------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(), author_id uuid not null references profiles(id) on delete cascade,
  scope text not null default 'all' check (scope in ('all','course','team')), target text,
  body text default '', image_paths text[] default '{}', created_at timestamptz default now()
);
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(), post_id uuid references posts(id) on delete cascade,
  author_id uuid references profiles(id) on delete cascade, body text not null, created_at timestamptz default now()
);
create table if not exists public.post_likes (post_id uuid references posts(id) on delete cascade, user_id uuid references profiles(id) on delete cascade, primary key (post_id, user_id));
create table if not exists public.post_saves (post_id uuid references posts(id) on delete cascade, user_id uuid references profiles(id) on delete cascade, primary key (post_id, user_id));
create table if not exists public.ads (
  id uuid primary key default gen_random_uuid(), author_id uuid not null references profiles(id) on delete cascade,
  title text not null, body text not null,
  category text not null check (category in ('lessons','services','jobs','sale','housing','events','other')),
  price text, location text, contact text, image_paths text[] default '{}', created_at timestamptz default now()
);

-- ---------- Чат ----------
create table if not exists public.chats (id text primary key, title text, is_dm boolean default false, team_id text, created_at timestamptz default now());
create table if not exists public.chat_members (chat_id text references chats(id) on delete cascade, user_id uuid references profiles(id) on delete cascade, last_read_at timestamptz default now(), primary key (chat_id, user_id));
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(), chat_id text references chats(id) on delete cascade,
  sender_id uuid references profiles(id) on delete cascade, body text default '', img_path text, created_at timestamptz default now()
);
create table if not exists public.message_reactions (
  message_id uuid references messages(id) on delete cascade, user_id uuid references profiles(id) on delete cascade,
  kind text check (kind in ('fire','ice','heart','laugh')), primary key (message_id, user_id)
);

-- ---------- Баг, тайлан, мэдэгдэл ----------
create table if not exists public.teams (id text primary key, course_code text, name text, topic text, chat_id text references chats(id));
create table if not exists public.team_members (team_id text references teams(id) on delete cascade, user_id uuid references profiles(id) on delete cascade, primary key (team_id, user_id));
create table if not exists public.team_tasks (id uuid primary key default gen_random_uuid(), team_id text references teams(id) on delete cascade, title text, assignee uuid references profiles(id), done boolean default false);
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(), course_code text, student_id uuid references profiles(id) on delete cascade,
  teacher_id uuid references profiles(id), body text, status text default 'draft' check (status in ('draft','approved')), updated_at timestamptz default now()
);
create table if not exists public.notifications (id uuid primary key default gen_random_uuid(), user_id uuid references profiles(id) on delete cascade, body text, href text, read boolean default false, created_at timestamptz default now());

-- ========== RLS ==========
do $$ declare t text; begin
  foreach t in array array['profiles','courses','class_meetings','enrollments','course_materials','attendance_sessions','attendance_records','kv_store',
    'posts','post_comments','post_likes','post_saves','ads','chats','chat_members','messages','message_reactions','teams','team_members','team_tasks','reports','notifications']
  loop execute format('alter table public.%I enable row level security', t); end loop;
end $$;
-- kv_store: бодлогогүй = зөвхөн service role (сервер)

create or replace function public.is_chat_member(c text) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from chat_members where chat_id = c and user_id = auth.uid()) $$;
create or replace function public.is_team_member(t text) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from team_members where team_id = t and user_id = auth.uid()) $$;
create or replace function public.is_enrolled(c text) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from enrollments where course_code = c and user_id = auth.uid()) $$;

drop policy if exists p_profiles_read on profiles;      create policy p_profiles_read on profiles for select to authenticated using (true);
drop policy if exists p_profiles_self on profiles;      create policy p_profiles_self on profiles for update to authenticated using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from profiles where id = auth.uid()));   -- role-оо өөрчлөхгүй
drop policy if exists p_profiles_ins on profiles;       create policy p_profiles_ins on profiles for insert to authenticated with check (id = auth.uid() and role = 'student');
drop policy if exists p_profiles_admin on profiles;     create policy p_profiles_admin on profiles for all to authenticated using (is_admin()) with check (is_admin());

drop policy if exists p_courses_read on courses;        create policy p_courses_read on courses for select to authenticated using (true);
drop policy if exists p_meet_read on class_meetings;    create policy p_meet_read on class_meetings for select to authenticated using (true);
drop policy if exists p_enr_read on enrollments;        create policy p_enr_read on enrollments for select to authenticated using (user_id = auth.uid() or is_teacher());
drop policy if exists p_mat_read on course_materials;   create policy p_mat_read on course_materials for select to authenticated using (is_enrolled(course_code) or is_teacher());

drop policy if exists p_as_teacher on attendance_sessions; create policy p_as_teacher on attendance_sessions for all to authenticated using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
drop policy if exists p_ar_teacher on attendance_records;  create policy p_ar_teacher on attendance_records for all to authenticated
  using (exists (select 1 from attendance_sessions s where s.id = session_id and s.teacher_id = auth.uid()));
drop policy if exists p_ar_self on attendance_records;     create policy p_ar_self on attendance_records for select to authenticated using (user_id = auth.uid());
-- оюутны бүртгэл (insert) нь /api/qr (service role)-оор токен, байршил шалгагдсаны дараа л хийгдэнэ

drop policy if exists p_posts_read on posts; create policy p_posts_read on posts for select to authenticated using (
  scope = 'all' or (scope = 'course' and is_enrolled(target)) or (scope = 'team' and is_team_member(target)) or author_id = auth.uid());
drop policy if exists p_posts_own on posts;  create policy p_posts_own on posts for all to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
drop policy if exists p_pc_read on post_comments; create policy p_pc_read on post_comments for select to authenticated using (exists (select 1 from posts p where p.id = post_id));
drop policy if exists p_pc_own on post_comments;  create policy p_pc_own on post_comments for all to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
drop policy if exists p_pl_read on post_likes;    create policy p_pl_read on post_likes for select to authenticated using (true);
drop policy if exists p_pl_own on post_likes;     create policy p_pl_own on post_likes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists p_ps_own on post_saves;     create policy p_ps_own on post_saves for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists p_ads_read on ads;          create policy p_ads_read on ads for select to authenticated using (true);
drop policy if exists p_ads_own on ads;           create policy p_ads_own on ads for all to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());

drop policy if exists p_chats_read on chats;      create policy p_chats_read on chats for select to authenticated using (is_chat_member(id));
drop policy if exists p_cm_read on chat_members;  create policy p_cm_read on chat_members for select to authenticated using (is_chat_member(chat_id));
drop policy if exists p_cm_self on chat_members;  create policy p_cm_self on chat_members for update to authenticated using (user_id = auth.uid());
drop policy if exists p_msg_read on messages;     create policy p_msg_read on messages for select to authenticated using (is_chat_member(chat_id));
drop policy if exists p_msg_send on messages;     create policy p_msg_send on messages for insert to authenticated with check (sender_id = auth.uid() and is_chat_member(chat_id));
drop policy if exists p_mr_read on message_reactions; create policy p_mr_read on message_reactions for select to authenticated
  using (exists (select 1 from messages m where m.id = message_id and is_chat_member(m.chat_id)));
drop policy if exists p_mr_own on message_reactions;  create policy p_mr_own on message_reactions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists p_teams_read on teams;      create policy p_teams_read on teams for select to authenticated using (is_team_member(id) or is_teacher());
drop policy if exists p_tm_read on team_members;  create policy p_tm_read on team_members for select to authenticated using (is_team_member(team_id) or is_teacher());
drop policy if exists p_tt_rw on team_tasks;      create policy p_tt_rw on team_tasks for all to authenticated using (is_team_member(team_id) or is_teacher()) with check (is_team_member(team_id) or is_teacher());

drop policy if exists p_rep_teacher on reports;   create policy p_rep_teacher on reports for all to authenticated using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
drop policy if exists p_rep_student on reports;   create policy p_rep_student on reports for select to authenticated using (student_id = auth.uid() and status = 'approved');
drop policy if exists p_notif_own on notifications; create policy p_notif_own on notifications for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Realtime (чат, ирцийн жагсаалт) ----------
do $$ begin
  begin alter publication supabase_realtime add table public.messages; exception when others then null; end;
  begin alter publication supabase_realtime add table public.attendance_records; exception when others then null; end;
end $$;

-- ---------- Storage: зураг (private), лекцийн материал (private) ----------
insert into storage.buckets (id, name, public) values ('images', 'images', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('materials', 'materials', false) on conflict (id) do nothing;
drop policy if exists s_images_read on storage.objects;  create policy s_images_read on storage.objects for select to authenticated using (bucket_id = 'images');
drop policy if exists s_images_own on storage.objects;   create policy s_images_own on storage.objects for insert to authenticated with check (bucket_id = 'images' and owner = auth.uid());
drop policy if exists s_mat_read on storage.objects;     create policy s_mat_read on storage.objects for select to authenticated using (bucket_id = 'materials');
drop policy if exists s_mat_teacher on storage.objects;  create policy s_mat_teacher on storage.objects for insert to authenticated with check (bucket_id = 'materials' and is_teacher());

-- ---------- Эрх (шинэ Supabase төслүүд хүснэгтэд API эрхийг автоматаар өгдөггүй) ----------
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.kv_store from anon, authenticated;
