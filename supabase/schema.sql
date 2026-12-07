-- ISMD Hub — Supabase schema (Track 2). Run FIRST, then rls.sql.
-- Ids are text (client-generated like store.js uid(), or gen_random_uuid()) so the sync layer can map 1:1.
-- No grades table on purpose: grades live in infosys and are never stored here.

create extension if not exists pgcrypto;

-- ---------- People ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  student_code text unique,
  full_name text not null default '',
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  year smallint check (year between 1 and 6),
  phone text,
  created_at timestamptz not null default now()
);

-- ---------- Courses / schedule ----------
create table if not exists public.courses (
  code text primary key,                       -- e.g. ISM301
  title text not null default '',
  teacher_id uuid references public.profiles (id) on delete set null
);

create table if not exists public.class_meetings (
  id text primary key default gen_random_uuid()::text,
  course_code text not null references public.courses (code) on delete cascade,
  day smallint not null check (day between 0 and 6),        -- 0 = Monday (same as js/data.js)
  period smallint not null check (period between 1 and 12),
  room text,
  teacher_id uuid references public.profiles (id) on delete set null
);
create index if not exists class_meetings_course_idx on public.class_meetings (course_code);
create index if not exists class_meetings_slot_idx on public.class_meetings (day, period);

create table if not exists public.enrollments (
  course_code text not null references public.courses (code) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  primary key (course_code, student_id)
);
create index if not exists enrollments_student_idx on public.enrollments (student_id);

create table if not exists public.tasks (
  id text primary key default gen_random_uuid()::text,
  course_code text not null references public.courses (code) on delete cascade,
  title text not null,
  type text not null default 'assignment' check (type in ('assignment', 'exam', 'grade')),
  due timestamptz,
  source text
);
create index if not exists tasks_course_idx on public.tasks (course_code);

-- ---------- Attendance ----------
create table if not exists public.attendance_sessions (
  id text primary key default gen_random_uuid()::text,
  course_code text not null references public.courses (code) on delete cascade,
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  open boolean not null default true,
  token text,                                  -- current QR token (never readable by students, see rls.sql)
  prev_token text,
  token_at timestamptz,
  lat double precision,
  lng double precision,
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists attendance_sessions_course_idx on public.attendance_sessions (course_code);

create table if not exists public.attendance_records (
  session_id text not null references public.attendance_sessions (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  token text not null,                         -- token the student submitted; checked by RLS
  geo_status text,
  at timestamptz not null default now(),
  primary key (session_id, student_id)
);
create index if not exists attendance_records_student_idx on public.attendance_records (student_id);

-- ---------- Teams ----------
create table if not exists public.teams (
  id text primary key default gen_random_uuid()::text,
  course_code text not null references public.courses (code) on delete cascade,
  name text not null,
  topic text,
  created_by uuid references public.profiles (id) on delete set null
);
create index if not exists teams_course_idx on public.teams (course_code);

create table if not exists public.team_members (
  id text primary key default gen_random_uuid()::text,
  team_id text not null references public.teams (id) on delete cascade,
  student_id uuid references public.profiles (id) on delete cascade,  -- null = name from Excel not matched yet
  name text not null,
  status text not null default 'ok' check (status in ('ok', 'pending')),
  unique (team_id, student_id)
);
create index if not exists team_members_student_idx on public.team_members (student_id);

create table if not exists public.team_tasks (
  id text primary key default gen_random_uuid()::text,
  team_id text not null references public.teams (id) on delete cascade,
  title text not null,
  assignee uuid references public.profiles (id) on delete set null,
  done boolean not null default false
);
create index if not exists team_tasks_team_idx on public.team_tasks (team_id);

-- ---------- Chat ----------
create table if not exists public.chats (
  id text primary key default gen_random_uuid()::text,
  title text not null,
  team_id text references public.teams (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade
);

create table if not exists public.chat_members (
  chat_id text not null references public.chats (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz,
  primary key (chat_id, user_id)
);
create index if not exists chat_members_user_idx on public.chat_members (user_id);

create table if not exists public.messages (
  id text primary key default gen_random_uuid()::text,
  chat_id text not null references public.chats (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  text text not null default '',
  img_path text,                               -- path in private bucket chat-images: <chat_id>/<file>
  created_at timestamptz not null default now(),
  check (length(text) > 0 or img_path is not null)
);
create index if not exists messages_chat_idx on public.messages (chat_id, created_at);

-- ---------- Feed ----------
create table if not exists public.posts (
  id text primary key default gen_random_uuid()::text,
  author_id uuid not null references public.profiles (id) on delete cascade,
  scope text not null check (scope in ('all', 'course', 'team')),
  target text,                                 -- course code or team id
  kind text not null default 'post' check (kind in ('post', 'notice', 'grade')),  -- grade = "grades posted in infosys" notice, never a grade value
  text text not null check (length(text) > 0),
  created_at timestamptz not null default now(),
  check ((scope = 'all') = (target is null))
);
create index if not exists posts_scope_idx on public.posts (scope, target, created_at desc);

create table if not exists public.post_likes (
  post_id text not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (post_id, user_id)
);

-- ---------- AI development reports (no grades) ----------
create table if not exists public.reports (
  id text primary key default gen_random_uuid()::text,
  course_code text not null references public.courses (code) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  teacher_id uuid references public.profiles (id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'approved')),
  activity smallint check (activity between 1 and 5),
  teamwork smallint check (teamwork between 1 and 5),
  responsibility smallint check (responsibility between 1 and 5),
  note text,
  body text,                                   -- AI or fallback draft text
  source text,                                 -- 'ai' | 'fallback'
  updated_at timestamptz not null default now(),
  approved_at timestamptz,
  unique (course_code, student_id)
);

-- ---------- Notifications ----------
create table if not exists public.notifications (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null references public.profiles (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null,
  text text not null,
  href text not null default 'home',
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, read, created_at desc);
