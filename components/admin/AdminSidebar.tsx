'use client'

import { type StaffRole } from '@/lib/auth/permissions'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import ResponsiveSidebar from '@/components/layout/ResponsiveSidebar'

const nav = [
  { label: 'Overview', href: '/admin', icon: '◈' },
  { label: 'Users', href: '/admin/users', icon: '◎' },
  { label: 'Memberships', href: '/admin/memberships', icon: '◇' },
  { label: 'Posts', href: '/admin/posts', icon: '▤' },
  { label: 'Reports', href: '/admin/reports', icon: '⚑' },
  { label: 'Gatherings', href: '/admin/events', icon: '◷' },
  { label: 'Courses', href: '/admin/courses', icon: '▶' },
  { label: 'Spaces', href: '/admin/spaces', icon: '▦' },
  { label: 'AI Assistant', href: '/admin/assistant', icon: '✦' },
  { label: 'Settings', href: '/admin/settings', icon: '⚙' },
  { label: 'Analytics', href: '/admin/analytics', icon: '◉' },
]

export default function AdminSidebar({ role, platformName, communityName }: { role: StaffRole; platformName: string; communityName: string }) {
  const pathname = usePathname()

  return (
    <ResponsiveSidebar label={`${communityName} admin`}>
      <div style={{ padding: '24px 20px 16px' }}>
        <p style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', color: 'var(--purple)', marginBottom: 4 }}>
          {platformName.toUpperCase()}
        </p>
        <p className="font-display" style={{ fontSize: 18, letterSpacing: '0.06em', color: 'var(--white)' }}>
          {communityName.toUpperCase()} ADMIN
        </p>
      </div>

      <nav style={{ flex: 1, padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {nav.filter(item => role === 'admin' || (role === 'moderator' && ['/admin/posts', '/admin/reports', '/admin/spaces'].includes(item.href)) || (role === 'course_manager' && item.href === '/admin/courses')).map(item => {
          const active = item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href)
          return (
            <Link key={item.href} href={item.href} style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 10px',
              borderRadius: 6,
              fontSize: 13,
              fontWeight: 500,
              color: active ? 'var(--white)' : 'var(--grey)',
              background: active ? 'rgba(99,68,232,0.15)' : 'transparent',
              textDecoration: 'none',
              transition: 'all 0.15s',
            }}>
              <span style={{ color: active ? 'var(--purple)' : 'var(--grey)', fontSize: 14 }}>{item.icon}</span>
              {item.label}
            </Link>
          )
        })}
      </nav>

      <div style={{ padding: '16px 12px', borderTop: '0.5px solid var(--border)' }}>
        <Link href="/dashboard" style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 10px',
          fontSize: 12,
          color: 'var(--grey)',
          textDecoration: 'none',
        }}>
          ← Back to Community
        </Link>
      </div>
    </ResponsiveSidebar>
  )
}
