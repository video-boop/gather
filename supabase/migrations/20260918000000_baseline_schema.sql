-- Baseline schema for Gather.
--
-- The migrations that follow this file are incremental: they assume the original
-- community tables already exist. Those tables were created before migrations were
-- tracked, so this file recreates them for a brand-new database. It was reconstructed
-- from the columns, grants, policies, triggers and functions that the later migrations,
-- the database security checks and the application code rely on.
--
-- Apply migrations in filename order. This file sorts before every existing migration.


-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text,
  last_name text,
  username text,
  bio text,
  role text,
  church_name text,
  location text,
  avatar_url text,
  banner_url text,
  twitter_url text,
  instagram_url text,
  youtube_url text,
  linkedin_url text,
  website_url text,
  church_website_url text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_username_key on public.profiles (lower(username)) where username is not null;

-- ---------------------------------------------------------------------------
-- Memberships (billing and tier state; written only by trusted server code)
-- ---------------------------------------------------------------------------
create table public.memberships (
  id uuid not null default gen_random_uuid() unique,
  user_id uuid primary key references auth.users(id) on delete cascade,
  tier text not null default 'free'
    check (tier in ('free', 'community', 'training', 'mentorship')),
  status text not null default 'active'
    check (status in ('active', 'trialing', 'past_due', 'cancelled', 'canceled', 'unpaid', 'incomplete', 'incomplete_expired', 'paused', 'suspended')),
  billing_cycle text check (billing_cycle is null or billing_cycle in ('monthly', 'annual')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  stripe_price_id text,
  mentorship_application_status text not null default 'none'
    check (mentorship_application_status in ('none', 'pending', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Spaces (groups / rooms)
-- ---------------------------------------------------------------------------
create table public.spaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  banner_url text,
  min_tier text not null default 'free'
    check (min_tier in ('free', 'community', 'training', 'mentorship')),
  is_active boolean not null default true,
  is_regional boolean not null default false,
  sort_order integer default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Posts, comments and reactions
-- ---------------------------------------------------------------------------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  space_id uuid references public.spaces(id) on delete cascade,
  title text,
  body text not null default '',
  post_type text not null default 'post',
  reaction_count integer not null default 0,
  comment_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index posts_space_created_idx on public.posts (space_id, created_at desc);
create index posts_author_idx on public.posts (author_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_comment_id uuid references public.comments(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index comments_post_created_idx on public.comments (post_id, created_at);

create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  reaction_type text not null default 'like',
  created_at timestamptz not null default now(),
  constraint reactions_one_target check ((post_id is null) <> (comment_id is null))
);
create unique index reactions_user_post_key on public.reactions (user_id, post_id, reaction_type) where post_id is not null;
create unique index reactions_user_comment_key on public.reactions (user_id, comment_id, reaction_type) where comment_id is not null;

-- ---------------------------------------------------------------------------
-- Events and registrations
-- ---------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  host_id uuid references public.profiles(id) on delete set null,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 90,
  is_free boolean not null default false,
  min_tier text not null default 'community'
    check (min_tier in ('free', 'community', 'training', 'mentorship')),
  status text not null default 'upcoming'
    check (status in ('upcoming', 'live', 'ended', 'cancelled')),
  replay_url text,
  replay_expires_at timestamptz,
  registration_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index events_scheduled_idx on public.events (scheduled_at);

create table public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null default 'general',
  message text not null default '',
  actor_id uuid references public.profiles(id) on delete set null,
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  event_id uuid references public.events(id) on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);

-- Row-level security is on from the start; the next migration replaces the policies.
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.spaces enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;
alter table public.notifications enable row level security;

-- ---------------------------------------------------------------------------
-- Signup trigger: every new auth user gets a profile and a free membership.
-- The next migration pins its search_path and revokes direct execution.
-- ---------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, first_name, last_name)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'first_name', ''),
    nullif(new.raw_user_meta_data ->> 'last_name', '')
  )
  on conflict (id) do nothing;

  insert into public.memberships (user_id, tier, status)
  values (new.id, 'free', 'active')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Legacy helper kept because the next migration alters it. Reaction counts are
-- maintained by the private.sync_post_counts trigger created in that migration.
create function public.increment_post_reaction()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.post_id is not null then
    update public.posts set reaction_count = coalesce(reaction_count, 0) + 1 where id = new.post_id;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage buckets used by profile and group images.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true), ('banners', 'banners', true)
on conflict (id) do nothing;
-- Public image buckets are readable. PostgreSQL also applies SELECT policies to
-- UPDATE ... WHERE, so owners need to read their own objects to replace them.
create policy community_images_read on storage.objects for select to anon, authenticated
  using (bucket_id in ('avatars', 'banners'));
