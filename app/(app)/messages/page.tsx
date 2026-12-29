import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import './messages.css'

export const dynamic = 'force-dynamic'

export default async function MessagesPage() {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  const { data: messages, error } = await db.from('direct_messages').select('id,sender_id,recipient_id,body,created_at')
    .or(`sender_id.eq.${user!.id},recipient_id.eq.${user!.id}`).order('created_at', { ascending: false }).limit(200)
  if (error) throw new Error('Could not load messages.')
  const latest = new Map<string, NonNullable<typeof messages>[number]>()
  for (const message of messages ?? []) {
    const peer = message.sender_id === user!.id ? message.recipient_id : message.sender_id
    if (!latest.has(peer)) latest.set(peer, message)
  }
  const peers = [...latest.keys()]
  const { data: profiles } = peers.length ? await db.from('profiles').select('id,first_name,last_name,avatar_url').in('id', peers) : { data: [] }
  return <div className="messages-page"><header className="feed-header"><h1 className="feed-title">Private <span>Messages</span></h1><Link href="/directory">Find members →</Link></header>
    {!peers.length && <div className="messages-empty"><p>No messages yet.</p><Link href="/directory">Find a member to message →</Link></div>}
    <div className="message-list">{peers.map(id => {
      const member = profiles?.find(profile => profile.id === id)
      const message = latest.get(id)!
      return <Link className="message-preview" href={`/messages/${id}`} key={id}><strong>{member ? `${member.first_name} ${member.last_name}` : 'Member'}</strong><span>{message.sender_id === user!.id ? 'You: ' : ''}{message.body}</span><small>{new Date(message.created_at).toLocaleDateString()}</small></Link>
    })}</div>
  </div>
}
