-- Run inside a transaction and ALWAYS roll back. Fixtures never become real accounts.
create function pg_temp.assert_true(ok boolean, label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAILED: %', label; end if; end $$;
create function pg_temp.expect_denied(statement text) returns void language plpgsql as $$
begin
  begin execute statement;
  exception when insufficient_privilege then return; end;
  raise exception 'Expected permission denial: %', statement;
end $$;
select set_config('test.free_user',gen_random_uuid()::text,true);
select set_config('test.paid_user',gen_random_uuid()::text,true);
select set_config('test.suspended_user',gen_random_uuid()::text,true);
select set_config('test.admin_user',gen_random_uuid()::text,true);
select set_config('test.free_space',gen_random_uuid()::text,true);
select set_config('test.paid_space',gen_random_uuid()::text,true);
select set_config('test.training_space',gen_random_uuid()::text,true);
select set_config('test.mentorship_space',gen_random_uuid()::text,true);
select set_config('test.paid_post',gen_random_uuid()::text,true);
select set_config('test.free_post',gen_random_uuid()::text,true);
select set_config('test.paid_comment',gen_random_uuid()::text,true);
select set_config('test.event',gen_random_uuid()::text,true);
select set_config('test.replay',gen_random_uuid()::text,true);
insert into auth.users(id,email,raw_user_meta_data)
select current_setting('test.'||kind)::uuid, current_setting('test.'||kind)||'@example.invalid','{}'::jsonb
from unnest(array['free_user','paid_user','suspended_user','admin_user']) kind;
update public.memberships set tier='community' where user_id=current_setting('test.paid_user')::uuid;
update public.memberships set tier='mentorship',status='suspended' where user_id=current_setting('test.suspended_user')::uuid;
update public.profiles set is_admin=true where id=current_setting('test.admin_user')::uuid;
insert into public.spaces(id,name,slug,min_tier,is_active)
select current_setting('test.'||kind||'_space')::uuid,'Security test',current_setting('test.'||kind||'_space'),tier,true
from (values ('free','free'),('paid','community'),('training','training'),('mentorship','mentorship')) x(kind,tier);
insert into public.posts(id,author_id,space_id,body,post_type) values
(current_setting('test.paid_post')::uuid,current_setting('test.paid_user')::uuid,current_setting('test.paid_space')::uuid,'Protected fixture','post'),
(current_setting('test.free_post')::uuid,current_setting('test.paid_user')::uuid,current_setting('test.free_space')::uuid,'Public fixture','post');
insert into public.comments(id,author_id,post_id,body) values
(current_setting('test.paid_comment')::uuid,current_setting('test.paid_user')::uuid,current_setting('test.paid_post')::uuid,'Protected comment');
insert into public.events(id,title,scheduled_at,is_free,min_tier,status,replay_expires_at) values
(current_setting('test.event')::uuid,'Paid fixture',now()+interval '1 day',false,'community','upcoming',null),
(current_setting('test.replay')::uuid,'Expired fixture',now()-interval '2 days',true,'free','ended',now()-interval '1 day');
insert into storage.objects(bucket_id,name) values ('banners',current_setting('test.paid_user')||'/banner.png');
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.free_user'),true);
select pg_temp.assert_true((select count(*)=1 from public.profiles where id=current_setting('test.free_user')::uuid),'profiles readable without recursion');
update public.profiles set first_name='Updated' where id=current_setting('test.free_user')::uuid;
select pg_temp.assert_true((select first_name='Updated' from public.profiles where id=current_setting('test.free_user')::uuid),'own profile can be edited');
select pg_temp.expect_denied('update public.profiles set is_admin=true where id=auth.uid()');
select pg_temp.expect_denied('insert into public.profiles(id,is_admin) values (auth.uid(),true) on conflict(id) do update set is_admin=true');
select pg_temp.expect_denied('update public.memberships set tier=''mentorship'' where user_id=auth.uid()');
select pg_temp.expect_denied('update public.memberships set stripe_customer_id=''cus_fake'' where user_id=auth.uid()');
select pg_temp.expect_denied('insert into public.memberships(user_id,tier) values(auth.uid(),''mentorship'')');
select pg_temp.assert_true((select count(*)=1 from public.spaces where id=current_setting('test.free_space')::uuid),'free space readable');
select pg_temp.assert_true((select count(*)=0 from public.spaces where id=current_setting('test.paid_space')::uuid),'paid space hidden from free');
select pg_temp.assert_true((select count(*)=0 from public.posts where id=current_setting('test.paid_post')::uuid),'paid post hidden from free');
select pg_temp.assert_true((select count(*)=0 from public.comments where id=current_setting('test.paid_comment')::uuid),'paid comments hidden from free');
select pg_temp.assert_true((select count(*)=0 from public.events where id in (current_setting('test.event')::uuid,current_setting('test.replay')::uuid)),'paid events and expired free replays hidden');
select pg_temp.expect_denied(format('insert into public.posts(author_id,space_id,body) values(auth.uid(),%L,''forbidden'')',current_setting('test.paid_space')));
select pg_temp.expect_denied(format('insert into public.comments(author_id,post_id,body) values(auth.uid(),%L,''forbidden'')',current_setting('test.paid_post')));
select pg_temp.expect_denied(format('insert into public.reactions(user_id,post_id,reaction_type) values(auth.uid(),%L,''like'')',current_setting('test.paid_post')));
select pg_temp.expect_denied(format('insert into public.event_registrations(user_id,event_id) values(auth.uid(),%L)',current_setting('test.event')));
select pg_temp.expect_denied(format('insert into storage.objects(bucket_id,name) values(''banners'',%L)',current_setting('test.paid_user')||'/new.png'));
select pg_temp.expect_denied('insert into storage.objects(bucket_id,name) values(''banners'',''spaces/security-test/banner.png'')');
with changed as (update storage.objects set metadata='{"tampered":true}' where bucket_id='banners' and name=current_setting('test.paid_user')||'/banner.png' returning id)
select pg_temp.assert_true((select count(*)=0 from changed),'cannot overwrite another banner');
insert into storage.objects(bucket_id,name) values('banners',current_setting('test.free_user')||'/banner.png');
update storage.objects set metadata='{"own":true}' where bucket_id='banners' and name=current_setting('test.free_user')||'/banner.png';
select pg_temp.assert_true((select metadata->>'own'='true' from storage.objects where bucket_id='banners' and name=current_setting('test.free_user')||'/banner.png'),'can replace own banner');
insert into public.reactions(user_id,post_id,reaction_type) values(auth.uid(),current_setting('test.free_post')::uuid,'like');
select pg_temp.assert_true((select reaction_count=1 from public.posts where id=current_setting('test.free_post')::uuid),'reaction counts update other authors posts');
delete from public.reactions where user_id=auth.uid() and post_id=current_setting('test.free_post')::uuid;
select pg_temp.assert_true((select reaction_count=0 from public.posts where id=current_setting('test.free_post')::uuid),'reaction removal decrements count');
select set_config('request.jwt.claim.sub',current_setting('test.paid_user'),true);
select pg_temp.assert_true((select count(*)=1 from public.posts where id=current_setting('test.paid_post')::uuid),'paid member sees paid posts');
select pg_temp.assert_true((select count(*)=0 from public.spaces where id=current_setting('test.training_space')::uuid),'community member cannot access training');
select pg_temp.assert_true((select count(*)=1 from public.events where id=current_setting('test.replay')::uuid),'paid member retains replay access');
insert into public.event_registrations(user_id,event_id) values(auth.uid(),current_setting('test.event')::uuid);
select set_config('request.jwt.claim.sub',current_setting('test.suspended_user'),true);
select pg_temp.assert_true((select count(*)=0 from public.posts),'suspended member sees no posts');
select pg_temp.assert_true((select count(*)=0 from public.profiles),'suspended member sees no profiles');
select pg_temp.expect_denied(format('insert into public.posts(author_id,space_id,body) values(auth.uid(),%L,''forbidden'')',current_setting('test.free_space')));
select set_config('request.jwt.claim.sub',current_setting('test.admin_user'),true);
insert into storage.objects(bucket_id,name) values('banners','spaces/security-test/banner.png');
reset role;
update public.memberships set tier='training' where user_id=current_setting('test.paid_user')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.paid_user'),true);
select pg_temp.assert_true((select count(*)=1 from public.spaces where id=current_setting('test.training_space')::uuid),'training access works');
select pg_temp.assert_true((select count(*)=0 from public.spaces where id=current_setting('test.mentorship_space')::uuid),'training cannot access mentorship');
reset role;
update public.memberships set tier='mentorship',current_period_end=now()-interval '1 day' where user_id=current_setting('test.paid_user')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.paid_user'),true);
select pg_temp.assert_true((select count(*)=0 from public.spaces where id=current_setting('test.mentorship_space')::uuid),'expired membership loses paid access');
set local role anon;
select pg_temp.expect_denied('select id from public.profiles');
select pg_temp.expect_denied('select id from public.posts');
reset role;
select 'Security regression checks passed; roll back this transaction.' as result;
