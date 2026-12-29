'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { type CommunitySettings } from '@/lib/community-settings'
import { requestJson } from '@/lib/http'
import { featureDefinitions } from '@/lib/feature-flags'
export default function SettingsEditor({ initial }: { initial: CommunitySettings }) {
 const [form,setForm] = useState(initial)
 const [busy,setBusy] = useState(false)
 const [error,setError] = useState('')
 const [saved,setSaved] = useState(false)
 const router = useRouter()
 return <form className="course-admin-form" onSubmit={async e => {
  e.preventDefault();setBusy(true);setError('');setSaved(false)
  try { await requestJson('/api/admin/settings',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)});setSaved(true);router.refresh() }
  catch(e){setError(e instanceof Error ? e.message : 'Could not save.')}
  finally{setBusy(false)}
 }}>
  <label>Community name<input required maxLength={100} value={form.community_name} onChange={e=>setForm({...form,community_name:e.target.value})}/></label>
  <label>Tagline<input maxLength={250} value={form.tagline} onChange={e=>setForm({...form,tagline:e.target.value})}/></label>
  <label>Logo URL<input type="url" maxLength={2048} value={form.logo_url} onChange={e=>setForm({...form,logo_url:e.target.value})}/></label><p>Use an HTTPS image URL. Leave blank to use the default logo.</p>
  <fieldset className="platform-settings"><legend>Platform attribution</legend>
   <p>Communities can keep their own identity while acknowledging the software platform underneath.</p>
   <label>Platform name<input required maxLength={100} value={form.platform_name} onChange={e=>setForm({...form,platform_name:e.target.value})}/></label>
   <label>Platform website<input type="url" maxLength={2048} placeholder="https://gatherhouse…" value={form.platform_url} onChange={e=>setForm({...form,platform_url:e.target.value})}/></label>
   <label className="platform-toggle"><input type="checkbox" checked={form.show_platform_attribution} onChange={e=>setForm({...form,show_platform_attribution:e.target.checked})}/> Show “Powered by {form.platform_name || 'Gather'}”</label>
   <small>Keep this enabled by default. A future white-label package can control whether customers may hide it.</small>
  </fieldset>
  <fieldset className="feature-release-settings"><legend>Feature releases</legend>
   <p>Choose which finished modules members can use. Staff can preview disabled modules before you release them.</p>
   <div className="feature-release-list">
    {featureDefinitions.map(feature => <label className="feature-release-row" key={feature.key}>
     <span><strong>{feature.label}</strong><small>{feature.description}</small></span>
     <span className={`feature-release-state ${form.feature_flags[feature.key] ? 'enabled' : 'disabled'}`}>
      {form.feature_flags[feature.key] ? 'Enabled' : 'Hidden'}
      <input type="checkbox" checked={form.feature_flags[feature.key]} onChange={e=>setForm({...form,feature_flags:{...form.feature_flags,[feature.key]:e.target.checked}})} aria-label={`Enable ${feature.label}`} />
     </span>
    </label>)}
   </div>
   <small>These switches control member visibility. Membership tiers and staff permissions remain separate.</small>
  </fieldset>
  <label>Welcome message<textarea maxLength={5000} value={form.welcome_text} onChange={e=>setForm({...form,welcome_text:e.target.value})}/></label>
  <label>Community guidelines<textarea maxLength={20000} value={form.guidelines} onChange={e=>setForm({...form,guidelines:e.target.value})}/></label>
  <label>Public contact email<input type="email" maxLength={254} value={form.contact_email} onChange={e=>setForm({...form,contact_email:e.target.value})}/></label>
  {error&&<p role="alert">{error}</p>}{saved&&<p role="status">Settings saved.</p>}<button className="btn btn-primary" disabled={busy}>{busy?'Saving…':'Save settings'}</button>
 </form>
}
