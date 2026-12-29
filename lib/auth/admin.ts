import 'server-only'
import { staffRole, canManage, type Capability } from './permissions'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'

// Authorize at each privileged data entry point, not only in a parent layout.
export async function getAdmin(capability: Capability = 'admin') {
  const auth = await createClient()
  const { data: { user }, error } = await auth.auth.getUser()
  if (error || !user) return null
  const service = createServiceClient()
  const [{ data: profile }, { data: membership }] = await Promise.all([
    service.from('profiles').select('*').eq('id', user.id).single(),
    service.from('memberships').select('status').eq('user_id', user.id).single(),
  ])
  const role = staffRole(profile)
  if (!canManage(role, capability) || !membership || membership.status === 'suspended') return null
  return { user, service, role }
}

export async function requireAdmin(capability: Capability = 'admin') {
  const admin = await getAdmin(capability)
  if (!admin) redirect('/dashboard')
  return admin
}
