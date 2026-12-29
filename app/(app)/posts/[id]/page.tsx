import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { loadPosts } from '@/lib/feed'
import { isUuid } from '@/lib/validation'
import PostCard from '@/components/feed/PostCard'
export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
 const { id } = await params
 if (!isUuid(id)) notFound()
 const db = await createClient()
 const { data: { user } } = await db.auth.getUser()
 const [post] = await loadPosts(db, { postId: id })
 if (!post || !user) notFound()
 return <><div className="feed-header"><Link href="/dashboard">← Community feed</Link><h1 className="feed-title">Discussion</h1></div><PostCard post={post} index={0} currentUserId={user.id} initiallyShowComments /></>
}
