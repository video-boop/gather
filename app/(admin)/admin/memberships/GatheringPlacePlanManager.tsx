'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  GATHERING_PLACE_PLAN_KEYS,
  GATHERING_PLACE_PLANS,
  GATHERING_PLACE_STATUSES,
  type GatheringPlacePlanKey,
  type GatheringPlaceStatus,
} from '@/lib/organizations'

export type ManagedGatheringPlacePlan = {
  id: string
  name: string
  ownerName: string
  planKey: GatheringPlacePlanKey
  status: GatheringPlaceStatus
  sponsoredMemberLimit: number
  source: string
  memberCount: number
}

export default function GatheringPlacePlanManager({ plans }: { plans: ManagedGatheringPlacePlan[] }) {
  const router = useRouter()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function save(plan: ManagedGatheringPlacePlan, form: FormData) {
    setBusyId(plan.id)
    setError('')
    try {
      const response = await fetch(`/api/admin/organization-entitlements/${plan.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan_key: form.get('plan_key'),
          status: form.get('status'),
          sponsored_member_limit: Number(form.get('sponsored_member_limit')),
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Could not update the Gathering Place plan.')
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update the Gathering Place plan.')
    } finally {
      setBusyId(null)
    }
  }

  return <section className="card" style={{ marginBottom: 20, padding: 20 }}>
    <p style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em' }}>GATHERING PLACE PLANS</p>
    <p style={{ color: 'var(--grey)', margin: '8px 0 16px' }}>The owner sponsors these features and seats. Team members may keep free personal accounts or upgrade independently.</p>
    {error && <p role="alert" className="form-error">{error}</p>}
    <div style={{ display: 'grid', gap: 12 }}>
      {plans.map(plan => <form key={plan.id} action={form => save(plan, form)} className="card" style={{ padding: 16, display: 'grid', gridTemplateColumns: 'minmax(180px, 1.5fr) repeat(3, minmax(130px, 1fr)) auto', gap: 12, alignItems: 'end' }}>
        <div><strong>{plan.name}</strong><p style={{ color: 'var(--grey)', fontSize: 12 }}>{plan.ownerName} · {plan.memberCount} sponsored members · {plan.source}</p></div>
        <label>Plan<select name="plan_key" defaultValue={plan.planKey}>{GATHERING_PLACE_PLAN_KEYS.map(key => <option value={key} key={key}>{GATHERING_PLACE_PLANS[key].name} · ${GATHERING_PLACE_PLANS[key].monthlyPrice}/mo</option>)}</select></label>
        <label>Status<select name="status" defaultValue={plan.status}>{GATHERING_PLACE_STATUSES.map(status => <option value={status} key={status}>{status.replace('_', ' ')}</option>)}</select></label>
        <label>Sponsored seats<input name="sponsored_member_limit" type="number" min={1} max={10000} defaultValue={plan.sponsoredMemberLimit} /></label>
        <button className="btn btn-primary btn-sm" disabled={busyId !== null}>{busyId === plan.id ? 'Saving…' : 'Save plan'}</button>
      </form>)}
      {!plans.length && <p>No Gathering Places have been created yet.</p>}
    </div>
  </section>
}
