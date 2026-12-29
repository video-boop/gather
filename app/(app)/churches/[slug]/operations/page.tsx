import Link from 'next/link'
import { requireOrganizationFeatureAccess } from '@/lib/auth/organizations'
import { canManageOrganization } from '@/lib/organizations'
import { SERVICE_PLAN_STATUSES } from '@/lib/operations'
import { addServiceTask, applyChecklistTemplate, copyServicePlan, createChecklistTemplate, createServicePlan, deleteOperationsFile, updateServicePlanStatus, uploadOperationsFile } from './actions'
import OperationsTaskRow, { type OperationsTask } from './OperationsTaskRow'

type Plan = { id: string; title: string; notes: string; service_at: string; status: string; organization_service_tasks: OperationsTask[] }
type Template = { id: string; name: string; description: string; organization_checklist_template_items: { id: string; title: string; position: number }[] }
type OperationsFile = { id: string; title: string; filename: string; size_bytes: number; created_at: string; service_plan_id: string | null }

export default async function OrganizationOperations({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string; saved?: string }> }) {
  const { slug } = await params
  const access = await requireOrganizationFeatureAccess(slug, 'operations')
  const [{ data: plans, error: plansError }, { data: templates, error: templatesError }, { data: members }, { data: files, error: filesError }] = await Promise.all([
    access.service.from('organization_service_plans').select('id,title,notes,service_at,status,organization_service_tasks(id,title,details,position,assigned_to,due_at,completed_at,completed_by)').eq('organization_id', access.organization.id).order('service_at', { ascending: false }),
    access.service.from('organization_checklist_templates').select('id,name,description,organization_checklist_template_items(id,title,position)').eq('organization_id', access.organization.id).order('name'),
    access.service.from('organization_members').select('user_id,role').eq('organization_id', access.organization.id),
    access.service.from('organization_operations_files').select('id,title,filename,size_bytes,created_at,service_plan_id').eq('organization_id', access.organization.id).order('created_at', { ascending: false }),
  ])
  if (plansError || templatesError || filesError) throw new Error('Could not load Operations.')
  const userIds = (members ?? []).map(member => member.user_id)
  const { data: profiles } = userIds.length
    ? await access.service.from('profiles').select('id,first_name,last_name').in('id', userIds)
    : { data: [] }
  const names = Object.fromEntries((profiles ?? []).map(profile => [profile.id, `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim() || 'Member']))
  const managed = canManageOrganization(access.role)
  const typedPlans = (plans ?? []) as Plan[]
  const typedTemplates = (templates ?? []) as Template[]
  const typedFiles = (files ?? []) as OperationsFile[]
  const taskCount = typedPlans.reduce((sum, plan) => sum + plan.organization_service_tasks.length, 0)
  const completedCount = typedPlans.reduce((sum, plan) => sum + plan.organization_service_tasks.filter(task => task.completed_at).length, 0)
  const status = await searchParams
  const errors: Record<string, string> = { invalid: 'Check the form and try again.', save: 'Operations could not save that change.', duplicate: 'A checklist with that name already exists.', file: 'Choose a PDF, Word document, text file, PNG, or JPEG up to 5 MB.', forbidden: 'Only the assigned member or a Gathering Place manager can update that task.' }

  return <div className="explore-page">
    <Link className="explore-text-link" href={`/churches/${slug}`}>← {access.organization.name}</Link>
    <header className="explore-hero"><p className="explore-eyebrow">OPERATIONS</p><h1>Plan services. Finish together.</h1><p>Create service plans, reuse production checklists, assign responsibilities, and see what is ready before Sunday.</p><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Link className="btn btn-ghost btn-sm" href={`/churches/${slug}/operations/mine`}>My assignments →</Link>{managed && <Link className="btn btn-ghost btn-sm" href={`/churches/${slug}/operations/recurring`}>Weekly schedules →</Link>}</div></header>
    {status.error && <p role="alert" className="form-error">{errors[status.error] ?? errors.save}</p>}
    {status.saved && <p role="status">Operations updated.</p>}

    <div className="operations-stats">
      <div className="card"><strong>{typedPlans.length}</strong><span>Service plans</span></div>
      <div className="card"><strong>{typedTemplates.length}</strong><span>Reusable checklists</span></div>
      <div className="card"><strong>{completedCount}/{taskCount}</strong><span>Tasks complete</span></div>
      <div className="card"><strong>{typedFiles.length}</strong><span>Team files and SOPs</span></div>
    </div>

    {managed && <div className="operations-create-grid">
      <details className="course-admin-section" open={!typedPlans.length}><summary><strong>Create a service plan</strong></summary><form action={createServicePlan} className="course-admin-form"><input type="hidden" name="slug" value={slug} /><label>Plan name<input name="title" maxLength={160} required placeholder="Sunday Service Production" /></label><label>Service date and time<input type="datetime-local" name="service_at" required /></label><label>Notes<textarea name="notes" maxLength={10000} placeholder="Call time, service goals, or production notes" /></label><button className="btn btn-primary">Create service plan</button></form></details>
      <details className="course-admin-section"><summary><strong>Create a reusable checklist</strong></summary><form action={createChecklistTemplate} className="course-admin-form"><input type="hidden" name="slug" value={slug} /><label>Checklist name<input name="name" maxLength={120} required placeholder="Pre-Service Production Check" /></label><label>Description<input name="description" maxLength={2000} /></label><label>Checklist items<textarea name="items" required maxLength={10050} placeholder={'Line check\nVerify stream destinations\nStart backup recording'} /></label><small>Enter one item per line. You can apply the checklist to any service plan.</small><button className="btn btn-primary">Save checklist</button></form></details>
    </div>}

    <section className="course-admin-section"><div className="operations-heading"><div><p className="explore-eyebrow">SERVICE PLANS</p><h2>Upcoming and recent work</h2></div><span>{access.organization.timezone}</span></div>
      <div className="operations-plan-list">{typedPlans.map(plan => {
        const tasks = [...plan.organization_service_tasks].sort((a, b) => a.position - b.position)
        const completed = tasks.filter(task => task.completed_at).length
        return <article className="operations-plan card" key={plan.id}><header><div><span className={`report-status ${plan.status === 'complete' ? 'resolved' : ''}`}>{plan.status}</span><h2>{plan.title}</h2><p><time dateTime={plan.service_at}>{new Date(plan.service_at).toLocaleString('en-US', { timeZone: access.organization.timezone, dateStyle: 'medium', timeStyle: 'short' })}</time> · {completed}/{tasks.length} complete</p></div>{managed && <form action={updateServicePlanStatus}><input type="hidden" name="slug" value={slug} /><input type="hidden" name="plan_id" value={plan.id} /><label>Plan status<select name="status" defaultValue={plan.status}>{SERVICE_PLAN_STATUSES.map(value => <option value={value} key={value}>{value}</option>)}</select></label><button className="btn btn-ghost btn-sm">Update</button></form>}</header>{plan.notes && <p className="operations-notes">{plan.notes}</p>}
          <div className="operations-task-list">{tasks.map(task => <OperationsTaskRow key={task.id} task={task} slug={slug} timezone={access.organization.timezone} names={names} members={members ?? []} managed={managed} canComplete={managed || task.assigned_to === access.user.id} />)}</div>
          {!tasks.length && <p className="empty-state">No tasks yet. Add one or apply a reusable checklist.</p>}
          {managed && <div className="operations-plan-tools"><form action={addServiceTask} className="course-admin-form"><input type="hidden" name="slug" value={slug} /><input type="hidden" name="plan_id" value={plan.id} /><h3>Add a task</h3><label>Task<input name="title" maxLength={200} required /></label><label>Details<input name="details" maxLength={2000} /></label><label>Assign to<select name="assigned_to"><option value="">Unassigned</option>{(members ?? []).map(member => <option value={member.user_id} key={member.user_id}>{names[member.user_id] ?? 'Member'} · {member.role}</option>)}</select></label><label>Due date and time<input name="due_at" type="datetime-local" /></label><button className="btn btn-ghost btn-sm">Add task</button></form>{typedTemplates.length > 0 && <form action={applyChecklistTemplate} className="course-admin-form"><input type="hidden" name="slug" value={slug} /><input type="hidden" name="plan_id" value={plan.id} /><h3>Apply a checklist</h3><label>Template<select name="template_id">{typedTemplates.map(template => <option value={template.id} key={template.id}>{template.name} · {template.organization_checklist_template_items.length} items</option>)}</select></label><button className="btn btn-ghost btn-sm">Add checklist tasks</button></form>}<form action={copyServicePlan} className="course-admin-form"><input type="hidden" name="slug" value={slug} /><input type="hidden" name="plan_id" value={plan.id} /><h3>Copy for another service</h3><p>Copies the plan and tasks. Completion resets, and due times move with the new service date.</p><label>New service date and time<input name="service_at" type="datetime-local" required /></label><button className="btn btn-ghost btn-sm">Copy plan</button></form></div>}
        </article>
      })}{!typedPlans.length && <div className="explore-empty"><h2>No service plans yet</h2><p>Create the first plan, then add tasks or apply a reusable checklist.</p></div>}</div>
    </section>

    <section className="course-admin-section"><p className="explore-eyebrow">CHECKLIST LIBRARY</p><h2>Reusable production checklists</h2><div className="explore-grid" style={{ marginTop: 16 }}>{typedTemplates.map(template => <div className="explore-card" key={template.id}><div className="explore-card-top">{template.organization_checklist_template_items.length} ITEMS</div><h2>{template.name}</h2><p>{template.description || 'Reusable team checklist'}</p><ol className="operations-template-items">{[...template.organization_checklist_template_items].sort((a, b) => a.position - b.position).map(item => <li key={item.id}>{item.title}</li>)}</ol></div>)}</div>{!typedTemplates.length && <p className="empty-state">No reusable checklists yet.</p>}</section>

    <section className="course-admin-section"><p className="explore-eyebrow">TEAM FILES</p><h2>SOPs and production references</h2><p className="operations-notes">Files stay private to this Gathering Place. Members with Operations access can download them.</p>
      {managed && <details><summary>Upload a file</summary><form action={uploadOperationsFile} className="course-admin-form"><input type="hidden" name="slug" value={slug} /><label>Display title<input name="title" maxLength={160} required placeholder="Audio patch sheet" /></label><label>Attach to service plan<select name="plan_id"><option value="">Team library only</option>{typedPlans.map(plan => <option value={plan.id} key={plan.id}>{plan.title} · {new Date(plan.service_at).toLocaleDateString('en-US', { timeZone: access.organization.timezone })}</option>)}</select></label><label>File<input name="file" type="file" accept=".pdf,.docx,.txt,.png,.jpg,.jpeg" required /></label><small>PDF, Word, text, PNG, or JPEG. Maximum 5 MB.</small><button className="btn btn-primary">Upload file</button></form></details>}
      <div className="operations-file-list">{typedFiles.map(file => <div className="card" key={file.id}><div><strong>{file.title}</strong><p>{file.filename} · {(file.size_bytes / 1024).toFixed(0)} KB{file.service_plan_id ? ` · ${typedPlans.find(plan => plan.id === file.service_plan_id)?.title ?? 'Service plan'}` : ''}</p></div><div><a className="btn btn-ghost btn-sm" href={`/api/organizations/${slug}/operations/files/${file.id}`}>Download</a>{managed && <form action={deleteOperationsFile}><input type="hidden" name="slug" value={slug} /><input type="hidden" name="file_id" value={file.id} /><button className="btn btn-ghost btn-sm">Delete</button></form>}</div></div>)}</div>
      {!typedFiles.length && <p className="empty-state">No team files yet.</p>}
    </section>
  </div>
}
