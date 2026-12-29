export const STAFF_ROLES = ['member', 'moderator', 'course_manager', 'admin'] as const
export type StaffRole = typeof STAFF_ROLES[number]
export type Capability = 'admin' | 'moderation' | 'courses' | 'staff'
export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === 'string' && STAFF_ROLES.includes(value as StaffRole)
}
export function staffRole(profile: { is_admin?: boolean; staff_role?: string } | null): StaffRole {
  if (profile?.is_admin) return 'admin'
  return profile?.staff_role === 'moderator' || profile?.staff_role === 'course_manager' ? profile.staff_role : 'member'
}
export function canManage(role: StaffRole, capability: Capability) {
  return role === 'admin' || (capability === 'staff' && role !== 'member') ||
    (capability === 'moderation' && role === 'moderator') || (capability === 'courses' && role === 'course_manager')
}
