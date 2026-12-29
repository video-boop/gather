import { getAdmin } from '@/lib/auth/admin'
import { assistantActivity } from '@/lib/community-assistant-server'
import { assistantSystem, assistantTasks, parseAssistantRequest } from '@/lib/community-assistant'
import { generateText } from 'ai'
import { aiDiagnostic } from '@/lib/ai-diagnostics'
export const maxDuration = 60
export async function POST(request: Request) {
  const admin = await getAdmin()
  if (!admin) return Response.json({ error: 'Administrator access required.' }, { status: 403 })
  const raw = await request.text()
  if (raw.length > 12000) return Response.json({ error: 'Request is too large.' }, { status: 413 })
  let parsed: unknown
  try { parsed = JSON.parse(raw) } catch { return Response.json({ error: 'Invalid request.' }, { status: 400 }) }
  const input = parseAssistantRequest(parsed)
  if (!input) return Response.json({ error: 'Choose a task and keep your brief under 2,000 characters. Course descriptions need a brief.' }, { status: 400 })
  let activity
  try { activity = await assistantActivity(admin.service) }
  catch { return Response.json({ error: 'Could not load community activity. Try again.' }, { status: 503 }) }
  try {
    const { text } = await generateText({
      model: process.env.COMMUNITY_AI_MODEL || 'openai/gpt-4.1-mini',
      system: assistantSystem,
      prompt: JSON.stringify({ task: assistantTasks[input.task], administratorBrief: input.brief, activity }),
      maxOutputTokens: 1800, maxRetries: 0, abortSignal: AbortSignal.timeout(45000),
      providerOptions: { gateway: { user: admin.user.id, tags: ['community-admin-assistant'] } },
    })
    if (!text.trim()) throw new Error('Empty response')
    return Response.json({ text, activity, generatedAt: new Date().toISOString() }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const diagnostic = aiDiagnostic(error)
    console.error('Community AI generation failed', diagnostic)
    return Response.json({ diagnostic, error: 'AI generation is unavailable. Check the project’s Vercel AI Gateway connection and credits, then try again. No community changes were made.' }, { status: 503 })
  }
}
