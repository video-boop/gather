'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { requestJson } from '@/lib/http'
export default function LessonComplete({ lessonId, complete }: { lessonId: string; complete: boolean }) {
 const router = useRouter()
 const [busy, setBusy] = useState(false)
 const [error, setError] = useState('')
 async function toggle() {
  setBusy(true); setError('')
  try { await requestJson('/api/courses/progress', { method: complete ? 'DELETE' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lessonId }) }); router.refresh() }
  catch { setError('Could not save progress. Please try again.') }
  finally { setBusy(false) }
 }
 return <><button className="btn btn-primary" disabled={busy} onClick={toggle}>{busy ? 'Saving…' : complete ? 'Mark as incomplete' : 'Mark lesson complete'}</button>{error && <p role="alert">{error}</p>}</>
}
