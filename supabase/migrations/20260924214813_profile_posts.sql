-- A null Room means a member-owned profile post, visible to active community members.
-- Room visibility continues to be enforced by the existing spaces SELECT policy.
alter policy posts_insert on public.posts with check (
 author_id=(select auth.uid()) and private.has_tier('free')
 and (space_id is null or exists(select 1 from public.spaces s where s.id=posts.space_id))
);
alter policy post_images_read on storage.objects using (
 bucket_id='post-images' and private.has_tier('free') and exists(
  select 1 from public.posts p where storage.objects.name=any(p.image_paths) and p.deleted_at is null
   and (p.space_id is null or exists (
    select 1 from public.spaces s where s.id=p.space_id and s.is_active is true
     and private.has_tier(s.min_tier)
     and (s.organization_id is null or private.can_access_organization(s.organization_id))
   ))
 )
);
