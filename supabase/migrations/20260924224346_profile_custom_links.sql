alter table public.profiles add column custom_links jsonb not null default '[]'::jsonb
  constraint profile_custom_links_array check (
    jsonb_typeof(custom_links) = 'array' and octet_length(custom_links::text) <= 100000
  );
grant update (custom_links) on public.profiles to authenticated;
notify pgrst, 'reload schema';
