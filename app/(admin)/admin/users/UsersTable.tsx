'use client'

import { staffRole, type StaffRole } from '@/lib/auth/permissions'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { requestJson } from '@/lib/http'

const TIERS = ['all', 'free', 'community', 'training', 'mentorship']
const TIER_COLORS: Record<string, string> = {
  free: 'rgba(255,255,255,0.06)',
  community: 'rgba(99,68,232,0.15)',
  training: 'rgba(99,68,232,0.25)',
  mentorship: 'rgba(99,68,232,0.4)',
}
const TIER_TEXT: Record<string, string> = {
  free: 'var(--grey)',
  community: 'var(--purple)',
  training: '#a78bfa',
  mentorship: '#c4b5fd',
}

function initials(first: string, last: string) {
  return `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase()
}

export default function UsersTable({ users, initialTier, initialQ, currentUserId }: {
  users: { id: string; email: string; account_status: string; first_name: string; last_name: string; role: string | null; created_at: string; is_admin: boolean; staff_role?: string; memberships: { tier: string; status: string; stripe_subscription_id: string | null } | null }[]
  currentUserId: string
  initialTier: string
  initialQ: string
}) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [, startTransition] = useTransition()
  const [tier, setTier] = useState(initialTier)
  const [q, setQ] = useState(initialQ)
  const [loadingId, setLoadingId] = useState<string | null>(null)

  function applyFilter(newTier: string, newQ: string) {
    const params = new URLSearchParams()
    if (newTier && newTier !== 'all') params.set('tier', newTier)
    if (newQ) params.set('q', newQ)
    startTransition(() => router.push(`/admin/users?${params.toString()}`))
  }

  async function changeTier(userId: string, newTier: string) {
    setLoadingId(userId)
    setError('')
    try {
      await requestJson(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier: newTier }),
      })
      router.refresh()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save changes.') }
    finally { setLoadingId(null) }
  }

  async function toggleSuspend(userId: string, currentStatus: string) {
    setLoadingId(userId)
    const suspended = currentStatus !== 'suspended'
    setError('')
    try {
      await requestJson(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ suspended }),
      })
      router.refresh()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save changes.') }
    finally { setLoadingId(null) }
  }

  async function changeAdmin(userId: string, role: StaffRole) {
    if (!window.confirm(`Change this member’s access to ${role.replace('_', ' ')}? Admins have full access; moderators manage posts and spaces; course managers manage courses.`)) return
    setLoadingId(userId); setError('')
    try {
      await requestJson(`/api/admin/users/${userId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ staff_role: role }) })
      router.refresh()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not change admin access.') }
    finally { setLoadingId(null) }
  }

  return (
    <>
      {error && <p role="alert" style={{ color: '#f87171', marginBottom: 16 }}>{error}</p>}
      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Search by name or email…"
          value={q}
          onChange={e => {
            setQ(e.target.value)
            applyFilter(tier, e.target.value)
          }}
          style={{ padding: '8px 12px', fontSize: 13, background: 'var(--surface)', border: '0.5px solid var(--border)', borderRadius: 6, color: 'var(--white)', minWidth: 220 }}
        />
        <div style={{ display: 'inline-flex', background: 'var(--surface)', border: '0.5px solid var(--border)', borderRadius: 6, overflow: 'hidden' }}>
          {TIERS.map(t => (
            <button key={t} onClick={() => { setTier(t); applyFilter(t, q) }}
              style={{
                padding: '8px 14px', fontSize: 12, fontWeight: 500, border: 'none', cursor: 'pointer',
                background: tier === t ? 'var(--purple)' : 'transparent',
                color: tier === t ? 'var(--white)' : 'var(--grey)',
                fontFamily: 'var(--font-body)',
              }}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        <span style={{ fontSize: 12, color: 'var(--grey)', alignSelf: 'center' }}>{users.length} members</span>
      </div>

      {/* Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '0.5px solid var(--border)' }}>
                {['Member', 'Profile role', 'Account', 'Tier', 'Status', 'Joined', 'Actions'].map(h => (
                  <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', color: 'var(--grey)' }}>
                    {h.toUpperCase()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const m = u.memberships
                const isSuspended = m?.status === 'suspended'
                const isLoading = loadingId === u.id
                return (
                  <tr key={u.id} style={{ borderBottom: '0.5px solid var(--border)', opacity: isLoading ? 0.5 : 1 }}>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{
                          width: 32, height: 32, borderRadius: '50%', background: 'var(--purple)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 11, fontWeight: 700, color: 'var(--white)', flexShrink: 0,
                        }}>
                          {initials(u.first_name, u.last_name)}
                        </div>
                        <div>
                          <p style={{ fontWeight: 500 }}>{u.first_name} {u.last_name}</p><p style={{ fontSize: 11, color: 'var(--grey)' }}>{u.email}</p>
                          {staffRole(u) !== 'member' && <p style={{ fontSize: 10, color: 'var(--purple)' }}>{staffRole(u).replace('_', ' ')}</p>}
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px', color: 'var(--grey)' }}>
                      {u.role?.replace(/_/g, ' ') ?? '—'}
                    </td>
                    <td style={{ padding: '12px 16px' }}>{u.account_status}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{
                        fontSize: 10, padding: '3px 8px', borderRadius: 4, fontWeight: 600, letterSpacing: '0.05em',
                        background: TIER_COLORS[m?.tier ?? 'free'],
                        color: TIER_TEXT[m?.tier ?? 'free'],
                      }}>
                        {(m?.tier ?? 'free').toUpperCase()}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{
                        fontSize: 10, padding: '3px 8px', borderRadius: 4, fontWeight: 600,
                        background: isSuspended ? 'rgba(239,68,68,0.15)' : m?.status === 'active' ? 'rgba(34,197,94,0.1)' : 'rgba(255,255,255,0.06)',
                        color: isSuspended ? '#f87171' : m?.status === 'active' ? '#4ade80' : 'var(--grey)',
                      }}>
                        {(m?.status ?? 'free').toUpperCase()}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', color: 'var(--grey)', fontSize: 12 }}>
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <select aria-label={`Staff access for ${u.first_name} ${u.last_name}`} value={staffRole(u)} disabled={loadingId !== null || u.id === currentUserId} onChange={event => changeAdmin(u.id, event.target.value as StaffRole)}>
                          <option value="member">Member</option><option value="moderator" disabled={isSuspended}>Moderator</option><option value="course_manager" disabled={isSuspended}>Course manager</option><option value="admin" disabled={isSuspended}>Admin</option>
                        </select>
                        <select
                          value={m?.tier ?? 'free'}
                          disabled={isLoading || !!m?.stripe_subscription_id}
                          onChange={e => changeTier(u.id, e.target.value)}
                          style={{
                            padding: '4px 8px', fontSize: 11, background: 'var(--surface)',
                            border: '0.5px solid var(--border)', borderRadius: 4, color: 'var(--white)',
                            cursor: 'pointer', fontFamily: 'var(--font-body)',
                          }}
                        >
                          <option value="free">Free</option>
                          <option value="community">Community</option>
                          <option value="training">Training</option>
                          <option value="mentorship">Mentorship</option>
                        </select>
                        <button
                          disabled={isLoading || u.is_admin}
                          onClick={() => toggleSuspend(u.id, m?.status ?? 'active')}
                          style={{
                            padding: '4px 10px', fontSize: 11, border: '0.5px solid var(--border)',
                            borderRadius: 4, cursor: u.is_admin ? 'not-allowed' : 'pointer', background: 'transparent',
                            color: isSuspended ? '#4ade80' : '#f87171',
                            fontFamily: 'var(--font-body)',
                          }}
                        >
                          {isSuspended ? 'Unsuspend' : 'Suspend'}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
