-- ISMD Hub — Row Level Security (Track 2). Run AFTER schema.sql. Safe to re-run.
-- Frontend uses only the anon/publishable key; everything below is the real access control.
-- Helper functions are SECURITY DEFINER (owner bypasses RLS) so policies don't recurse.

-- ---------- 0. Re-run safety: drop every existing policy in public ----------
do $$
declare p record;
begin
  for p in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- ---------- 1. Helpers ----------
create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.teaches(code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.courses c where c.code = teaches.code and c.teacher_id = auth.uid())
$$;

create or replace function public.in_course(code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.teaches(code)
      or exists (select 1 from public.enrollments e where e.course_code = in_course.code and e.student_id = auth.uid())
$$;

create or replace function public.in_team(tid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.team_members m where m.team_id = tid and m.student_id = auth.uid())
      or exists (select 1 from public.teams t where t.id = tid and public.teaches(t.course_code))
$$;

create or replace function public.in_chat(cid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.chat_members m where m.chat_id = cid and m.user_id = auth.uid())
$$;

create or replace function public.can_see_post(p_scope text, p_target text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_scope
    when 'all' then auth.uid() is not null
    when 'course' then public.in_course(p_target)
    when 'team' then public.in_team(p_target)
    else false
  end or public.is_admin()
$$;

-- Student check-in is accepted only for an open session of a course they are enrolled in,
-- with the current or previous QR token. Students never SELECT the token itself.
create or replace function public.checkin_ok(sid text, tok text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.attendance_sessions s
    join public.enrollments e on e.course_code = s.course_code and e.student_id = auth.uid()
    where s.id = sid and s.open and tok is not null and tok in (s.token, s.prev_token)
  )
$$;

-- ---------- 2. New user → profile, only @ufe.edu.mn ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or lower(new.email) not like '%@ufe.edu.mn' then
    raise exception 'Only @ufe.edu.mn accounts can register';
  end if;
  insert into public.profiles (id, email, full_name)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users may edit their own name/year/phone, but never role, student_code or email (admin only).
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_admin()
     and (new.role is distinct from old.role
          or new.student_code is distinct from old.student_code
          or new.email is distinct from old.email
          or new.id is distinct from old.id) then
    raise exception 'role, student_code and email can only be changed by an admin';
  end if;
  return new;
end $$;

drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before update on public.profiles
  for each row execute function public.guard_profile();

-- ---------- 3. Enable RLS everywhere ----------
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.class_meetings enable row level security;
alter table public.enrollments enable row level security;
alter table public.tasks enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_tasks enable row level security;
alter table public.chats enable row level security;
alter table public.chat_members enable row level security;
alter table public.messages enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.reports enable row level security;
alter table public.notifications enable row level security;

-- New Supabase projects do not auto-grant API privileges on these tables (found on the real project).
-- authenticated gets table privileges; RLS below decides which rows. anon gets nothing: no access without login.
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on all tables in schema public from anon;

-- ---------- 4. Policies ----------
-- profiles: any logged-in user sees the directory (incl. email/phone); edit own row; admin edits all.
-- No INSERT policy: rows are created only by handle_new_user().
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));

-- courses / schedule: read for all logged-in users; write admin only.
create policy courses_read on public.courses for select to authenticated using (true);
create policy courses_admin on public.courses for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy meetings_read on public.class_meetings for select to authenticated using (true);
create policy meetings_admin on public.class_meetings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- enrollments: student sees own; course teacher and admin see/manage.
create policy enroll_read on public.enrollments for select to authenticated
  using (student_id = (select auth.uid()) or public.teaches(course_code) or (select public.is_admin()));
create policy enroll_write on public.enrollments for all to authenticated
  using (public.teaches(course_code) or (select public.is_admin()))
  with check (public.teaches(course_code) or (select public.is_admin()));

-- tasks: course members read; course teacher / admin write.
create policy tasks_read on public.tasks for select to authenticated
  using (public.in_course(course_code) or (select public.is_admin()));
create policy tasks_write on public.tasks for all to authenticated
  using (public.teaches(course_code) or (select public.is_admin()))
  with check (public.teaches(course_code) or (select public.is_admin()));

-- attendance_sessions: only the teacher who owns it (and admin read). Students: no access (token stays secret).
create policy att_sess_teacher on public.attendance_sessions for all to authenticated
  using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()) and public.teaches(course_code));
create policy att_sess_admin_read on public.attendance_sessions for select to authenticated
  using ((select public.is_admin()));

-- attendance_records: student inserts/reads only own (valid token required); session teacher reads/deletes.
create policy att_rec_student_insert on public.attendance_records for insert to authenticated
  with check (student_id = (select auth.uid()) and public.checkin_ok(session_id, token));
