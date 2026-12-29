import Link from 'next/link'
import { requireOrganizationFeatureAccess } from '@/lib/auth/organizations'
import { canManageOrganizationTraining } from '@/lib/organizations'

export default async function OrganizationTraining({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const { organization, role, service, user } = await requireOrganizationFeatureAccess(slug, 'training')
  const [{ data: courses, error }, { data: assignments }, { data: paths }] = await Promise.all([
    service.from('courses').select('id,title,description').eq('organization_id', organization.id).eq('published', true).order('created_at'),
    service.from('training_assignments').select('id,path_id,due_at').eq('organization_id', organization.id).eq('user_id', user.id).order('assigned_at'),
    service.from('learning_paths').select('id,title,description').eq('organization_id', organization.id).eq('published', true).order('created_at'),
  ])
  if (error) throw new Error('Could not load this church training library.')
  const assignedPathIds = (assignments ?? []).map(assignment => assignment.path_id)
  const { data: pathCourses } = assignedPathIds.length ? await service.from('learning_path_courses').select('path_id,course_id,sort_order').in('path_id', assignedPathIds).order('sort_order') : { data: [] }
  const assignedCourseIds = [...new Set((pathCourses ?? []).map(item => item.course_id))]
  const { data: lessons } = assignedCourseIds.length ? await service.from('course_lessons').select('id,course_id').in('course_id', assignedCourseIds).eq('published', true) : { data: [] }
  const lessonIds = (lessons ?? []).map(lesson => lesson.id)
  const { data: progress } = lessonIds.length ? await service.from('lesson_progress').select('lesson_id').eq('user_id', user.id).in('lesson_id', lessonIds) : { data: [] }
  const completed = new Set((progress ?? []).map(item => item.lesson_id))
  return <div className="explore-page">
    <Link className="explore-text-link" href={`/churches/${slug}`}>← {organization.name}</Link>
    <header className="explore-hero"><p className="explore-eyebrow">TEAM TRAINING</p><h1>Lessons built for<br /><span>{organization.name}</span></h1><p>Private courses and training created for this production team.</p></header>
    {canManageOrganizationTraining(role) && <p style={{ marginBottom: 24, display: 'flex', gap: 10, flexWrap: 'wrap' }}><Link className="btn btn-primary" href={`/churches/${slug}/training/manage`}>Manage training</Link><Link className="btn btn-ghost" href={`/churches/${slug}/training/progress`}>Progress report</Link></p>}
    {!!assignments?.length && <section className="course-admin-section"><p className="explore-eyebrow">YOUR TRAINING PLAN</p><h2>Assigned pathways</h2><div className="explore-grid" style={{ marginTop: 16 }}>{assignments.map(assignment => { const path = paths?.find(item => item.id === assignment.path_id); const courseIds = (pathCourses ?? []).filter(item => item.path_id === assignment.path_id).map(item => item.course_id); const pathLessons = (lessons ?? []).filter(lesson => courseIds.includes(lesson.course_id)); const done = pathLessons.filter(lesson => completed.has(lesson.id)).length; const percent = pathLessons.length ? Math.round((done / pathLessons.length) * 100) : 0; return path ? <div className="explore-card" key={assignment.id}><div className="explore-card-top">ASSIGNED PATHWAY</div><h2>{path.title}</h2><p>{path.description}</p><progress aria-label={`${path.title} completion`} value={done} max={pathLessons.length || 1} /><div className="explore-card-footer"><span>{percent}% · {done}/{pathLessons.length} lessons</span>{assignment.due_at && <span>Due {new Date(assignment.due_at).toLocaleDateString()}</span>}</div>{courseIds.map(courseId => { const course = courses?.find(item => item.id === courseId); return course ? <Link key={course.id} href={`/courses/${course.id}`}>{course.title} →</Link> : null })}</div> : null })}</div></section>}
    <div className="explore-grid">{courses?.map(course => <Link className="explore-card" href={`/courses/${course.id}`} key={course.id}><div className="explore-card-top">PRIVATE TEAM COURSE</div><h2>{course.title}</h2><p>{course.description}</p><div className="explore-card-footer"><span>Team access</span><span>View lessons →</span></div></Link>)}</div>
    {!courses?.length && <div className="explore-empty"><h2>No published training yet</h2><p>A team trainer can create the first course and lessons from the training manager.</p></div>}
  </div>
}
