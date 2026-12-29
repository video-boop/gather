import Link from 'next/link'
import { DeleteButton, SaveButton } from '@/components/courses/AdminFormControls'
import { requireOrganizationFeatureAccess } from '@/lib/auth/organizations'
import { assignLearningPath, deleteLearningPath, removeLearningAssignment, saveLearningPath } from './actions'

type Course = { id: string; title: string; published: boolean }
type Path = { id: string; title: string; description: string; published: boolean }

function PathForm({ slug, courses, path, courseIds = [] }: { slug: string; courses: Course[]; path?: Path; courseIds?: string[] }) {
  return <form action={saveLearningPath} className="course-admin-form"><input type="hidden" name="slug" value={slug} /><input type="hidden" name="id" value={path?.id ?? ''} />
    <label>Pathway title<input required maxLength={200} name="title" defaultValue={path?.title} /></label><label>Description<textarea maxLength={10000} name="description" defaultValue={path?.description} /></label>
    <fieldset className="pathway-course-picker"><legend>Courses in pathway</legend>{courses.map(course => <label key={course.id}><input type="checkbox" name="course_ids" value={course.id} defaultChecked={courseIds.includes(course.id)} /> {course.title} {!course.published && '(draft)'}</label>)}</fieldset>
    <label><input type="checkbox" name="published" defaultChecked={path?.published} /> Published and available to assign</label><SaveButton>{path ? 'Save pathway' : 'Create pathway'}</SaveButton>
  </form>
}

export default async function PathwaysPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string; saved?: string }> }) {
  const { slug } = await params
  const access = await requireOrganizationFeatureAccess(slug, 'training', ['owner', 'admin', 'trainer'])
  const [{ data: courses }, { data: paths }, { data: pathCourses }, { data: members }, { data: assignments }] = await Promise.all([
    access.service.from('courses').select('id,title,published').eq('organization_id', access.organization.id).order('created_at'),
    access.service.from('learning_paths').select('id,title,description,published').eq('organization_id', access.organization.id).order('created_at'),
    access.service.from('learning_path_courses').select('path_id,course_id,sort_order,learning_paths!inner(organization_id)').eq('learning_paths.organization_id', access.organization.id).order('sort_order'),
    access.service.from('organization_members').select('user_id,role').eq('organization_id', access.organization.id).order('joined_at'),
    access.service.from('training_assignments').select('id,path_id,user_id,due_at,assigned_at').eq('organization_id', access.organization.id).order('assigned_at', { ascending: false }),
  ])
  const userIds = (members ?? []).map(member => member.user_id)
  const { data: profiles } = userIds.length ? await access.service.from('profiles').select('id,first_name,last_name').in('id', userIds) : { data: [] }
  const status = await searchParams
  const name = (userId: string) => { const profile = profiles?.find(item => item.id === userId); return `${profile?.first_name ?? ''} ${profile?.last_name ?? ''}`.trim() || 'Member' }
  const pathName = (pathId: string) => paths?.find(path => path.id === pathId)?.title ?? 'Pathway'
  return <div className="explore-page"><Link className="explore-text-link" href={`/churches/${slug}/training/manage`}>← Training manager</Link><header className="explore-hero"><p className="explore-eyebrow">STRUCTURED LEARNING</p><h1>Pathways & assignments</h1><p>Bundle your courses into an ordered training plan and assign it to specific volunteers.</p></header>
    {status.saved && <p role="status">Saved.</p>}{status.error && <p role="alert" className="form-error">{status.error === 'invalid' ? 'Choose valid courses, a published pathway, and a team member.' : 'Could not save the pathway or assignment.'}</p>}
    <details className="course-admin-section"><summary>+ New learning pathway</summary>{courses?.length ? <PathForm slug={slug} courses={courses as Course[]} /> : <p>Create a course before building a pathway.</p>}</details>
    {(paths ?? []).map(path => { const selected = (pathCourses ?? []).filter(item => item.path_id === path.id).map(item => item.course_id); return <section className="course-admin-section" key={path.id}><h2>{path.title} · {path.published ? 'Published' : 'Draft'}</h2><p>{selected.length} courses · {(assignments ?? []).filter(item => item.path_id === path.id).length} assignments</p><details><summary>Edit pathway</summary><PathForm slug={slug} courses={(courses ?? []) as Course[]} path={path as Path} courseIds={selected} /></details><details><summary>Delete pathway</summary><form action={deleteLearningPath}><input type="hidden" name="slug" value={slug} /><input type="hidden" name="id" value={path.id} /><DeleteButton message={`Delete “${path.title}” and all of its assignments?`} /></form></details></section> })}
    <section className="course-admin-section"><h2>Assign a pathway</h2><form action={assignLearningPath} className="course-admin-form"><input type="hidden" name="slug" value={slug} /><label>Published pathway<select required name="path_id" defaultValue=""><option value="" disabled>Choose a pathway</option>{paths?.filter(path => path.published).map(path => <option key={path.id} value={path.id}>{path.title}</option>)}</select></label><label>Team member<select required name="user_id" defaultValue=""><option value="" disabled>Choose a member</option>{members?.map(member => <option key={member.user_id} value={member.user_id}>{name(member.user_id)} · {member.role}</option>)}</select></label><label>Due date (optional)<input type="date" name="due_at" /></label><SaveButton>Assign pathway</SaveButton></form></section>
    <section className="course-admin-section"><h2>Active assignments</h2><div className="training-report-list">{assignments?.map(assignment => <div className="card training-assignment-row" key={assignment.id}><span><strong>{name(assignment.user_id)}</strong><small>{pathName(assignment.path_id)}{assignment.due_at ? ` · due ${new Date(assignment.due_at).toLocaleDateString()}` : ''}</small></span><form action={removeLearningAssignment}><input type="hidden" name="slug" value={slug} /><input type="hidden" name="id" value={assignment.id} /><button className="btn btn-ghost btn-sm">Remove</button></form></div>)}</div>{!assignments?.length && <p>No pathways assigned yet.</p>}</section>
  </div>
}
