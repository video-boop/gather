create table public.lesson_quizzes (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null unique references public.course_lessons(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  passing_score smallint not null default 80 check (passing_score between 1 and 100),
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) between 1 and 20),
  published boolean not null default false,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.lesson_quizzes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  score_percent smallint not null check (score_percent between 0 and 100),
  passed boolean not null,
  submitted_at timestamptz not null default now()
);

create index quiz_attempts_user_quiz_idx on public.quiz_attempts(user_id, quiz_id, submitted_at desc);

create table public.learning_paths (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  description text not null default '' check (char_length(description) <= 10000),
  published boolean not null default false,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index learning_paths_organization_idx on public.learning_paths(organization_id, created_at);

create table public.learning_path_courses (
  path_id uuid not null references public.learning_paths(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  sort_order integer not null default 0 check (sort_order between 0 and 10000),
  primary key (path_id, course_id)
);

create index learning_path_courses_course_idx on public.learning_path_courses(course_id);

create table public.training_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  path_id uuid not null references public.learning_paths(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  assigned_by uuid not null references auth.users(id) on delete restrict,
  due_at timestamptz,
  assigned_at timestamptz not null default now(),
  unique (path_id, user_id)
);

create index training_assignments_org_user_idx on public.training_assignments(organization_id, user_id, assigned_at desc);

alter table public.lesson_quizzes enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.learning_paths enable row level security;
alter table public.learning_path_courses enable row level security;
alter table public.training_assignments enable row level security;

revoke all on public.lesson_quizzes, public.quiz_attempts, public.learning_paths, public.learning_path_courses, public.training_assignments from public, anon, authenticated;
grant all on public.lesson_quizzes, public.quiz_attempts, public.learning_paths, public.learning_path_courses, public.training_assignments to service_role;

create policy lesson_quizzes_service_only on public.lesson_quizzes for all to service_role using (true) with check (true);
create policy quiz_attempts_service_only on public.quiz_attempts for all to service_role using (true) with check (true);
create policy learning_paths_service_only on public.learning_paths for all to service_role using (true) with check (true);
create policy learning_path_courses_service_only on public.learning_path_courses for all to service_role using (true) with check (true);
create policy training_assignments_service_only on public.training_assignments for all to service_role using (true) with check (true);

notify pgrst, 'reload schema';
