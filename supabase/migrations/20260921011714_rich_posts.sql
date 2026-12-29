alter table public.posts add column content jsonb, add column image_paths text[] not null default '{}';
alter table public.posts add constraint post_content_size check (content is null or (jsonb_typeof(content) = 'object' and octet_length(content::text) <= 100000));
alter table public.posts add constraint post_image_limit check (cardinality(image_paths) <= 4);
grant insert (id,content,image_paths) on public.posts to authenticated;
grant update (content,image_paths) on public.posts to authenticated;

-- Attachments must belong to this author and this post, including on direct API writes.
create function private.validate_post_images() returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from unnest(new.image_paths) p where p is null or p not like new.author_id::text || '/' || new.id::text || '/%' or p like '%..%') then
    raise exception 'Invalid image path';
  end if;
  return new;
end $$;
create trigger validate_post_images before insert or update on public.posts for each row execute function private.validate_post_images();

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('post-images','post-images',false,5242880,array['image/jpeg','image/png','image/webp','image/gif']);
create policy post_images_insert on storage.objects for insert to authenticated with check (
  bucket_id='post-images' and private.has_tier('free') and (storage.foldername(name))[1]=(select auth.uid())::text
);
create policy post_images_read on storage.objects for select to authenticated using (
  bucket_id='post-images' and private.has_tier('free') and
  exists (select 1 from public.posts p join public.spaces s on s.id=p.space_id
    where storage.objects.name=any(p.image_paths) and p.deleted_at is null
    and s.is_active is true and private.has_tier(s.min_tier))
);
create policy post_images_delete on storage.objects for delete to authenticated using (
  bucket_id='post-images' and private.has_tier('free') and (storage.foldername(name))[1]=(select auth.uid())::text
);
