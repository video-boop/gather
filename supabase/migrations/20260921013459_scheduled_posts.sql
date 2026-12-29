create table public.scheduled_posts (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references auth.users(id),
 space_id uuid not null references public.spaces(id),
 body text not null check (length(body)<=20000),
 content jsonb check (content is null or (jsonb_typeof(content)='object' and octet_length(content::text)<=100000)),
 image_paths text[] not null default '{}' check (cardinality(image_paths)<=4),
 scheduled_at timestamptz not null,
 cancelled boolean not null default false,
 published_at timestamptz,
 last_error text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (length(trim(body))>0 or cardinality(image_paths)>0)
);
alter table public.scheduled_posts enable row level security;
grant select on public.scheduled_posts to authenticated;
grant insert(id,author_id,space_id,body,content,image_paths,scheduled_at) on public.scheduled_posts to authenticated;
grant update(body,content,image_paths,scheduled_at,cancelled,updated_at) on public.scheduled_posts to authenticated;
create policy scheduled_read on public.scheduled_posts for select to authenticated using (author_id=(select auth.uid()) and private.has_tier('free'));
create policy scheduled_insert on public.scheduled_posts for insert to authenticated with check (
 author_id=(select auth.uid()) and private.has_tier('free') and scheduled_at>now() and scheduled_at<now()+interval '1 year'
 and exists(select 1 from public.spaces s where s.id=space_id)
);
create policy scheduled_update on public.scheduled_posts for update to authenticated using (author_id=(select auth.uid()) and private.has_tier('free') and published_at is null)
with check (author_id=(select auth.uid()) and private.has_tier('free') and published_at is null and
 (cancelled or (scheduled_at>now() and scheduled_at<now()+interval '1 year' and exists(select 1 from public.spaces s where s.id=space_id))));
create index scheduled_due on public.scheduled_posts(scheduled_at) where not cancelled and published_at is null and last_error is null;
create index scheduled_author on public.scheduled_posts(author_id,scheduled_at);
create trigger scheduled_validate_images before insert or update on public.scheduled_posts for each row execute function private.validate_post_images();
create function private.reset_schedule_error() returns trigger language plpgsql set search_path='' as $$
begin new.last_error:=null; return new; end $$;
create trigger reset_schedule_error before update of scheduled_at,body,content,image_paths,cancelled on public.scheduled_posts for each row execute function private.reset_schedule_error();
-- Only the author can preview photos before publication; no future post is in the live posts table.
create policy scheduled_images_read on storage.objects for select to authenticated using (
 bucket_id='post-images' and private.has_tier('free') and
 exists(select 1 from public.scheduled_posts q where q.author_id=(select auth.uid()) and q.published_at is null and storage.objects.name=any(q.image_paths))
);

-- Invoker function: only postgres (the database scheduler) may execute it.
-- Author claims exist only within this transaction to run the existing permission
-- checks and mention trigger; no credentials or external requests are involved.
create function private.publish_scheduled_posts() returns integer language plpgsql security invoker set search_path='' as $$
declare q record; total integer:=0; previous_sub text:=current_setting('request.jwt.claim.sub',true);
begin
 for q in select * from public.scheduled_posts where scheduled_at<=now() and not cancelled and published_at is null and last_error is null order by scheduled_at limit 100 for update skip locked loop
  begin
   perform set_config('request.jwt.claim.sub',q.author_id::text,true);
   if not exists(select 1 from public.spaces s where s.id=q.space_id and s.is_active and private.has_tier(s.min_tier)) then
    update public.scheduled_posts set last_error='Your group access changed. Review your membership and reschedule.',updated_at=now() where id=q.id;
    continue;
   end if;
   insert into public.posts(id,author_id,space_id,body,content,image_paths,post_type) values(q.id,q.author_id,q.space_id,q.body,q.content,q.image_paths,'post');
   update public.scheduled_posts set published_at=now(),updated_at=now() where id=q.id;
   total:=total+1;
  exception when others then
   update public.scheduled_posts set last_error='Publication failed. Review this post and reschedule to retry.',updated_at=now() where id=q.id;
  end;
 end loop;
 perform set_config('request.jwt.claim.sub',coalesce(previous_sub,''),true);
 return total;
end $$;
revoke all on function private.publish_scheduled_posts() from public,anon,authenticated,service_role;
create extension if not exists pg_cron;
select cron.schedule('publish-community-posts','* * * * *','select private.publish_scheduled_posts()');
