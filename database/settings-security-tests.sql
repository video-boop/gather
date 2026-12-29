-- Always run in a transaction and roll back.
create function pg_temp.settings_denied(q text) returns void language plpgsql as $$ begin begin execute q; exception when insufficient_privilege then return; end; raise exception 'Expected permission denial'; end $$;
set local role anon;
select community_name from public.community_settings;
select feature_flags from public.community_settings;
select pg_temp.settings_denied('update public.community_settings set community_name=''tampered''');
select pg_temp.settings_denied('update public.community_settings set feature_flags=''{}''::jsonb');
set local role authenticated;
select pg_temp.settings_denied('update public.community_settings set community_name=''tampered''');
select pg_temp.settings_denied('delete from public.community_settings');
reset role;
set local role service_role;
update public.community_settings set welcome_text='Temporary test';
reset role;
select 'Settings security tests passed' as result;
