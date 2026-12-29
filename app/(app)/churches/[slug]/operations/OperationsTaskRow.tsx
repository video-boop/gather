import { localSchedule } from '@/lib/scheduling'
import { toggleServiceTask, updateServiceTask } from './actions'

export type OperationsTask = {
  id: string; title: string; details: string; position: number
  assigned_to: string | null; due_at: string | null
  completed_at: string | null; completed_by: string | null
}

export default function OperationsTaskRow({ task, slug, timezone, names, members, managed, canComplete }: {
  task: OperationsTask
  slug: string
  timezone: string
  names: Record<string, string>
  members: { user_id: string; role: string }[]
  managed: boolean
  canComplete: boolean
}) {
  return <div className={`operations-task-shell ${task.completed_at ? 'complete' : ''}`}>
    <form action={toggleServiceTask} className="operations-task">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="task_id" value={task.id} />
      <button aria-label={task.completed_at ? `Mark ${task.title} incomplete` : `Mark ${task.title} complete`} className="operations-check" disabled={!canComplete}>{task.completed_at ? '✓' : ''}</button>
      <div><strong>{task.title}</strong>{task.details && <p>{task.details}</p>}
        <small>{task.assigned_to ? `Assigned to ${names[task.assigned_to] ?? 'team member'}` : 'Unassigned'}{task.due_at ? ` · Due ${new Date(task.due_at).toLocaleString('en-US', { timeZone: timezone, dateStyle: 'medium', timeStyle: 'short' })}` : ''}</small>
      </div>
    </form>
    {managed && <details className="operations-task-edit"><summary>Edit task</summary>
      <form action={updateServiceTask} className="course-admin-form">
        <input type="hidden" name="slug" value={slug} /><input type="hidden" name="task_id" value={task.id} />
        <label>Task<input name="title" defaultValue={task.title} maxLength={200} required /></label>
        <label>Details<input name="details" defaultValue={task.details} maxLength={2000} /></label>
        <label>Assigned to<select name="assigned_to" defaultValue={task.assigned_to ?? ''}><option value="">Unassigned</option>{members.map(member => <option value={member.user_id} key={member.user_id}>{names[member.user_id] ?? 'Member'} · {member.role}</option>)}</select></label>
        <label>Due date and time<input name="due_at" type="datetime-local" defaultValue={task.due_at ? localSchedule(task.due_at, timezone) : ''} /></label>
        <button className="btn btn-ghost btn-sm">Save task</button>
      </form>
    </details>}
  </div>
}
