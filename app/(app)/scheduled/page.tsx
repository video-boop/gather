import { createClient } from '@/lib/supabase/server'
import ScheduledPosts from '@/components/feed/ScheduledPosts'
export const dynamic = 'force-dynamic'
export default async function ScheduledPage() {
 const db=await createClient()
 const {data:{user}}=await db.auth.getUser()
 const [queue,groups]=await Promise.all([
  db.from('scheduled_posts').select('*').eq('author_id',user!.id).order('created_at',{ascending:false}).limit(200),
  db.from('spaces').select('id,name').eq('is_active',true).is('organization_id', null).order('sort_order').order('name'),
 ])
 if(queue.error||groups.error) throw new Error('Could not load scheduled posts. Please try again.')
 return <><div className="feed-header"><h1 className="feed-title">Scheduled posts</h1><p>Plan ahead, review your queue, and publish automatically.</p></div><ScheduledPosts userId={user!.id} posts={queue.data??[]} groups={groups.data??[]} /></>
}
