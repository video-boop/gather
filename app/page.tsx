import AuthPage from '@/components/AuthPage'
import { getCommunitySettings } from '@/lib/community-settings-server'
import { safeNextPath } from '@/lib/validation'
export default async function HomePage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = (await searchParams).next
  const nextPath = safeNextPath(typeof next === 'string' ? next : null)
  return <AuthPage settings={await getCommunitySettings()} nextPath={nextPath} />
}
