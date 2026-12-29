alter table public.spaces add column category text not null default 'Discussions'
  check (length(trim(category)) between 1 and 80);
update public.spaces set category=case
 when slug='start-here' then 'Getting started'
 when is_regional or slug like '%-chapter' then 'Chapters'
 when slug in ('courses','resources','mentorship') then 'Learning'
 else 'Discussions' end;
-- Existing active/tier RLS applies equally to newly created groups.
