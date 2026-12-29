import { requireAdmin } from '@/lib/auth/admin'
import Assistant from './Assistant'
export default async function AssistantPage() {
  await requireAdmin()
  return <div className="explore-page"><h1>AI Assistant</h1><p>Turn community activity into a useful next step.</p><Assistant /></div>
}
