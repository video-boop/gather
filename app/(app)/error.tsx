'use client'

export default function CommunityError({ reset }: { reset: () => void }) {
  return <div style={{ padding: 32 }} role="alert">
    <h1>We couldn’t load this page</h1>
    <p style={{ margin: '16px 0' }}>Please try again. Your changes may not have been saved.</p>
    <button className="btn btn-primary" onClick={reset}>Try again</button>
  </div>
}
