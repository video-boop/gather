'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { JSONContent } from '@tiptap/react'
import { createClient } from '@/lib/supabase/client'
import { dailySchedule,localSchedule,scheduleInstant } from '@/lib/scheduling'
import RichEditor from '@/components/editor/RichEditor'
import RichContent from '@/components/editor/RichContent'
import ScheduleFields from './ScheduleFields'
import { useBrowserTimezone } from './useBrowserTimezone'

type QueuedPost={id:string;space_id:string;body:string;content:JSONContent|null;image_paths:string[];scheduled_at:string;published_at:string|null;cancelled:boolean;last_error:string|null;updated_at:string}
type Group={id:string;name:string}
function EditScheduled({post,zone,onClose}:{post:QueuedPost;zone:string;onClose:()=>void}) {
 const [body,setBody]=useState(post.body)
 const [content,setContent]=useState(post.content)
 const [time,setTime]=useState(localSchedule(post.scheduled_at,zone))
 const [editZone,setZone]=useState(zone)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const router=useRouter()
 return <div className="scheduled-edit"><RichEditor mentions initialContent={post.content} initialText={post.body} onChange={(doc,text)=>{setContent(doc);setBody(text)}} disabled={busy}/><ScheduleFields value={time} zone={editZone} onChange={setTime} onZoneChange={setZone} disabled={busy}/><p>Existing photos are kept with this post.</p><button className="post-btn" disabled={busy} onClick={async()=>{
  setBusy(true);setError('')
  try {
   const scheduled_at=scheduleInstant(time,editZone)
   if(Date.parse(scheduled_at)<=Date.now()+60000) throw new Error('Choose a time at least one minute in the future.')
   if(body.length>20000||(!body.trim()&&!post.image_paths.length)||JSON.stringify(content).length>90000) throw new Error('Check your post length and content.')
   const {error}=await createClient().from('scheduled_posts').update({body:body.trim(),content,scheduled_at,cancelled:false,updated_at:new Date().toISOString()}).eq('id',post.id).eq('updated_at',post.updated_at).is('published_at',null).select('id').single()
   if(error) throw new Error('Could not save. The post may have published or changed. Copy your draft before refreshing.')
   router.refresh();onClose()
  } catch(err){setError(err instanceof Error?err.message:'Could not save.')}
  finally{setBusy(false)}
 }}>{busy?'Saving…':'Save schedule'}</button> <button className="tool-btn" disabled={busy} onClick={onClose}>Close</button>{error&&<p role="alert">{error}</p>}</div>
}
export default function ScheduledPosts({userId,posts,groups}:{userId:string;posts:QueuedPost[];groups:Group[]}) {
 const defaultZone=useBrowserTimezone()
 const [selectedZone,setZone]=useState<string|null>(null)
 const zone=selectedZone??defaultZone
 const [start,setStart]=useState('')
 const [time,setTime]=useState('09:00')
 const [group,setGroup]=useState('')
 const [batch,setBatch]=useState('')
 const [preview,setPreview]=useState<{id:string;body:string;scheduled_at:string}[]>([])
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 const [editing,setEditing]=useState<string|null>(null)
 const [filter,setFilter]=useState('upcoming')
 const router=useRouter()
 function invalidate(){setPreview([]);setMessage('')}
 let displayZone=zone
 try { new Intl.DateTimeFormat('en',{timeZone:zone}) } catch { displayZone=defaultZone }
 const pending=posts.filter(p=>!p.published_at&&!p.cancelled).sort((a,b)=>a.scheduled_at.localeCompare(b.scheduled_at))
 const visible=filter==='upcoming'?pending:posts.filter(p=>p.published_at||p.cancelled)
 return <div className="scheduled-page"><p><Link href="/dashboard">Compose a post →</Link></p><p>Queued posts are private to you until published. Publication normally occurs within a minute of the selected time; service interruptions can delay it. Group access is checked again at publication.</p>
 <details className="batch-planner"><summary>Plan a daily content batch</summary><p>Paste up to 60 posts, separated by a line containing three hyphens (---). You’ll review dates before scheduling. This batch tool imports text; use the feed composer to schedule posts with photos.</p>
 <label>Group<select value={group} disabled={busy} onChange={e=>{setGroup(e.target.value);invalidate()}}><option value="">Choose a group</option>{groups.map(g=><option value={g.id} key={g.id}>{g.name}</option>)}</select></label>
 <ScheduleFields value={start?`${start}T${time}`:''} zone={zone} disabled={busy} onChange={value=>{const [date,clock]=value.split('T');setStart(date??'');setTime(clock??'09:00');invalidate()}} onZoneChange={value=>{setZone(value);invalidate()}}/>
 <label>Daily posts<textarea aria-label="Daily posts" rows={10} maxLength={300000} value={batch} disabled={busy} placeholder={'Day one content\n---\nDay two content'} onChange={e=>{setBatch(e.target.value);invalidate()}}/></label>
 <button className="tool-btn" disabled={busy} onClick={()=>{
  try {
   if(!group) throw new Error('Choose a group.')
   const bodies=batch.split(/^\s*---\s*$/m).map(s=>s.trim()).filter(Boolean)
   if(bodies.some(body=>body.length>20000)) throw new Error('Each post must be at most 20,000 characters.')
   const dates=dailySchedule(start,time,zone,bodies.length)
   if(dates.some(d=>Date.parse(d)<=Date.now()+60000)) throw new Error('Choose a future start date and time.')
   setPreview(bodies.map((body,i)=>({id:crypto.randomUUID(),body,scheduled_at:dates[i]})));setMessage('')
  } catch(err){setPreview([]);setMessage(err instanceof Error?err.message:'Check your batch.')}
 }}>Preview schedule</button>
 {preview.length>0&&<div><h2>Review {preview.length} daily posts</h2><ol className="schedule-preview">{preview.map(p=><li key={p.id}><strong>{new Date(p.scheduled_at).toLocaleString(undefined,{timeZone:displayZone})} · {zone}</strong><p>{p.body}</p></li>)}</ol><button className="post-btn" disabled={busy} onClick={async()=>{
  setBusy(true);setMessage('')
  try {
   if(preview.some(p=>Date.parse(p.scheduled_at)<=Date.now()+60000)) throw new Error('The start time has passed. Update the date and preview again.')
   const db=createClient()
   const {error}=await db.from('scheduled_posts').insert(preview.map(p=>({...p,author_id:userId,space_id:group})))
   if(error){const saved=await db.from('scheduled_posts').select('id').in('id',preview.map(p=>p.id));if(saved.error||saved.data?.length!==preview.length) throw new Error('Could not confirm the batch. Check your queue before trying again; your draft remains here.')}
   setMessage(`${preview.length} posts scheduled.`);setPreview([]);setBatch('');router.refresh()
  } catch(err){setMessage(err instanceof Error?err.message:'Could not schedule.')}
  finally{setBusy(false)}
 }}>{busy?'Scheduling…':`Schedule these ${preview.length} posts`}</button></div>}
 </details>
 {message&&<p role="status">{message}</p>}
 <div className="queue-header"><h2>Your queue ({pending.length})</h2><select aria-label="Queue filter" value={filter} onChange={e=>setFilter(e.target.value)}><option value="upcoming">Upcoming & needs attention</option><option value="history">Published & cancelled</option></select><button className="tool-btn" onClick={()=>router.refresh()}>Refresh queue</button></div>
 {!visible.length&&<p>No posts in this view.</p>}
 {visible.map(post=><article key={post.id} className="queued-post"><p><strong>{groups.find(g=>g.id===post.space_id)?.name??'Unavailable group'}</strong> · {post.published_at?'Published':post.cancelled?'Cancelled':post.last_error?'Needs attention':'Scheduled'}</p><p>{new Date(post.scheduled_at).toLocaleString(undefined,{timeZone:displayZone})} · {zone}</p>{post.last_error&&!post.cancelled&&<p role="alert">{post.last_error}</p>}
 {editing===post.id?<EditScheduled post={post} zone={displayZone} onClose={()=>setEditing(null)}/>:<><RichContent content={post.content} fallback={post.body}/>{post.image_paths.length>0&&<p>{post.image_paths.length} attached photos</p>}{post.published_at?<Link href={`/posts/${post.id}`}>View published post →</Link>:<div><button className="tool-btn" disabled={busy} onClick={()=>setEditing(post.id)}>{post.cancelled?'Reschedule':'Edit / reschedule'}</button>{!post.cancelled&&<button className="tool-btn" disabled={busy} onClick={async()=>{
 setBusy(true);setMessage('');try{const {error}=await createClient().from('scheduled_posts').update({cancelled:true,updated_at:new Date().toISOString()}).eq('id',post.id).eq('updated_at',post.updated_at).is('published_at',null).select('id').single();if(error)throw error;router.refresh()}catch{setMessage('Could not cancel. Refresh to check whether this post has already published.')}finally{setBusy(false)}
 }}>Cancel schedule</button>}</div>}</>}
 </article>)}<p className="attachment-hint">Showing your most recent 200 scheduled posts. Times shown in {zone}.</p></div>
}
