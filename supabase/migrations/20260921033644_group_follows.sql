create table public.space_follows (
  user_id uuid not null references auth.users(id) on delete cascade,
  space_id uuid not null references public.spaces(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, space_id)
);

alter table public.space_follows enable row level security;
revoke all on public.space_follows from public, anon, authenticated;
grant select, insert, delete on public.space_follows to authenticated;

create policy space_follows_read on public.space_follows for select to authenticated
  using (user_id = (select auth.uid()) and private.has_tier('free'));

create policy space_follows_insert on public.space_follows for insert to authenticated
  with check (
    user_id = (select auth.uid()) and private.has_tier('free') and
    exists (select 1 from public.spaces where id = space_id)
  );

create policy space_follows_delete on public.space_follows for delete to authenticated
  using (user_id = (select auth.uid()) and private.has_tier('free'));

create index space_follows_space_id_idx on public.space_follows(space_id);
