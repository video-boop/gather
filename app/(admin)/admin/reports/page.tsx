import { requireAdmin } from '@/lib/auth/admin'
import ReportQueue from './ReportQueue'

export default async function ReportsPage() {
  const { service } = await requireAdmin('moderation')
  const { data: reports, error } = await service.from('content_reports').select('*').order('created_at', { ascending: false }).limit(200)
  if (error) throw new Error('Could not load reports.')

  const rows = reports ?? []
  const profileIds = [...new Set(rows.flatMap(report => [report.reporter_id, report.assigned_to, report.resolved_by].filter(Boolean)))]
  const postIds = [...new Set(rows.map(report => report.post_id))]
  const commentIds = [...new Set(rows.map(report => report.comment_id).filter(Boolean))]
  const [{ data: profiles }, { data: posts }, { data: comments }] = await Promise.all([
    profileIds.length ? service.from('profiles').select('id, first_name, last_name').in('id', profileIds) : Promise.resolve({ data: [] }),
    postIds.length ? service.from('posts').select('id, body, space_id, deleted_at').in('id', postIds) : Promise.resolve({ data: [] }),
    commentIds.length ? service.from('comments').select('id, body, deleted_at').in('id', commentIds) : Promise.resolve({ data: [] }),
  ])
  const spaceIds = [...new Set((posts ?? []).map(post => post.space_id).filter(Boolean))]
  const { data: spaces } = spaceIds.length ? await service.from('spaces').select('id, name').in('id', spaceIds) : { data: [] }

  return <div className="admin-page">
    <div className="feed-header"><h1 className="feed-title">Report <span>Queue</span></h1></div>
    <p>Review member reports, record a decision, and remove content when necessary. The history remains available after resolution.</p>
    <ReportQueue reports={rows.map(report => {
      const post = posts?.find(item => item.id === report.post_id)
      const comment = comments?.find(item => item.id === report.comment_id)
      return {
        ...report,
        reporter: profiles?.find(profile => profile.id === report.reporter_id) ?? null,
        assigned: profiles?.find(profile => profile.id === report.assigned_to) ?? null,
        targetBody: comment?.body ?? post?.body ?? 'Content unavailable',
        targetDeleted: Boolean(comment?.deleted_at ?? post?.deleted_at),
        spaceName: spaces?.find(space => space.id === post?.space_id)?.name ?? null,
      }
    })} />
  </div>
}
