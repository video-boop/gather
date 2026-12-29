import Link from 'next/link'
import { requireOrganizationAccess } from '@/lib/auth/organizations'
import { GATHERING_PLACE_PLAN_KEYS, GATHERING_PLACE_PLANS } from '@/lib/organizations'
import { updateOrganizationSettings } from './actions'

const TIMEZONES = ['America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York', 'UTC']

export default async function OrganizationSettings({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string; saved?: string; upgrade?: string }> }) {
  const { slug } = await params
  const access = await requireOrganizationAccess(slug, ['owner', 'admin'])
  const status = await searchParams
  return <div className="explore-page"><Link className="explore-text-link" href={`/churches/${slug}`}>← {access.organization.name}</Link><header className="explore-hero"><p className="explore-eyebrow">GATHERING PLACE SETTINGS</p><h1>Brand and configure your team</h1><p>These settings belong to this Gathering Place, so it can carry the identity of each church or organization.</p></header>
    {status.saved && <p role="status">Gathering Place settings saved.</p>}{status.error && <p role="alert" className="form-error">{status.error === 'invalid' ? 'Review the Gathering Place settings and use secure HTTPS image URLs.' : 'Gathering Place settings could not be saved.'}</p>}
    <section className="course-admin-section"><h2>Gathering Place identity</h2><form action={updateOrganizationSettings} className="course-admin-form"><input type="hidden" name="slug" value={slug} />
      <label>Gathering Place name<input name="name" required minLength={2} maxLength={120} defaultValue={access.organization.name} /></label>
      <label>Description<textarea name="description" rows={4} maxLength={2000} defaultValue={access.organization.description} /></label>
      <label>Brand color<input name="brand_color" type="color" defaultValue={access.organization.brand_color || '#6446e8'} /></label>
      <label>Logo URL<input name="logo_url" type="url" inputMode="url" placeholder="https://example.org/logo.png" defaultValue={access.organization.logo_url ?? ''} /><small>HTTPS images only. Direct uploads can be added later.</small></label>
      <label>Cover image URL<input name="cover_url" type="url" inputMode="url" placeholder="https://example.org/team-cover.jpg" defaultValue={access.organization.cover_url ?? ''} /></label>
      <label>Timezone<select name="timezone" defaultValue={access.organization.timezone || 'America/Los_Angeles'}>{TIMEZONES.map(zone => <option value={zone} key={zone}>{zone.replaceAll('_', ' ')}</option>)}</select></label>
      <label>Default meeting provider<select name="default_meeting_provider" defaultValue={access.organization.default_meeting_provider || 'google_meet'}><option value="google_meet">Google Meet</option><option value="zoom">Zoom</option><option value="other">Other</option></select></label>
      <button className="btn btn-primary">Save Gathering Place settings</button>
    </form></section>
    <section className="course-admin-section"><p className="explore-eyebrow">SPONSORED TEAM PLAN</p><h2>{access.teams.planName}</h2><p>One owner + {access.teams.sponsoredMemberLimit} sponsored members with free accounts · ${access.teams.monthlyPrice}/month target price</p><p style={{ color: 'var(--grey)', marginTop: 8 }}>The owner sponsors Gathering Place features. Each member can separately upgrade their personal account for additional community courses, pathways, or mentorship.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}><span className="tier-chip">Starter tools</span><span className="tier-chip">Training {access.teams.features.training ? 'enabled' : 'not included'}</span><span className="tier-chip">Operations {access.teams.features.operations ? 'enabled' : 'not included'}</span></div>
      {status.upgrade && <p role="status" style={{ marginTop: 16 }}>The {status.upgrade === 'operations' ? 'Operations' : 'Training'} add-on is managed at the Gathering Place level. During the pilot, a platform administrator can enable it without changing any member’s personal subscription.</p>}
    </section>
    <section className="course-admin-section"><h2>Plan options</h2><div className="explore-grid" style={{ marginTop: 16 }}>{GATHERING_PLACE_PLAN_KEYS.map(key => { const plan = GATHERING_PLACE_PLANS[key]; const current = access.teams.planKey === key; return <div className="explore-card" key={key}><div className="explore-card-top">{current ? 'CURRENT PLAN' : 'GATHERING PLACE PLAN'}</div><h2>{plan.name}</h2><p>${plan.monthlyPrice}/month · Owner + {access.teams.sponsoredMemberLimit} sponsored members</p><div className="explore-card-footer"><span>{plan.training ? 'Training' : 'Core team tools'}{plan.operations ? ' + Operations' : ''}</span><span>{current ? 'Active ✓' : 'Admin enabled'}</span></div></div> })}</div><p style={{ color: 'var(--grey)', marginTop: 16 }}>Plan changes are administered manually during the pilot. Stripe self-service checkout can be connected after the product IDs and grandfathering rules are finalized.</p></section>
  </div>
}
