'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import PlatformAttribution from '@/components/PlatformAttribution'
import ResponsiveSidebar from './ResponsiveSidebar'
import type { FeatureFlags, FeatureKey } from '@/lib/feature-flags'

interface SidebarProps {
  user: {
    firstName: string
    lastName: string
    tier: string
    avatarUrl?: string
  }
  communityName: string
  logoUrl: string
  platformName: string
  platformUrl: string
  showPlatformAttribution: boolean
  groups: { id: string; slug: string; name: string; category: string }[]
  unreadCount?: number
  isAdmin?: boolean
  featureFlags: FeatureFlags
}

const tierLabel: Record<string, string> = {
  free: 'Free',
  community: 'Community',
  training: 'Training',
  mentorship: 'Mentorship',
}

function NavItem({ href, icon, label, locked, badge, preview }: {
  href: string
  icon: string
  label: string
  locked?: boolean
  badge?: number
  preview?: boolean
}) {
  const pathname = usePathname()
  const isActive = pathname === `/${href}` || (href !== 'dashboard' && href !== 'spaces' && pathname.startsWith(`/${href}/`))

  if (locked) {
    return (
      <Link href="/upgrade" className="nav-item" aria-label={`${label} — view membership options`}>
        <span className="nav-icon">{icon}</span>
        {label}
        <span className="nav-lock">Upgrade</span>
      </Link>
    )
  }

  return (
    <Link href={`/${href}`} className={`nav-item${isActive ? ' active' : ''}`}>
      <span className="nav-icon">{icon}</span>
      {label}
      {badge ? <span className="nav-badge">{badge}</span> : null}
      {preview ? <span className="nav-lock">Preview</span> : null}
    </Link>
  )
}

export default function Sidebar({ user, isAdmin, unreadCount = 0, groups, communityName, logoUrl, platformName, platformUrl, showPlatformAttribution, featureFlags }: SidebarProps) {
  const initials = `${user.firstName[0] ?? ''}${user.lastName[0] ?? ''}`.toUpperCase()
  const categories = [...new Set(groups.map(group => group.category))]
  const released = (key: FeatureKey) => featureFlags[key] || Boolean(isAdmin)
  const preview = (key: FeatureKey) => !featureFlags[key] && Boolean(isAdmin)

  return (
    <ResponsiveSidebar label={communityName}>
      <div className="sidebar-logo">
        {logoUrl ? <img src={logoUrl} alt={communityName} style={{ width: 140, height: 'auto' }} /> : <Image
          src="/assets/gather-logo-white.png"
          alt={communityName}
          width={140}
          height={36}
          style={{ width: 140, height: 'auto' }}
        />}
      </div>

      <div className="sidebar-section"><div className="sidebar-label">Community</div><NavItem href="dashboard" icon="⌂" label="Home Feed" />{released('groups') && <NavItem href="spaces" icon="◈" label="Explore groups" preview={preview('groups')} />}{released('events') && <NavItem href="events" icon="◷" label="Gatherings" preview={preview('events')} />}{released('courses') && <NavItem href="courses" icon="▶" label="Course library" preview={preview('courses')} />}{released('teams') && <NavItem href="churches" icon="◆" label="Gathering Places" preview={preview('teams')} />}</div>
      {released('groups') && categories.map(category => <div key={category} className="sidebar-section"><div className="sidebar-label">{category}</div>{groups.filter(group => group.category === category).map(group => <NavItem key={group.id} href={`spaces/${group.slug}`} icon="◎" label={group.name} preview={preview('groups')} />)}</div>)}

      {/* Other nav */}
      <div className="sidebar-section">
        <div className="sidebar-label">Discover</div>
        <NavItem href="community-info" icon="ⓘ" label="Guidelines & contact" />
        {released('directory') && <NavItem href="directory" icon="◈" label="Directory" preview={preview('directory')} />}
        <NavItem href="messages" icon="✉" label="Messages" />
        {released('scheduled_posts') && <NavItem href="scheduled" icon="◷" label="Scheduled posts" preview={preview('scheduled_posts')} />}
        <NavItem href="notifications" icon="◉" label="Notifications" badge={unreadCount} />
        {isAdmin && <NavItem href="admin" icon="◆" label="Admin" />}
      </div>

      {/* Footer */}
      <div className="sidebar-footer">
        <PlatformAttribution communityName={communityName} platformName={platformName} platformUrl={platformUrl} visible={showPlatformAttribution} compact />
        <Link href="/settings" className="member-chip">
          <div className="avatar md">
            {user.avatarUrl
              ? <img src={user.avatarUrl} alt={initials} />
              : initials
            }
          </div>
          <div className="member-info">
            <p>{user.firstName} {user.lastName}</p>
            <span>{tierLabel[user.tier] ?? 'Member'}</span>
          </div>
          <span className="tier-chip">{tierLabel[user.tier] ?? 'Free'}</span>
        </Link>
      </div>
    </ResponsiveSidebar>
  )
}
