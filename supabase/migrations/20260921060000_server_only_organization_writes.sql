revoke all on function public.create_organization(text, text) from public, anon, authenticated;
revoke all on function public.accept_organization_invitation(text) from public, anon, authenticated;
drop function public.create_organization(text, text);
drop function public.accept_organization_invitation(text);
