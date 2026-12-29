'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import RichEditor from '@/components/editor/RichEditor'
import type { JSONContent } from '@tiptap/react'
import Image from 'next/image'
import Link from 'next/link'
import ScheduleFields from './ScheduleFields'
import { useBrowserTimezone } from './useBrowserTimezone'
import { scheduleInstant } from '@/lib/scheduling'

interface ExistingPost { id: string; body: string; content?: JSONContent | null; image_paths?: string[]; updated_at?: string | null }
export default function PostComposer({ userId, spaceId, groups = [], existing, onDone, schedulingEnabled = true }: {
  userId: string; spaceId?: string; groups?: { id: string; name: string }[]; existing?: ExistingPost; onDone?: () => void; schedulingEnabled?: boolean
}) {
  const [scheduled, setScheduled] = useState(false)
  const [scheduleTime, setScheduleTime] = useState('')
  const defaultZone = useBrowserTimezone()
  const [selectedZone, setZone] = useState<string | null>(null)
  const zone = selectedZone ?? defaultZone
  const [success, setSuccess] = useState('')
  const [selectedGroup, setSelectedGroup] = useState('profile')
  const [body, setBody] = useState(existing?.body ?? '')
  const [content, setContent] = useState<JSONContent | null>(existing?.content ?? null)
  const [files, setFiles] = useState<File[]>([])
  const [paths, setPaths] = useState(existing?.image_paths ?? [])
  const [version, setVersion] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()
  const [supabase] = useState(createClient)

  async function handlePost() {
    if (loading || (!body.trim() && !files.length && !paths.length)) return
    setLoading(true); setError(''); setSuccess('')
    const uploaded: string[] = []
    try {
      const resolvedSpaceId = spaceId ?? (selectedGroup === 'profile' ? null : selectedGroup)
      if (!existing && resolvedSpaceId === '') throw new Error('Choose where to post.')
      if (body.length > 20000 || JSON.stringify(content).length > 90000) throw new Error('Your post is too long. Please shorten it.')
      if (scheduled && !existing && resolvedSpaceId === null) throw new Error('Scheduled posts currently require a Room. Turn off scheduling to post to your profile.')
      const scheduledAt = scheduled && !existing ? scheduleInstant(scheduleTime, zone) : null
      if (scheduledAt && Date.parse(scheduledAt) <= Date.now() + 60000) throw new Error('Choose a time at least one minute in the future.')
      const id = existing?.id ?? crypto.randomUUID()
      for (const file of files) {
        const ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' } as Record<string, string>)[file.type]
        if (!ext || file.size > 5242880) throw new Error('Use JPG, PNG, WebP or GIF photos up to 5 MB each.')
        const path = `${userId}/${id}/${crypto.randomUUID()}.${ext}`
        const result = await supabase.storage.from('post-images').upload(path, file, { contentType: file.type, upsert: false })
        if (result.error) throw new Error('A photo could not upload. Your draft is still here; please try again.')
        uploaded.push(path)
      }
      const values = { body: body.trim(), content, image_paths: [...paths, ...uploaded], updated_at: new Date().toISOString() }
      let result
      if (existing) {
        let query = supabase.from('posts').update(values).eq('id', id).eq('author_id', userId)
        query = existing.updated_at ? query.eq('updated_at', existing.updated_at) : query.is('updated_at', null)
        result = await query.select('id').single()
      } else if (scheduledAt) {
        result = await supabase.from('scheduled_posts').insert({ id, author_id: userId, space_id: resolvedSpaceId, body: values.body, content: values.content, image_paths: values.image_paths, scheduled_at: scheduledAt }).select('id').single()
      } else {
        result = await supabase.from('posts').insert({ body: values.body, content: values.content, image_paths: values.image_paths, id, author_id: userId, space_id: resolvedSpaceId, post_type: 'post' }).select('id').single()
      }
      if (result.error) throw new Error(existing ? 'Could not save. The post may have changed or your access expired. Copy your draft before refreshing.' : 'Could not publish. Your draft is still here; please try again.')
      setBody(''); setContent(null); setFiles([]); setPaths([]); setVersion(v => v + 1)
      setSuccess(scheduledAt ? 'Post scheduled. Manage it in Scheduled posts.' : 'Post saved.')
      router.refresh(); onDone?.()
    } catch (err) {
      if (uploaded.length) await supabase.storage.from('post-images').remove(uploaded)
      setError(err instanceof Error ? err.message : 'Could not save your post. Please try again.')
    } finally { setLoading(false) }
  }

  return <div className="composer">
    {!spaceId && !existing && <label className="post-group-select">Post to <select aria-label="Post destination" value={selectedGroup} disabled={loading} onChange={e => { setSelectedGroup(e.target.value); if (e.target.value === 'profile') setScheduled(false) }}><option value="profile">My profile · Community members</option>{groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</select></label>}
    {!existing && <p className="attachment-hint">{!spaceId && selectedGroup === 'profile' ? 'Visible to signed-in community members on your profile and in Home Feed.' : 'Visible only to members with access to this Room.'}</p>}
    <RichEditor mentions key={version} initialContent={existing?.content} initialText={existing?.body} disabled={loading} onChange={(json, text) => { setContent(json); setBody(text) }} />
    <div className="post-attachments">{paths.map(path => <div key={path}><Image src={`/api/post-images/${path}`} alt="Attached photo" width={160} height={100} unoptimized /><button type="button" disabled={loading} onClick={() => setPaths(paths.filter(p => p !== path))}>Remove photo</button></div>)}{files.map((file, i) => <div key={`${file.name}-${i}`}><span>{file.name}</span><button type="button" disabled={loading} onClick={() => setFiles(files.filter((_, n) => n !== i))}>Remove</button></div>)}</div>
    {!existing && schedulingEnabled && (spaceId || selectedGroup !== 'profile') && <div className="post-schedule"><label><input type="checkbox" checked={scheduled} disabled={loading} onChange={e=>setScheduled(e.target.checked)} /> Schedule for later</label>{scheduled && <ScheduleFields value={scheduleTime} zone={zone} disabled={loading} onChange={setScheduleTime} onZoneChange={setZone} />}<Link href="/scheduled">Scheduled posts & batch planner →</Link></div>}
    {!existing && schedulingEnabled && !spaceId && selectedGroup === 'profile' && <p className="attachment-hint">Profile posts publish immediately. Scheduling is currently available for Rooms.</p>}
    <div className="composer-footer show">
      <label className="tool-btn">📷 Photos<input aria-label="Attach photos" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" disabled={loading} onChange={e => {
        const selected = Array.from(e.target.files ?? []); e.target.value = ''
        if (selected.length + files.length + paths.length > 4) { setError('Choose up to 4 photos per post.'); return }
        if (selected.some(f => !['image/jpeg','image/png','image/webp','image/gif'].includes(f.type) || f.size > 5242880)) { setError('Use JPG, PNG, WebP or GIF photos up to 5 MB each.'); return }
        setError(''); setFiles([...files, ...selected])
      }} /></label>
      <div style={{ display: 'flex', gap: 8 }}>
        {existing && <button type="button" className="tool-btn" disabled={loading} onClick={onDone}>Cancel</button>}
        <button type="button" className="post-btn" onClick={handlePost} disabled={loading || (!body.trim() && !files.length && !paths.length) || (!existing && !spaceId && !selectedGroup)}>{loading ? 'Saving…' : existing ? 'Save changes' : scheduled ? 'Schedule post' : 'Post'}</button>
      </div>
    </div>
    <p className="attachment-hint">Up to 4 photos · 5 MB each · visible to members with access to this post</p>
    {success && <p role="status">{success}</p>}
    {error && <p role="alert" className="post-error">{error}</p>}
  </div>
}
