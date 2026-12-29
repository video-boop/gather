alter table public.community_settings
  add column platform_name text not null default 'Gather'
    check (char_length(trim(platform_name)) between 1 and 100),
  add column platform_url text not null default ''
    check (platform_url = '' or (char_length(platform_url) <= 2048 and platform_url ~* '^https://')),
  add column show_platform_attribution boolean not null default true;

update public.community_settings
set platform_name = 'Gather', show_platform_attribution = true
where id = true;

notify pgrst, 'reload schema';
