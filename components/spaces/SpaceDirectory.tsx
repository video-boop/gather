'use client'

import Link from 'next/link'
import { useState } from 'react'

type Space = { id: string; slug: string; name: string; description: string | null; min_tier: string; category: string }

export default function SpaceDirectory({ spaces, followedIds }: { spaces: Space[]; followedIds: string[] }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [myGroups, setMyGroups] = useState(false)
  const categories = [...new Set(spaces.map(space => space.category))]
  const visible = spaces.filter(space =>
    (!myGroups || followedIds.includes(space.id)) &&
    (category === '' || space.category === category) &&
    `${space.name} ${space.description ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())
  )

  return (
    <div className="explore-page">
      <header className="explore-hero">
        <p className="explore-eyebrow">FIND YOUR PEOPLE</p>
        <h1>There’s more to<br /><span>Sunday than the feed.</span></h1>
        <p>Talk gear, prepare for Sunday, and connect with people who understand what happens behind the stream.</p>
        <Link href="/directory" className="explore-text-link">Meet the community ↗</Link>
      </header>
      <section aria-label="Find a space" className="explore-controls">
        <label htmlFor="space-search">Find a group or interest</label>
        <input id="space-search" type="search" placeholder="Search spaces…" value={query} onChange={e => setQuery(e.target.value)} />
        <div className="explore-filters" aria-label="Space categories">
          <button type="button" aria-pressed={category === ''} onClick={() => setCategory('')}>All spaces</button>
          <button type="button" aria-pressed={myGroups} onClick={() => setMyGroups(value => !value)}>★ My groups</button>
          {categories.map(item => <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}
        </div>
      </section>
      <p className="explore-count" role="status">{visible.length} {visible.length === 1 ? 'space' : 'spaces'} available to you</p>
      <div className="explore-grid">
        {visible.map(space => (
          <Link key={space.id} href={space.slug === 'courses' ? '/courses' : `/spaces/${space.slug}`} className="explore-card">
            <div className="explore-card-top"><span aria-hidden="true">◈</span><span>{space.category}</span></div>
            <h2>{space.name}</h2>
            <p>{space.description || 'Connect, ask questions, and share what you’re learning.'}</p>
            {space.slug === 'courses' && <p className="explore-note">Video lessons and your learning progress</p>}
            <div className="explore-card-footer"><span>{space.min_tier === 'free' ? 'All members' : `${space.min_tier} membership`}</span><span>Explore →</span></div>
          </Link>
        ))}
      </div>
      {!visible.length && <div className="explore-empty"><h2>{spaces.length ? (myGroups ? 'No followed groups yet' : 'No matching spaces') : 'No spaces available yet'}</h2><p>{spaces.length ? (myGroups ? 'Open a group and follow it to keep it here.' : 'Try a different search or category.') : 'Check back as community spaces become available.'}</p>{spaces.length > 0 && <button className="btn btn-outline" onClick={() => { setQuery(''); setCategory(''); setMyGroups(false) }}>Clear filters</button>}</div>}
      <aside className="explore-membership"><div><h2>Looking for more?</h2><p>Explore membership options for training, regional chapters, and mentorship.</p></div><Link href="/upgrade" className="explore-text-link">View memberships →</Link></aside>
    </div>
  )
}
