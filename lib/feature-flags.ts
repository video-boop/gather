export const FEATURE_KEYS = ['groups', 'events', 'courses', 'directory', 'teams', 'scheduled_posts'] as const

export type FeatureKey = typeof FEATURE_KEYS[number]
export type FeatureFlags = Record<FeatureKey, boolean>

export const defaultFeatureFlags: FeatureFlags = {
  groups: true,
  events: true,
  courses: true,
  directory: true,
  teams: true,
  scheduled_posts: true,
}

export const featureDefinitions: { key: FeatureKey; label: string; description: string }[] = [
  { key: 'groups', label: 'Community groups', description: 'Group directory, group feeds, follows, and group discussions.' },
  { key: 'events', label: 'Gatherings', description: 'Public Gathering discovery, submissions, registration links, and details.' },
  { key: 'courses', label: 'Course library', description: 'Published community courses, video lessons, quizzes, and progress.' },
  { key: 'directory', label: 'Member directory', description: 'Member browsing and public community profile discovery.' },
  { key: 'teams', label: 'Gathering Places', description: 'Private church workspaces with Rooms, Sessions, training, and team management.' },
  { key: 'scheduled_posts', label: 'Scheduled posts', description: 'Member post scheduling, bulk queues, and automatic publishing.' },
]

export function parseFeatureFlags(value: unknown): FeatureFlags {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Check feature release controls.')
  const input = value as Record<string, unknown>
  const flags = { ...defaultFeatureFlags }
  for (const key of FEATURE_KEYS) {
    if (input[key] === undefined) continue
    if (typeof input[key] !== 'boolean') throw new Error(`Choose whether ${key.replaceAll('_', ' ')} is enabled.`)
    flags[key] = input[key]
  }
  return flags
}
