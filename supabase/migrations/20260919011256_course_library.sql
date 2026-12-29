-- Requires the preceding community security migration.
create table public.courses (
 id uuid primary key default gen_random_uuid(),
 title text not null check (length(title) between 1 and 200),
 description text not null default '',
 min_tier text not null default 'training' check (min_tier in ('free','community','training','mentorship')),
 published boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.course_lessons (
 id uuid primary key default gen_random_uuid(),
 course_id uuid not null references public.courses(id) on delete cascade,
 title text not null check (length(title) between 1 and 200),
 module_name text not null default 'Getting started',
 description text not null default '',
 video_url text not null check (video_url ~ '^https://'),
 sort_order integer not null default 0,
 published boolean not null default false
);
create index course_lessons_course_order on public.course_lessons(course_id, sort_order);
create table public.lesson_progress (
 user_id uuid not null references auth.users(id) on delete cascade,
 lesson_id uuid not null references public.course_lessons(id) on delete cascade,
 completed_at timestamptz not null default now(),
 primary key (user_id, lesson_id)
);
create index lesson_progress_lesson on public.lesson_progress(lesson_id);
alter table public.courses enable row level security;
alter table public.course_lessons enable row level security;
alter table public.lesson_progress enable row level security;
revoke all on public.courses, public.course_lessons, public.lesson_progress from public, anon, authenticated;
grant all on public.courses, public.course_lessons, public.lesson_progress to service_role;
grant select on public.courses, public.course_lessons, public.lesson_progress to authenticated;
grant insert (user_id,lesson_id) on public.lesson_progress to authenticated;
grant delete on public.lesson_progress to authenticated;
create policy courses_read on public.courses for select to authenticated using (published and private.has_tier(min_tier));
create policy lessons_read on public.course_lessons for select to authenticated using (published and exists (select 1 from public.courses c where c.id = course_id));
create policy progress_read on public.lesson_progress for select to authenticated using (user_id = (select auth.uid()) and exists (select 1 from public.course_lessons l where l.id = lesson_id));
create policy progress_insert on public.lesson_progress for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.course_lessons l where l.id = lesson_id));
create policy progress_delete on public.lesson_progress for delete to authenticated using (user_id = (select auth.uid()) and exists (select 1 from public.course_lessons l where l.id = lesson_id));
