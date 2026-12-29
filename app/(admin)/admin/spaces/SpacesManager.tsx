'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { requestJson } from '@/lib/http'
import BannerUpload from '@/components/settings/BannerUpload'

type Space = { id: string; name: string; description: string | null; min_tier: string; banner_url: string | null; is_active: boolean; slug: string; post_count: number; category: string; sort_order: number | null }
type Form = { name: string; description: string; min_tier: string; slug: string; category: string; sort_order: number; is_active: boolean }
const blank: Form = { name: '', description: '', min_tier: 'free', slug: '', category: '', sort_order: 0, is_active: false }

export default function SpacesManager({ spaces }: { spaces: Space[] }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [form, setForm] = useState<Form>(blank)
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [visibility, setVisibility] = useState('all')
  const categories = [...new Set(spaces.map(s => s.category))]
  const current = spaces.find(s => s.id === editing)
  const visible = spaces.filter(s => `${s.name} ${s.description ?? ''}`.toLowerCase().includes(query.toLowerCase()) && (!category || s.category === category) && (visibility === 'all' || s.is_active === (visibility === 'active')))
  function edit(space?: Space) {
    setEditing(space?.id ?? 'new'); setError(''); setNotice('')
    setForm(space ? { name: space.name, description: space.description ?? '', min_tier: space.min_tier ?? 'free', slug: space.slug, category: space.category, sort_order: space.sort_order ?? 0, is_active: space.is_active } : { ...blank })
  }
  async function toggle(space: Space) {
    setBusy(true); setError(''); setNotice('')
    try {
      await requestJson(`/api/admin/spaces/${space.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_active: !space.is_active }) })
      setNotice(space.is_active ? 'Group hidden. Its posts are preserved.' : 'Group activated.'); router.refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save.') }
    finally { setBusy(false) }
  }
  return <div>
    <p>Create groups around your community’s interests. Categories organize the directory and sidebar. Membership tiers control who can access each active group.</p>
    <button className="btn btn-primary" style={{ marginTop: 16 }} disabled={busy} onClick={() => edit()}>+ Create group</button>
    {error && <p role="alert" style={{ color: '#f87171' }}>{error}</p>}{notice && <p role="status">{notice}</p>}
    {editing && <section className="course-admin-section"><h2>{editing === 'new' ? 'New group' : `Edit ${current?.name ?? 'group'}`}</h2>
      <form className="course-admin-form" onSubmit={async event => {
        event.preventDefault(); setBusy(true); setError(''); setNotice('')
        const { slug, ...updates } = form
        try {
          await requestJson(editing === 'new' ? '/api/admin/spaces' : `/api/admin/spaces/${editing}`, { method: editing === 'new' ? 'POST' : 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editing === 'new' ? { ...updates, slug } : updates) })
          setEditing(null); setNotice('Group saved.'); router.refresh()
        } catch (e) { setError(e instanceof Error ? e.message : 'Could not save.') }
        finally { setBusy(false) }
      }}>
        <label>Group name<input required maxLength={200} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
        <label>Group URL · /spaces/<input required disabled={editing !== 'new'} maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} placeholder="your-group-name" /></label>
        <p>URLs stay fixed after creation so existing links keep working.</p>
        <label>Description<textarea maxLength={10000} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
        <label>Category<input required maxLength={80} list="group-categories" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="Choose an existing category or enter a new one" /></label>
        <datalist id="group-categories">{categories.map(c => <option key={c} value={c} />)}</datalist>
        <label>Minimum membership<select value={form.min_tier} onChange={e => setForm({ ...form, min_tier: e.target.value })}>{['free','community','training','mentorship'].map(t => <option key={t}>{t}</option>)}</select></label>
        <label>Display order · lower numbers first<input type="number" required min={0} max={100000} value={form.sort_order} onChange={e => setForm({ ...form, sort_order: Number(e.target.value) })} /></label>
        <label><input type="checkbox" checked={form.is_active} onChange={e => setForm({ ...form, is_active: e.target.checked })} /> Active and visible to eligible members</label>
        <p>Inactive groups and their posts are hidden from members. This does not delete content.</p>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save group'}</button><button type="button" className="btn btn-outline" disabled={busy} onClick={() => setEditing(null)}>Cancel</button>
      </form>
      {current && <div><h3>Group banner</h3><p>Banner changes save immediately.</p><BannerUpload storagePath={`spaces/${current.id}/banner`} currentUrl={current.banner_url} height={120} onUploaded={async url => {
        await requestJson(`/api/admin/spaces/${current.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ banner_url: url }) }); router.refresh()
      }} /></div>}
    </section>}
    <div className="course-admin-form"><label>Search groups<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label><label>Category<select value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}</select></label><label>Visibility<select value={visibility} onChange={e => setVisibility(e.target.value)}><option value="all">All groups</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label></div>
    <p role="status">{visible.length} groups</p>
    {visible.map(space => <section className="course-admin-section" key={space.id}><h2>{space.name}</h2><p>{space.category} · Order {space.sort_order ?? 0} · {space.min_tier}+ · {space.is_active ? 'Active' : 'Inactive'}</p><p>{space.description}</p><p>{space.post_count} posts · /spaces/{space.slug}</p><div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12 }}><button className="btn btn-outline" disabled={busy} onClick={() => edit(space)}>Edit group</button><button className="btn btn-outline" disabled={busy} onClick={() => toggle(space)}>{space.is_active ? 'Deactivate' : 'Activate'}</button>{space.is_active && <Link className="btn btn-outline" href={`/spaces/${space.slug}`}>Open group</Link>}</div></section>)}
    {!visible.length && <p>No groups match your filters.</p>}
  </div>
}
