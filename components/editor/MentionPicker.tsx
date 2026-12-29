'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
export default function MentionPicker({ onSelect }: { onSelect: (id: string, label: string) => void }) {
 const [query, setQuery] = useState('')
 const [members, setMembers] = useState<{ id: string; first_name: string; last_name: string }[]>([])
 const [message, setMessage] = useState('Search by first name to tag a member.')
 const [busy, setBusy] = useState(false)
 async function search() {
   setBusy(true)
   try {
     const term = query.trim().replace(/[%_\\]/g, '').slice(0, 60)
     if (!term) { setMembers([]); setMessage('Enter a first name.'); return }
     const { data, error } = await createClient().from('profiles').select('id,first_name,last_name').ilike('first_name', `%${term}%`).order('first_name').limit(10)
     if (error) throw error
     setMembers(data ?? []); setMessage(data?.length ? 'Choose a member. They will only be notified if they can access the post.' : 'No members found.')
   } catch { setMessage('Could not search members. Try again.') }
   finally { setBusy(false) }
 }
 return <details className="mention-picker"><summary>@ Mention</summary><div><label>Member first name<input value={query} maxLength={60} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void search() } }} /></label><button type="button" disabled={busy} onClick={search}>{busy ? 'Searching…' : 'Search members'}</button><p role="status">{message}</p>{members.map(m => <button key={m.id} type="button" onClick={e => { onSelect(m.id, `${m.first_name} ${m.last_name}`.trim()); e.currentTarget.closest('details')?.removeAttribute('open') }}>@{m.first_name} {m.last_name}</button>)}</div></details>
}
