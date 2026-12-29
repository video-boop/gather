create table public.community_settings (
 id boolean primary key default true check (id),
 community_name text not null default 'Gather Community' check (length(trim(community_name)) between 1 and 100),
 tagline text not null default 'A home for your community.' check (length(tagline)<=250),
 welcome_text text not null default '' check (length(welcome_text)<=5000),
 guidelines text not null default '' check (length(guidelines)<=20000),
 contact_email text not null default '' check (length(contact_email)<=254),
 logo_url text not null default '' check (length(logo_url)<=2048)
);
insert into public.community_settings(id) values(true);
alter table public.community_settings enable row level security;
revoke all on public.community_settings from public,anon,authenticated;
grant select on public.community_settings to anon,authenticated;
create policy settings_public_read on public.community_settings for select to anon,authenticated using(true);
grant all on public.community_settings to service_role;
