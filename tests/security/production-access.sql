-- Run against a test/staging database, or a privileged production connection.
-- All fixtures are synthetic and rolled back; no invitations or emails are sent.
begin;
set local statement_timeout = '10s';

insert into auth.users (id, email, raw_user_meta_data) values
('b8af1d85-d061-4c9c-b503-fb3bc9daaf01','audit-member@example.invalid','{}'),
('b8af1d85-d061-4c9c-b503-fb3bc9daaf02','audit-author@example.invalid','{}');
insert into public.organizations(id,name,slug,billing_owner_id,created_by)
values ('b8af1d85-d061-4c9c-b503-fb3bc9daaf03','Audit fixture','audit-access-regression','b8af1d85-d061-4c9c-b503-fb3bc9daaf02','b8af1d85-d061-4c9c-b503-fb3bc9daaf02');
insert into public.organization_members(organization_id,user_id,role)
values ('b8af1d85-d061-4c9c-b503-fb3bc9daaf03','b8af1d85-d061-4c9c-b503-fb3bc9daaf01','member');
insert into public.organization_entitlements(organization_id,plan_key)
values ('b8af1d85-d061-4c9c-b503-fb3bc9daaf03','complete');
insert into public.spaces(id,name,slug) values
('b8af1d85-d061-4c9c-b503-fb3bc9daaf04','Audit fixture','audit-report-regression');
insert into public.posts(id,space_id,author_id,body) values
('b8af1d85-d061-4c9c-b503-fb3bc9daaf05','b8af1d85-d061-4c9c-b503-fb3bc9daaf04','b8af1d85-d061-4c9c-b503-fb3bc9daaf02','Fixture one'),
('b8af1d85-d061-4c9c-b503-fb3bc9daaf06','b8af1d85-d061-4c9c-b503-fb3bc9daaf04','b8af1d85-d061-4c9c-b503-fb3bc9daaf02','Fixture two');
insert into public.comments(id,post_id,author_id,body) values
('b8af1d85-d061-4c9c-b503-fb3bc9daaf07','b8af1d85-d061-4c9c-b503-fb3bc9daaf05','b8af1d85-d061-4c9c-b503-fb3bc9daaf02','Fixture comment');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"b8af1d85-d061-4c9c-b503-fb3bc9daaf01","role":"authenticated"}',true);
do $$
begin
  if not private.can_access_organization('b8af1d85-d061-4c9c-b503-fb3bc9daaf03') then
    raise exception 'Active sponsored member lost access';
  end if;
  begin
    insert into public.content_reports(reporter_id,post_id,comment_id,reason) values
    ('b8af1d85-d061-4c9c-b503-fb3bc9daaf01','b8af1d85-d061-4c9c-b503-fb3bc9daaf06','b8af1d85-d061-4c9c-b503-fb3bc9daaf07','spam');
    raise exception 'Mismatched comment report was allowed';
  exception when insufficient_privilege then null;
  end;
  insert into public.content_reports(reporter_id,post_id,comment_id,reason) values
  ('b8af1d85-d061-4c9c-b503-fb3bc9daaf01','b8af1d85-d061-4c9c-b503-fb3bc9daaf05','b8af1d85-d061-4c9c-b503-fb3bc9daaf07','spam');
end $$;

reset role;
update public.memberships set status='suspended' where user_id='b8af1d85-d061-4c9c-b503-fb3bc9daaf01';
set local role authenticated;
do $$
begin
  if private.can_access_organization('b8af1d85-d061-4c9c-b503-fb3bc9daaf03') then
    raise exception 'Suspended member retained access';
  end if;
  if exists (select 1 from public.organizations where id='b8af1d85-d061-4c9c-b503-fb3bc9daaf03') then
    raise exception 'Suspended member can read workspace';
  end if;
end $$;

select set_config('request.jwt.claims','{"sub":"b8af1d85-d061-4c9c-b503-fb3bc9daaf02","role":"authenticated"}',true);
do $$
begin
  if private.can_access_organization('b8af1d85-d061-4c9c-b503-fb3bc9daaf03') then
    raise exception 'Nonmember retained access';
  end if;
end $$;
reset role;
select 'PASS: sponsored access, suspended/nonmember isolation, report association' as result;
rollback;

