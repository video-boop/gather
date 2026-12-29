import { requireAdmin } from '@/lib/auth/admin'
import AdminSidebar from '@/components/admin/AdminSidebar'
import { getCommunitySettings } from '@/lib/community-settings-server'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { role } = await requireAdmin('staff')
  const settings = await getCommunitySettings()

  return (
    <div className="app">
      <AdminSidebar role={role} platformName={settings.platform_name} communityName={settings.community_name} />
      <main className="main" style={{ maxWidth: 'none' }}>{children}</main>
    </div>
  )
}
