'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type BillingCycle = 'monthly' | 'annual'

const tiers = [
  {
    id: 'community',
    name: 'Community',
    price: { monthly: 19, annual: 16 },
    description: 'Full community access for every church production pro.',
    features: [
      'Full community feed',
      'Private Gathering Place + team invites',
      'All spaces unlocked',
      'Regional chapters',
      'Member directory',
      'Permanent Gathering replays',
      'Full member profile',
    ],
    featured: false,
    applicationOnly: false,
  },
  {
    id: 'training',
    name: 'Community + Training',
    price: { monthly: 39, annual: 32 },
    description: 'Everything in Community, plus the full training library.',
    features: [
      'Everything in Community',
      'Full training library',
      'Courses + learning paths',
      'Downloads, templates, gear guides',
      'Progress tracking',
      'Partner content access',
    ],
    featured: true,
    applicationOnly: false,
  },
  {
    id: 'mentorship',
    name: 'Mentorship',
    price: { monthly: null, annual: null },
    description: 'Application-only. Limited seats. Direct access to your mentor.',
    features: [
      'Everything in Training',
      'Private mentorship space',
      'Monthly group coaching calls',
      'Direct access to your mentor',
      'Quarterly 1:1 session',
    ],
    featured: false,
    applicationOnly: true,
  },
]

export default function UpgradePage() {
  const router = useRouter()
  const [cycle, setCycle] = useState<BillingCycle>('monthly')
  const [loading, setLoading] = useState<string | null>(null)

  async function handleCheckout(tierId: string) {
    setLoading(tierId)
    try {
    const res = await fetch('/api/stripe/create-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tier: tierId, billing_cycle: cycle }),
    })
    const data = await res.json()
    if (data.url) {
      window.location.assign(data.url)
    } else {
      alert(data.error ?? 'Something went wrong. Please try again.')
      setLoading(null)
    }
    } catch { alert('Could not start checkout. Please try again.'); setLoading(null) }
  }

  return (
    <>
      <div className="feed-header">
        <h1 className="feed-title">Upgrade Your <span>Membership</span></h1>
      </div>

      <div style={{ padding: '32px 24px 60px' }}>
        {/* Billing toggle */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 0, marginBottom: 40 }}>
          <div style={{
            display: 'inline-flex',
            background: 'var(--surface)',
            border: '0.5px solid var(--border)',
            borderRadius: 6,
            overflow: 'hidden',
          }}>
            {(['monthly', 'annual'] as BillingCycle[]).map(c => (
              <button
                key={c}
                onClick={() => setCycle(c)}
                style={{
                  padding: '8px 20px',
                  fontSize: 13,
                  fontWeight: 500,
                  border: 'none',
                  cursor: 'pointer',
                  background: cycle === c ? 'var(--purple)' : 'transparent',
                  color: cycle === c ? 'var(--white)' : 'var(--grey)',
                  fontFamily: 'var(--font-body)',
                  transition: 'all 0.15s',
                }}
              >
                {c === 'monthly' ? 'Monthly' : 'Annual'}
                {c === 'annual' && (
                  <span style={{
                    marginLeft: 6, fontSize: 10, background: 'rgba(255,255,255,0.15)',
                    padding: '1px 5px', borderRadius: 3,
                  }}>
                    2 months free
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16, maxWidth: 920, margin: '0 auto' }}>
          {tiers.map(tier => (
            <div key={tier.id} className="card" style={{
              border: tier.featured ? '1.5px solid var(--purple)' : '0.5px solid var(--border)',
              padding: 24,
              position: 'relative',
            }}>
              {tier.featured && (
                <span style={{
                  position: 'absolute', top: -10, left: '50%', transform: 'translateX(-50%)',
                  background: 'var(--purple)', color: 'var(--white)', fontSize: 10, fontWeight: 600,
                  padding: '3px 12px', borderRadius: 10, letterSpacing: '0.08em', whiteSpace: 'nowrap',
                }}>
                  MOST POPULAR
                </span>
              )}

              <h3 className="font-display" style={{ fontSize: 20, letterSpacing: '0.04em', marginBottom: 6 }}>
                {tier.name.toUpperCase()}
              </h3>
              <p style={{ fontSize: 12, color: 'var(--grey)', marginBottom: 20, lineHeight: 1.5 }}>{tier.description}</p>

              {tier.applicationOnly ? (
                <div style={{ marginBottom: 20 }}>
                  <p style={{ fontSize: 22, fontWeight: 500 }}>Application Only</p>
                  <p style={{ fontSize: 12, color: 'var(--grey)', marginTop: 4 }}>Limited seats available</p>
                </div>
              ) : (
                <div style={{ marginBottom: 20 }}>
                  <span style={{ fontSize: 32, fontWeight: 500 }}>
                    ${cycle === 'monthly' ? tier.price.monthly : tier.price.annual}
                  </span>
                  <span style={{ fontSize: 13, color: 'var(--grey)' }}>/mo</span>
                  {cycle === 'annual' && (
                    <p style={{ fontSize: 11, color: 'var(--grey)', marginTop: 2 }}>
                      Billed ${((tier.price.annual ?? 0) * 12).toFixed(0)}/year
                    </p>
                  )}
                </div>
              )}

              <ul style={{ listStyle: 'none', marginBottom: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {tier.features.map(f => (
                  <li key={f} style={{ fontSize: 13, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <span style={{ color: 'var(--purple)', flexShrink: 0 }}>✓</span>
                    {f}
                  </li>
                ))}
              </ul>

              <button
                className={`btn ${tier.featured ? 'btn-primary' : 'btn-ghost'} btn-full`}
                style={{ fontSize: 13 }}
                disabled={loading === tier.id}
                onClick={() => tier.applicationOnly
                  ? window.open(process.env.NEXT_PUBLIC_CONTACT_EMAIL ? `mailto:${process.env.NEXT_PUBLIC_CONTACT_EMAIL}?subject=Mentorship Application` : '/community-info', '_blank')
                  : handleCheckout(tier.id)
                }
              >
                {loading === tier.id
                  ? <span className="spinner" />
                  : tier.applicationOnly
                    ? 'Apply for Mentorship →'
                    : `Get ${tier.name} →`
                }
              </button>
            </div>
          ))}
        </div>

        <p style={{ textAlign: 'center', fontSize: 12, color: 'rgba(255,255,255,0.25)', marginTop: 32 }}>
          Secure payment via Stripe · Cancel anytime · No hidden fees
        </p>
      </div>
    </>
  )
}
