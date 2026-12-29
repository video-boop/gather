import Link from 'next/link'
import { requireOrganizationFeatureAccess } from '@/lib/auth/organizations'
import { toggleServiceTask } from '../actions'

type Assignment = {
  id: string
  title: string
  details: string
  due_at: string | null
  completed_at: string | null
  organization_service_plans: { title: string; service_at: string; status: string }
}

async function currentTime() {
  return Date.now()
}

export default async function MyOperationsAssignments({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const access = await requireOrganizationFeatureAccess(slug, 'operations')
  const { data, error } = await access.service.from('organization_service_tasks')
    .select('id,title,details,due_at,completed_at,organization_service_plans!inner(title,service_at,status,organization_id)')
    .eq('assigned_to', access.user.id)
    .eq('organization_service_plans.organization_id', access.organization.id)
    .order('due_at', { ascending: true, nullsFirst: false })
  if (error) throw new Error('Could not load your assignments.')
  const assignments = (data ?? []) as unknown as Assignment[]
  const now = await currentTime()
  const dueTime = (task: Assignment) => Date.parse(task.due_at ?? task.organization_service_plans.service_at)
  const open = assignments.filter(task => !task.completed_at).sort((a, b) => dueTime(a) - dueTime(b))
  const overdue = open.filter(task => dueTime(task) < now)
  const upcoming = open.filter(task => dueTime(task) >= now && dueTime(task) <= now + 14 * 86400000)
  const later = open.filter(task => dueTime(task) > now + 14 * 86400000)
  const done = assignments.filter(task => task.completed_at)
  const renderTask = (task: Assignment) => <article className="card" key={task.id}><p className="explore-eyebrow">{task.organization_service_plans.title} · {new Date(task.organization_service_plans.service_at).toLocaleDateString('en-US', { timeZone: access.organization.timezone })}</p><h3>{task.title}</h3>{task.details && <p>{task.details}</p>}<p>{task.due_at ? 'Due' : 'Service'} {new Date(task.due_at ?? task.organization_service_plans.service_at).toLocaleString('en-US', { timeZone: access.organization.timezone, dateStyle: 'medium', timeStyle: 'short' })}</p><form action={toggleServiceTask}><input type="hidden" name="slug" value={slug} /><input type="hidden" name="task_id" value={task.id} /><button className="btn btn-primary btn-sm">Mark complete</button></form></article>
  return <div className="explore-page">
    <Link className="explore-text-link" href={`/churches/${slug}/operations`}>← Operations</Link>
    <header className="explore-hero"><p className="explore-eyebrow">MY ASSIGNMENTS</p><h1>Your production tasks</h1><p>{overdue.length} overdue · {upcoming.length} due in two weeks · {later.length} later · {done.length} complete for {access.organization.name}</p></header>
    {overdue.length > 0 && <section className="course-admin-section"><p className="explore-eyebrow">NEEDS ATTENTION</p><h2>Overdue</h2><div className="operations-task-list">{overdue.map(renderTask)}</div></section>}
    <section className="course-admin-section"><h2>Next two weeks</h2><div className="operations-task-list">{upcoming.map(renderTask)}{!upcoming.length && <p className="empty-state">Nothing due in the next two weeks.</p>}</div></section>
    {later.length > 0 && <section className="course-admin-section"><h2>Later</h2><div className="operations-task-list">{later.map(renderTask)}</div></section>}
    {done.length > 0 && <section className="course-admin-section"><h2>Completed</h2><div className="operations-task-list">{done.map(task => <div className="card" key={task.id}><strong>{task.title}</strong><p>{task.organization_service_plans.title}</p></div>)}</div></section>}
  </div>
}
