import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import MessageComposer from '@/components/messages/MessageComposer'
import '../messages.css'

export const dynamic = 'force-dynamic'

export default async function ConversationPage({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(memberId)) notFound()
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (memberId === user!.id) redirect('/messages')
  const { data: member } = await db.from('profiles').select('id,first_name,last_name,username').eq('id', memberId).maybeSingle()
  if (!member) notFound()
  const { data: messages, error } = await db.from('direct_messages').select('id,sender_id,recipient_id,body,created_at')
    .or(`and(sender_id.eq.${user!.id},recipient_id.eq.${memberId}),and(sender_id.eq.${memberId},recipient_id.eq.${user!.id})`)
    .order('created_at', { ascending: false }).limit(100)
  if (error) throw new Error('Could not load this conversation.')
  return <div className="messages-page"><header className="feed-header"><div><Link href="/messages">← Messages</Link><h1 className="feed-title">{member.first_name} <span>{member.last_name}</span></h1><Link href={`/profile/${member.username || member.id}`}>View profile →</Link></div></header>
    <div className="message-thread" aria-label={`Conversation with ${member.first_name} ${member.last_name}`}>
      {!messages?.length && <p>Start a private conversation with {member.first_name}.</p>}
      {[...(messages ?? [])].reverse().map(message => <article key={message.id} className={`message-bubble${message.sender_id === user!.id ? ' own' : ''}`}><p>{message.body}</p><small>{new Date(message.created_at).toLocaleString()}</small></article>)}
    </div>
    <MessageComposer recipientId={member.id} />
  </div>
}