create policy att_rec_read on public.attendance_records for select to authenticated
  using (
    student_id = (select auth.uid())
    or exists (select 1 from public.attendance_sessions s where s.id = session_id and s.teacher_id = (select auth.uid()))
    or (select public.is_admin())
  );
create policy att_rec_teacher_delete on public.attendance_records for delete to authenticated
  using (exists (select 1 from public.attendance_sessions s where s.id = session_id and s.teacher_id = (select auth.uid())));

-- teams: members + course teacher read; course teacher writes.
create policy teams_read on public.teams for select to authenticated
  using (public.in_team(id) or (select public.is_admin()));
create policy teams_write on public.teams for all to authenticated
  using (public.teaches(course_code)) with check (public.teaches(course_code));

create policy team_members_read on public.team_members for select to authenticated
  using (public.in_team(team_id) or (select public.is_admin()));
create policy team_members_write on public.team_members for all to authenticated
  using (exists (select 1 from public.teams t where t.id = team_id and public.teaches(t.course_code)))
  with check (exists (select 1 from public.teams t where t.id = team_id and public.teaches(t.course_code)));

-- team_tasks: any team member (or course teacher) reads and writes.
create policy team_tasks_all on public.team_tasks for all to authenticated
  using (public.in_team(team_id)) with check (public.in_team(team_id));

-- chats: only members read. Creator manages membership. Only teachers/admin create chats.
create policy chats_read on public.chats for select to authenticated
  using (public.in_chat(id) or created_by = (select auth.uid()));
create policy chats_create on public.chats for insert to authenticated
  with check (created_by = (select auth.uid()) and (select public.my_role()) in ('teacher', 'admin'));
create policy chats_update on public.chats for update to authenticated
  using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));

create policy chat_members_read on public.chat_members for select to authenticated
  using (public.in_chat(chat_id));
create policy chat_members_add on public.chat_members for insert to authenticated
  with check (exists (select 1 from public.chats c where c.id = chat_id and c.created_by = (select auth.uid())));
create policy chat_members_remove on public.chat_members for delete to authenticated
  using (user_id = (select auth.uid())
         or exists (select 1 from public.chats c where c.id = chat_id and c.created_by = (select auth.uid())));
create policy chat_members_mark_read on public.chat_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- messages: only chat members read; only members send, as themselves. No edit/delete.
create policy messages_read on public.messages for select to authenticated
  using (public.in_chat(chat_id));
create policy messages_send on public.messages for insert to authenticated
  with check (user_id = (select auth.uid()) and public.in_chat(chat_id));

-- posts: visibility by scope; author must be able to see the scope they post into.
create policy posts_read on public.posts for select to authenticated
  using (public.can_see_post(scope, target));
create policy posts_create on public.posts for insert to authenticated
  with check (author_id = (select auth.uid()) and public.can_see_post(scope, target)
              and (kind = 'post' or (select public.my_role()) in ('teacher', 'admin')));
create policy posts_delete on public.posts for delete to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()));

create policy likes_read on public.post_likes for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and public.can_see_post(p.scope, p.target)));
create policy likes_own on public.post_likes for insert to authenticated
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.posts p where p.id = post_id and public.can_see_post(p.scope, p.target)));
create policy likes_unlike on public.post_likes for delete to authenticated
  using (user_id = (select auth.uid()));

-- reports: draft visible only to the course teacher; student sees own ONLY when approved.
create policy reports_teacher on public.reports for all to authenticated
  using (public.teaches(course_code)) with check (public.teaches(course_code));
create policy reports_student on public.reports for select to authenticated
  using (student_id = (select auth.uid()) and status = 'approved');
create policy reports_admin_read on public.reports for select to authenticated
  using ((select public.is_admin()));

-- notifications: own only. Sender must be self.
-- shortcut: any logged-in user can notify any user (spam risk); move to DB triggers when sync is live.
create policy notif_read on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notif_mark on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notif_send on public.notifications for insert to authenticated
  with check (sender_id = (select auth.uid()));

-- ---------- 5. Storage: private chat-images bucket, path <chat_id>/<file> ----------
insert into storage.buckets (id, name, public) values ('chat-images', 'chat-images', false)
  on conflict (id) do update set public = false;

drop policy if exists chat_images_read on storage.objects;
drop policy if exists chat_images_upload on storage.objects;
create policy chat_images_read on storage.objects for select to authenticated
  using (bucket_id = 'chat-images' and public.in_chat((storage.foldername(name))[1]));
create policy chat_images_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-images' and public.in_chat((storage.foldername(name))[1]));

-- ---------- 6. Realtime: publish posts (RLS still filters what each client receives) ----------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'posts') then
    alter publication supabase_realtime add table public.posts;
  end if;
end $$;
