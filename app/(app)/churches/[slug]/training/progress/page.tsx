import Link from 'next/link'
import { requireOrganizationFeatureAccess } from '@/lib/auth/organizations'

export default async function TrainingProgressPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const access = await requireOrganizationFeatureAccess(slug, 'training', ['owner', 'admin', 'trainer'])
  const [{ data: members }, { data: courses }, { data: paths }, { data: assignments }] = await Promise.all([
    access.service.from('organization_members').select('user_id,role').eq('organization_id', access.organization.id).order('joined_at'),
    access.service.from('courses').select('id,title').eq('organization_id', access.organization.id),
    access.service.from('learning_paths').select('id,title').eq('organization_id', access.organization.id),
    access.service.from('training_assignments').select('id,path_id,user_id,due_at,assigned_at').eq('organization_id', access.organization.id),
  ])
  const userIds = (members ?? []).map(member => member.user_id)
  const courseIds = (courses ?? []).map(course => course.id)
  const pathIds = (paths ?? []).map(path => path.id)
  const [{ data: profiles }, { data: lessons }, { data: pathCourses }] = await Promise.all([
    userIds.length ? access.service.from('profiles').select('id,first_name,last_name').in('id', userIds) : Promise.resolve({ data: [] }),
    courseIds.length ? access.service.from('course_lessons').select('id,course_id,title').in('course_id', courseIds).eq('published', true) : Promise.resolve({ data: [] }),
    pathIds.length ? access.service.from('learning_path_courses').select('path_id,course_id,sort_order').in('path_id', pathIds).order('sort_order') : Promise.resolve({ data: [] }),
  ])
  const lessonIds = (lessons ?? []).map(lesson => lesson.id)
  const { data: progress } = userIds.length && lessonIds.length
    ? await access.service.from('lesson_progress').select('user_id,lesson_id,completed_at').in('user_id', userIds).in('lesson_id', lessonIds)
    : { data: [] }
  const rows = (members ?? []).map(member => {
    const memberAssignments = (assignments ?? []).filter(assignment => assignment.user_id === member.user_id)
    const memberPathIds = new Set(memberAssignments.map(assignment => assignment.path_id))
    const assignedCourseIds = new Set((pathCourses ?? []).filter(item => memberPathIds.has(item.path_id)).map(item => item.course_id))
    const assignedLessonIds = (lessons ?? []).filter(lesson => assignedCourseIds.has(lesson.course_id)).map(lesson => lesson.id)
    const completed = new Set((progress ?? []).filter(item => item.user_id === member.user_id).map(item => item.lesson_id))
    const completedAssigned = assignedLessonIds.filter(id => completed.has(id)).length
    const percent = assignedLessonIds.length ? Math.round((completedAssigned / assignedLessonIds.length) * 100) : 0
    const dueDates = memberAssignments.filter(assignment => assignment.due_at).length
    const profile = profiles?.find(item => item.id === member.user_id)
    return { ...member, name: `${profile?.first_name ?? ''} ${profile?.last_name ?? ''}`.trim() || 'Member', assigned: memberAssignments.length, completedAssigned, totalAssigned: assignedLessonIds.length, percent, dueDates }
  })
  const totalAssigned = rows.reduce((sum, row) => sum + row.totalAssigned, 0)
  const totalCompleted = rows.reduce((sum, row) => sum + row.completedAssigned, 0)
  return <div className="explore-page"><Link className="explore-text-link" href={`/churches/${slug}/training/manage`}>← Training manager</Link><header className="explore-hero"><p className="explore-eyebrow">TEAM PROGRESS</p><h1>Training report</h1><p>See assigned pathways, completed lessons, due dates, and who needs support.</p></header>
    <div className="admin-stats"><div className="stat-card"><strong>{members?.length ?? 0}</strong><span>team members</span></div><div className="stat-card"><strong>{assignments?.length ?? 0}</strong><span>assignments</span></div><div className="stat-card"><strong>{totalAssigned ? Math.round((totalCompleted / totalAssigned) * 100) : 0}%</strong><span>assigned lessons complete</span></div></div>
    <section className="course-admin-section"><h2>Member progress</h2><div className="training-report-list">{rows.map(row => <div className="card training-progress-row" key={row.user_id}><span><strong>{row.name}</strong><small>{row.role} · {row.assigned} pathway{row.assigned === 1 ? '' : 's'}{row.dueDates ? ` · ${row.dueDates} with due dates` : ''}</small></span><span className="training-progress-meter"><progress value={row.completedAssigned} max={row.totalAssigned || 1} aria-label={`${row.name} training completion`} /><strong>{row.totalAssigned ? row.percent : '—'}{row.totalAssigned ? '%' : ''}</strong><small>{row.completedAssigned} / {row.totalAssigned} lessons</small></span></div>)}</div></section>
    {!rows.length && <div className="explore-empty"><h2>No team members yet</h2><p>Invite volunteers and assign a pathway to begin tracking progress.</p></div>}
  </div>
}
