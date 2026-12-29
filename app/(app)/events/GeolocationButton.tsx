'use client'

import { useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

export default function GeolocationButton({ active }: { active: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function locate() {
    if (!navigator.geolocation) { setError('Location is unavailable in this browser.'); return }
    setLoading(true)
    setError('')
    navigator.geolocation.getCurrentPosition(position => {
      const next = new URLSearchParams(searchParams.toString())
      next.set('lat', position.coords.latitude.toFixed(6))
      next.set('lng', position.coords.longitude.toFixed(6))
      next.set('sort', 'nearby')
      router.push(`${pathname}?${next.toString()}`)
      setLoading(false)
    }, () => { setError('Location permission was not granted.'); setLoading(false) }, { enableHighAccuracy: false, timeout: 10000 })
  }

  return <div className="events-geolocation"><button className="btn btn-ghost btn-sm" type="button" onClick={locate} disabled={loading}>{loading ? 'Finding you…' : active ? '✓ Location added' : '⌖ Use my location'}</button>{error && <small role="alert">{error}</small>}</div>
}
