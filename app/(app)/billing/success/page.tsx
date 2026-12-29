import Link from 'next/link'

export default function BillingSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ tier?: string }>
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '80vh', padding: '40px 24px' }}>
      <div style={{ textAlign: 'center', maxWidth: 480 }}>
        <div style={{
          width: 64, height: 64, borderRadius: '50%',
          background: 'rgba(99,68,232,0.15)',
          border: '1px solid rgba(99,68,232,0.3)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 24px', fontSize: 28,
        }}>
          ✓
        </div>

        <h1 className="font-display" style={{ fontSize: 36, letterSpacing: '0.04em', marginBottom: 12 }}>
          MEMBERSHIP UNLOCKED
        </h1>
        <p style={{ color: 'var(--grey)', lineHeight: 1.6, marginBottom: 32 }}>
          Welcome to the community. Your membership is now active and all features are unlocked.
        </p>

        <div className="card" style={{ textAlign: 'left', marginBottom: 24 }}>
          <p className="right-card-title">What&apos;s unlocked</p>
          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              'Full community feed access',
              'All spaces unlocked',
              'Member directory',
              'Permanent Gathering replays',
            ].map(f => (
              <li key={f} style={{ fontSize: 13, display: 'flex', gap: 8 }}>
                <span style={{ color: 'var(--purple)' }}>✓</span> {f}
              </li>
            ))}
          </ul>
        </div>

        <Link href="/dashboard">
          <button className="btn btn-primary btn-full">Go to Dashboard →</button>
        </Link>
      </div>
    </div>
  )
}
