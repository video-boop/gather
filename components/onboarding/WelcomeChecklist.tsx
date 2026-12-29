import Link from 'next/link'
import type { SupabaseClient } from '@supabase/supabase-js'

export default async function WelcomeChecklist({ db, userId }: { db: SupabaseClient; userId: string }) {
  const [profileResult, groupsResult, postsResult, repliesResult] = await Promise.all([
    db.from('profiles').select('first_name, bio, avatar_url').eq('id', userId).single(),
    db.from('spaces').select('id, name, slug, description').eq('is_active', true).is('organization_id', null).order('sort_order').order('name'),
    db.from('posts').select('space_id').eq('author_id', userId).is('deleted_at', null).limit(1000),
    db.from('comments').select('id').eq('author_id', userId).is('deleted_at', null).limit(1),
  ])
  if (profileResult.error || groupsResult.error || postsResult.error || repliesResult.error) {
    return <section className="welcome-checklist"><h2>Make yourself at home</h2><p>Your checklist couldn’t load right now. You can still <Link href="/settings">set up your profile</Link> or <Link href="/spaces">explore groups</Link>.</p></section>
  }
  const profile = profileResult.data
  const groups = groupsResult.data ?? []
  const start = groups.find(g => g.slug === 'start-here')
  const posts = postsResult.data ?? []
  const steps = [
    { title: 'Tell us about yourself', description: 'Add your name and a short bio so members can get to know you.', href: '/settings', complete: Boolean(profile?.first_name?.trim() && profile?.bio?.trim()) },
    { title: 'Add a profile photo', description: 'Put a face to your name.', href: '/settings', complete: Boolean(profile?.avatar_url) },
    ...(start ? [{ title: 'Introduce yourself', description: 'Share your role, your church, or what you hope to learn in Start Here.', href: '/spaces/start-here', complete: posts.some(p => p.space_id === start.id) }] : []),
    { title: 'Join a conversation', description: 'Reply to a member or start a discussion in a group.', href: '/spaces', complete: Boolean(repliesResult.data?.length || posts.some(p => p.space_id && p.space_id !== start?.id)) },
  ]
  const completed = steps.filter(s => s.complete).length
  if (completed === steps.length) return <section className="welcome-checklist"><h2>You’re settled in ✓</h2><p>Your welcome checklist is complete. <Link href="/spaces">Find your next conversation →</Link></p></section>
  return <section className="welcome-checklist" aria-labelledby="welcome-checklist-title">
    <div className="welcome-checklist-heading"><div><p className="welcome-eyebrow">YOUR FIRST STEPS</p><h2 id="welcome-checklist-title">Make yourself at home{profile?.first_name ? `, ${profile.first_name}` : ''}</h2></div><span>{completed} of {steps.length} complete</span></div>
    <progress aria-label="Welcome checklist progress" max={steps.length} value={completed} />
    <ol className="welcome-steps">{steps.map(step => <li key={step.title} className={step.complete ? 'complete' : ''}><span className="welcome-step-status" aria-label={step.complete ? 'Complete' : 'To do'}>{step.complete ? '✓' : '○'}</span><div><Link href={step.href}>{step.title} →</Link><p>{step.description}</p></div></li>)}</ol>
    <p className="welcome-checklist-note">Your progress updates automatically when you return to the feed. Take these steps at your own pace.</p>
    {groups.some(g => g.slug !== 'start-here') && <div className="welcome-groups"><h3>A few places to start</h3><div>{groups.filter(g => g.slug !== 'start-here').slice(0, 3).map(group => <Link key={group.id} href={`/spaces/${group.slug}`}><strong>{group.name}</strong><span>{group.description || 'Meet members and join the discussion.'}</span></Link>)}</div></div>}
  </section>
}
