'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import AvatarUpload from '@/components/settings/AvatarUpload'
import BannerUpload from '@/components/settings/BannerUpload'
import { readCustomLinks, saveProfileSection, type ProfileSection, type CustomLink } from '@/lib/profile-settings'
import './settings.css'

const ROLES = [
  { value: 'audio_engineer', label: 'Audio Engineer' },
  { value: 'camera_operator', label: 'Camera Operator' },
  { value: 'lighting_designer', label: 'Lighting Designer' },
  { value: 'broadcast_director', label: 'Broadcast Director' },
  { value: 'technical_director', label: 'Technical Director' },
  { value: 'worship_director', label: 'Worship Director' },
  { value: 'avl_volunteer', label: 'AVL Volunteer' },
  { value: 'production_pastor', label: 'Production Pastor' },
  { value: 'other', label: 'Other' },
]

export default function SettingsForm({ profile, membership, userEmail }: {
  profile: ({ id: string; custom_links?: unknown } & Partial<Record<'first_name' | 'last_name' | 'username' | 'bio' | 'role' | 'church_name' | 'location' | 'avatar_url' | 'banner_url' | 'twitter_url' | 'instagram_url' | 'youtube_url' | 'linkedin_url' | 'website_url' | 'church_website_url', string | null>>) | null
  membership: { tier: string; billing_cycle: string | null; current_period_end: string | null; stripe_subscription_id: string | null } | null
  userEmail: string
}) {
  const supabase = createClient()
  const router = useRouter()
  const [saving, setSaving] = useState<ProfileSection | null>(null)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState<ProfileSection | null>(null)
  const [saveError, setSaveError] = useState<{ section: ProfileSection; message: string } | null>(null)
  const [portalLoading, setPortalLoading] = useState(false)

  const [form, setForm] = useState({
    firstName: profile?.first_name ?? '',
    lastName: profile?.last_name ?? '',
    username: profile?.username ?? '',
    bio: profile?.bio ?? '',
    role: profile?.role ?? '',
    churchName: profile?.church_name ?? '',
    location: profile?.location ?? '',
    twitterUrl: profile?.twitter_url ?? '',
    instagramUrl: profile?.instagram_url ?? '',
    youtubeUrl: profile?.youtube_url ?? '',
    linkedinUrl: profile?.linkedin_url ?? '',
    websiteUrl: profile?.website_url ?? '',
    churchWebsiteUrl: profile?.church_website_url ?? '',
    customLinks: readCustomLinks(profile?.custom_links),
  })

  const initials = `${form.firstName?.[0] ?? ''}${form.lastName?.[0] ?? ''}`.toUpperCase() || '?'

  async function handleSave(e: React.FormEvent, section: ProfileSection) {
    e.preventDefault()
    if (saving) return
    setSaving(section)
    setSaved(null)
    setSaveError(null)
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      if (authError || !user) throw new Error('Please sign in again.')
      await saveProfileSection(supabase, user.id, form, section)
      setSaved(section)
      router.refresh()
    } catch (err) {
      setSaveError({ section, message: err instanceof Error ? err.message : 'Could not save. Please try again.' })
    } finally { setSaving(null) }
  }

  function saveFeedback(section: ProfileSection) {
    return <>
      {saveError?.section === section && <p role="alert" style={{ color: '#f87171', marginTop: 12 }}>{saveError.message}</p>}
      {saved === section && <p role="status" style={{ color: '#79d9a1', marginTop: 12 }}>
        {section === 'links' ? 'Your links have been saved.' : 'Your profile has been saved.'}
      </p>}
    </>
  }

  async function handleManageBilling() {
    setPortalLoading(true)
    setError('')
    try {
      const res = await fetch('/api/stripe/portal', { method: 'POST' })
      const data = await res.json()
      if (!res.ok || !data.url) throw new Error(data.error ?? 'Could not open billing portal.')
      window.location.assign(data.url)
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not open billing portal.') }
    finally { setPortalLoading(false) }
  }

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/')
  }

  const f = (label: string, key: Exclude<keyof typeof form, 'customLinks'>, placeholder = '') => (
    <div className="form-group">
      <label htmlFor={key}>{label}</label>
      <input id={key} type="text" inputMode="url" autoCapitalize="none" spellCheck={false} value={form[key]} placeholder={placeholder}
        onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))} />
    </div>
  )

  function updateCustomLink(index: number, patch: Partial<CustomLink>) {
    setSaved(null)
    setForm(current => ({ ...current, customLinks: current.customLinks.map((link, position) => position === index ? { ...link, ...patch } : link) }))
  }

  function moveCustomLink(index: number, direction: -1 | 1) {
    setSaved(null)
    setForm(current => {
      const links = [...current.customLinks]
      const target = index + direction
      if (target < 0 || target >= links.length) return current
      ;[links[index], links[target]] = [links[target], links[index]]
      return { ...current, customLinks: links }
    })
  }

  return (
    <div style={{ padding: '24px', maxWidth: 600 }}>
      {error && <p role="alert" style={{ color: '#f87171', marginBottom: 16 }}>{error}</p>}
      {/* Profile section */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h2 className="font-display" style={{ fontSize: 18, letterSpacing: '0.04em', marginBottom: 20 }}>PROFILE</h2>
        <form onSubmit={e => handleSave(e, 'profile')} onChange={() => setSaved(null)}>
          <fieldset disabled={saving !== null} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <AvatarUpload userId={profile?.id ?? ''} currentUrl={profile?.avatar_url ?? null} initials={initials} />

          <div className="form-group">
            <label>Banner Image</label>
            <BannerUpload
              storagePath={`${profile?.id}/banner`}
              currentUrl={profile?.banner_url ?? null}
              height={140}
              onUploaded={async (url) => {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user) throw new Error('Please sign in again.')
                const { error } = await supabase.from('profiles').update({ banner_url: url }).eq('id', user.id)
                if (error) throw new Error('Could not save the banner. Please try again.')
              }}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>First Name</label>
              <input type="text" value={form.firstName}
                onChange={e => setForm(f => ({ ...f, firstName: e.target.value }))} />
            </div>
            <div className="form-group">
              <label>Last Name</label>
              <input type="text" value={form.lastName}
                onChange={e => setForm(f => ({ ...f, lastName: e.target.value }))} />
            </div>
          </div>

          <div className="form-group">
            <label>Username</label>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--grey)', fontSize: 13 }}>@</span>
              <input type="text" value={form.username} placeholder="yourname"
                style={{ paddingLeft: 26 }}
                onChange={e => setForm(f => ({ ...f, username: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') }))} />
            </div>
            <p style={{ fontSize: 11, color: 'var(--grey)', marginTop: 4 }}>
              Your profile URL: /profile/{form.username || 'yourname'}
            </p>
          </div>

          <div className="form-group">
            <label>Bio</label>
            <textarea value={form.bio} rows={4}
              onChange={e => setForm(f => ({ ...f, bio: e.target.value }))}
              placeholder="Tell the community about yourself, your role, your church..." />
          </div>

          <div className="form-group">
            <label>Role</label>
            <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
              <option value="">Select role...</option>
              {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Church / Organization</label>
              <input type="text" value={form.churchName}
                onChange={e => setForm(f => ({ ...f, churchName: e.target.value }))} />
            </div>
            <div className="form-group">
              <label>Location</label>
              <input type="text" value={form.location} placeholder="City, Country"
                onChange={e => setForm(f => ({ ...f, location: e.target.value }))} />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving !== null} style={{ marginBottom: 0 }}>
            {saving === 'profile' ? 'Saving…' : 'Save Changes'}
          </button>
          </fieldset>
          {saveFeedback('profile')}
        </form>
      </div>

      {/* Social links */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h2 className="font-display" style={{ fontSize: 18, letterSpacing: '0.04em', marginBottom: 20 }}>LINKS</h2>
        <form onSubmit={e => handleSave(e, 'links')} onChange={() => setSaved(null)}>
          <fieldset disabled={saving !== null} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <div className="form-row">
            {f('Twitter / X', 'twitterUrl', 'https://x.com/yourhandle')}
            {f('Instagram', 'instagramUrl', 'https://instagram.com/yourhandle')}
          </div>
          <div className="form-row">
            {f('YouTube', 'youtubeUrl', 'https://youtube.com/@yourchannel')}
            {f('LinkedIn', 'linkedinUrl', 'https://linkedin.com/in/yourname')}
          </div>
          <div className="form-row">
            {f('Personal Website', 'websiteUrl', 'https://yourwebsite.com')}
            {f('Church Website', 'churchWebsiteUrl', 'https://yourchurch.com')}
          </div>
          <h3 style={{ fontSize: 14, margin: '16px 0 8px' }}>Custom links</h3>
          <p style={{ fontSize: 12, color: 'var(--grey)', marginBottom: 12 }}>Add any social profile, project, ministry, or other page. Recognized platforms show their logo automatically.</p>
          {form.customLinks.map((link, index) => <div key={index} className="custom-link-editor">
            <div className="form-group"><label htmlFor={`custom-link-label-${index}`}>Link title</label><input id={`custom-link-label-${index}`} value={link.label} maxLength={80} placeholder="My podcast" onChange={event => updateCustomLink(index, { label: event.target.value })} /></div>
            <div className="form-group"><label htmlFor={`custom-link-url-${index}`}>Website address</label><input id={`custom-link-url-${index}`} value={link.url} inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="https://example.com" onChange={event => updateCustomLink(index, { url: event.target.value })} /></div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="tool-btn" aria-label={`Move ${link.label || 'link'} up`} disabled={index === 0} onClick={() => moveCustomLink(index, -1)}>↑</button>
              <button type="button" className="tool-btn" aria-label={`Move ${link.label || 'link'} down`} disabled={index === form.customLinks.length - 1} onClick={() => moveCustomLink(index, 1)}>↓</button>
              <button type="button" className="tool-btn" onClick={() => { setSaved(null); setForm(current => ({ ...current, customLinks: current.customLinks.filter((_, position) => position !== index) })) }}>Remove</button>
            </div>
          </div>)}
          <button type="button" className="btn btn-outline" style={{ marginBottom: 16 }} onClick={() => { setSaved(null); setForm(current => ({ ...current, customLinks: [...current.customLinks, { label: '', url: '' }] })) }}>+ Add custom link</button>
          <button type="submit" className="btn btn-primary" disabled={saving !== null}>
            {saving === 'links' ? 'Saving…' : 'Save Links'}
          </button>
          </fieldset>
          {saveFeedback('links')}
        </form>
      </div>

      {/* Account section */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h2 className="font-display" style={{ fontSize: 18, letterSpacing: '0.04em', marginBottom: 16 }}>ACCOUNT</h2>
        <div className="form-group">
          <label>Email</label>
          <input type="email" value={userEmail} disabled style={{ opacity: 0.5 }} />
        </div>
        {membership && (
          <div style={{ padding: '12px', background: 'var(--surface2)', borderRadius: 6, marginTop: 8 }}>
            <p style={{ fontSize: 12, color: 'var(--grey)' }}>Current plan</p>
            <p style={{ fontSize: 14, fontWeight: 500, marginTop: 2, textTransform: 'capitalize' }}>
              {membership.tier} · {membership.billing_cycle ?? 'Free'}
            </p>
            {membership.current_period_end && (
              <p style={{ fontSize: 12, color: 'var(--grey)', marginTop: 2 }}>
                Renews {new Date(membership.current_period_end).toLocaleDateString()}
              </p>
            )}
          </div>
        )}
        {membership?.stripe_subscription_id && (
          <button onClick={handleManageBilling} className="btn btn-ghost" disabled={portalLoading} style={{ marginTop: 12, fontSize: 13 }}>
            {portalLoading ? 'Opening…' : 'Manage Billing →'}
          </button>
        )}
      </div>

      {/* Sign out */}
      <div className="card" style={{ borderColor: 'rgba(239,68,68,0.2)' }}>
        <h2 className="font-display" style={{ fontSize: 18, letterSpacing: '0.04em', marginBottom: 16, color: '#ef4444' }}>SIGN OUT</h2>
        <button onClick={handleSignOut} className="btn btn-ghost" style={{ borderColor: 'rgba(239,68,68,0.3)', color: '#ef4444' }}>
          Sign Out
        </button>
      </div>
    </div>
  )
}
