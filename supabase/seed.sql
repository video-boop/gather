-- Demo data for local development. FAKE DATA ONLY.
-- Every person here is fictional and uses the reserved example.invalid domain.
-- Never load this file into a production database.
--
-- Run it after all migrations have been applied, for example:
--   psql "$DATABASE_URL" -f supabase/seed.sql
--
-- The demo accounts are created without passwords, so they cannot sign in with a
-- password. To sign in as a demo member locally, create your own user through the
-- app or the Supabase dashboard and, if you want, give it a paid tier.

insert into auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('00000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'demo-admin@example.invalid', '{"first_name":"Avery","last_name":"Admin"}', now(), now()),
  ('00000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'demo-mentor@example.invalid', '{"first_name":"Morgan","last_name":"Mentor"}', now(), now()),
  ('00000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'demo-member@example.invalid', '{"first_name":"Casey","last_name":"Member"}', now(), now()),
  ('00000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'demo-free@example.invalid', '{"first_name":"Frankie","last_name":"Free"}', now(), now())
on conflict (id) do nothing;

-- The signup trigger creates the profile and free membership rows.
update public.profiles set is_admin = true, username = 'avery-admin', role = 'Community lead', bio = 'Demo administrator account.', location = 'Demo City' where id = '00000000-0000-4000-8000-000000000001';
update public.profiles set username = 'morgan-mentor', role = 'Mentor', bio = 'Demo mentorship member.', location = 'Demo Town' where id = '00000000-0000-4000-8000-000000000002';
update public.profiles set username = 'casey-member', role = 'Volunteer', bio = 'Demo community member.', location = 'Demo Village' where id = '00000000-0000-4000-8000-000000000003';
update public.profiles set username = 'frankie-free', role = 'New member', bio = 'Demo free member.', location = 'Demo City' where id = '00000000-0000-4000-8000-000000000004';

update public.memberships set tier = 'mentorship' where user_id in ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002');
update public.memberships set tier = 'community', billing_cycle = 'monthly' where user_id = '00000000-0000-4000-8000-000000000003';

insert into public.spaces (id, name, slug, description, min_tier, is_active, category, sort_order) values
  ('10000000-0000-4000-8000-000000000001', 'Start Here', 'start-here', 'Introduce yourself and learn how the community works.', 'free', true, 'Getting started', 0),
  ('10000000-0000-4000-8000-000000000002', 'General Discussion', 'general-discussion', 'Everyday conversation between members.', 'free', true, 'Discussions', 10),
  ('10000000-0000-4000-8000-000000000003', 'Community Lounge', 'community-lounge', 'A space for community members.', 'community', true, 'Discussions', 20),
  ('10000000-0000-4000-8000-000000000004', 'Courses', 'courses', 'Questions and discussion about the course library.', 'training', true, 'Learning', 30),
  ('10000000-0000-4000-8000-000000000005', 'Mentorship', 'mentorship', 'Discussion for mentorship members.', 'mentorship', true, 'Learning', 40)
on conflict (id) do nothing;

insert into public.posts (id, author_id, space_id, body, post_type) values
  ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Welcome to the demo community! Introduce yourself here.', 'post'),
  ('20000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'Hi everyone, I am Frankie and I am new here.', 'post'),
  ('20000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'What is everyone working on this week?', 'post'),
  ('20000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000005', 'Mentorship office hours are on Thursday in this demo.', 'post')
on conflict (id) do nothing;

insert into public.comments (id, post_id, author_id, body) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'Welcome, Frankie! Glad you are here.'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', 'Putting together a demo workshop.')
on conflict (id) do nothing;

insert into public.reactions (user_id, post_id, reaction_type) values
  ('00000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', 'like'),
  ('00000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000001', 'like')
on conflict do nothing;

insert into public.events (id, title, description, host_id, scheduled_at, duration_minutes, is_free, min_tier, status) values
  ('40000000-0000-4000-8000-000000000001', 'Demo Community Meetup', 'A fictional online meetup for demo data.', '00000000-0000-4000-8000-000000000001', now() + interval '7 days', 60, true, 'free', 'upcoming'),
  ('40000000-0000-4000-8000-000000000002', 'Demo Training Workshop', 'A fictional workshop for community members.', '00000000-0000-4000-8000-000000000002', now() + interval '14 days', 90, false, 'community', 'upcoming')
on conflict (id) do nothing;

insert into public.event_registrations (event_id, user_id) values
  ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004')
on conflict (event_id, user_id) do nothing;
