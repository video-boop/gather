'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireOrganizationFeatureAccess } from '@/lib/auth/organizations'
import { canManageOrganization } from '@/lib/organizations'
import { checklistItems, isServicePlanStatus, operationDate, operationText, validateOperationsFile } from '@/lib/operations'
import { isUuid } from '@/lib/validation'

const OPERATIONS_MANAGERS = ['owner', 'admin'] as const

function operationsPath(slug: string, query = '') {
  return `/churches/${slug}/operations${query}`
}

function recurringPath(slug: string, query = '') {
  return `${operationsPath(slug)}/recurring${query}`
}

export async function createWeeklyServiceRecurrence(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'operations', [...OPERATIONS_MANAGERS])
  const sourceId = String(form.get('source_plan_id') || '')
  let startsAt: string
  try { startsAt = operationDate(form.get('starts_at'), access.organization.timezone) }
  catch { redirect(recurringPath(slug, '?error=invalid')) }
  const startTime = Date.parse(startsAt)
  if (!isUuid(sourceId) || startTime <= Date.now() || startTime > Date.now() + 366 * 86400000) {
    redirect(recurringPath(slug, '?error=invalid'))
  }
  const { data: source, error: sourceError } = await access.service.from('organization_service_plans')
    .select('id,service_at,recurrence_id,organization_service_tasks(id)')
    .eq('id', sourceId).eq('organization_id', access.organization.id).maybeSingle()
  if (sourceError || !source || source.recurrence_id || startTime <= Date.parse(source.service_at) || source.organization_service_tasks.length > 200) {
    redirect(recurringPath(slug, '?error=invalid'))
  }
  const { error } = await access.service.from('organization_service_recurrences').insert({
    organization_id: access.organization.id,
    source_plan_id: sourceId,
    starts_at: startsAt,
    timezone: access.organization.timezone,
    active: true,
    created_by: access.user.id,
  })
  if (error) redirect(recurringPath(slug, `?error=${error.code === '23505' ? 'duplicate' : 'save'}`))
  revalidatePath(operationsPath(slug))
  revalidatePath(recurringPath(slug))
  redirect(recurringPath(slug, '?saved=created'))
}

export async function manageWeeklyServiceRecurrence(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'operations', [...OPERATIONS_MANAGERS])
  const recurrenceId = String(form.get('recurrence_id') || '')
  const operation = String(form.get('operation') || '')
  if (!isUuid(recurrenceId) || !['pause', 'resume', 'remove'].includes(operation)) redirect(recurringPath(slug, '?error=invalid'))
  const query = access.service.from('organization_service_recurrences')
  const { data, error } = operation === 'remove'
    ? await query.delete().eq('id', recurrenceId).eq('organization_id', access.organization.id).select('id').maybeSingle()
    : await query.update({ active: operation === 'resume', updated_at: new Date().toISOString() })
      .eq('id', recurrenceId).eq('organization_id', access.organization.id).select('id').maybeSingle()
  if (error || !data) redirect(recurringPath(slug, '?error=save'))
  revalidatePath(operationsPath(slug))
  revalidatePath(recurringPath(slug))
  redirect(recurringPath(slug, '?saved=updated'))
}

export async function createServicePlan(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'operations', [...OPERATIONS_MANAGERS])
  let title: string, notes: string, serviceAt: string
  try {
    title = operationText(form.get('title'), 160)
    notes = operationText(form.get('notes') ?? '', 10000, false)
    serviceAt = operationDate(form.get('service_at'), access.organization.timezone)
  } catch { redirect(operationsPath(slug, '?error=invalid')) }
  const { error } = await access.service.from('organization_service_plans').insert({
    organization_id: access.organization.id,
    title,
    notes,
    service_at: serviceAt,
    status: 'draft',
    created_by: access.user.id,
    updated_by: access.user.id,
  })
  if (error) redirect(operationsPath(slug, '?error=save'))
  revalidatePath(operationsPath(slug))
  redirect(operationsPath(slug, '?saved=plan'))
}

export async function createChecklistTemplate(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'operations', [...OPERATIONS_MANAGERS])
  let name: string, description: string, items: string[]
  try {
    name = operationText(form.get('name'), 120)
    description = operationText(form.get('description') ?? '', 2000, false)
    items = checklistItems(form.get('items'))
  } catch { redirect(operationsPath(slug, '?error=invalid')) }
  const { data: template, error } = await access.service.from('organization_checklist_templates').insert({
    organization_id: access.organization.id,
    name,
    description,
    created_by: access.user.id,
  }).select('id').single()
  if (error || !template) redirect(operationsPath(slug, `?error=${error?.code === '23505' ? 'duplicate' : 'save'}`))
  const { error: itemError } = await access.service.from('organization_checklist_template_items').insert(
    items.map((title, index) => ({ template_id: template.id, title, position: (index + 1) * 10 })),
  )
  if (itemError) {
    await access.service.from('organization_checklist_templates').delete().eq('id', template.id)
    redirect(operationsPath(slug, '?error=save'))
  }
  revalidatePath(operationsPath(slug))
  redirect(operationsPath(slug, '?saved=template'))
}

export async function applyChecklistTemplate(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'operations', [...OPERATIONS_MANAGERS])
  const planId = String(form.get('plan_id') || '')
  const templateId = String(form.get('template_id') || '')
  if (!isUuid(planId) || !isUuid(templateId)) redirect(operationsPath(slug, '?error=invalid'))
  const [{ data: plan }, { data: template }] = await Promise.all([
    access.service.from('organization_service_plans').select('id').eq('id', planId).eq('organization_id', access.organization.id).maybeSingle(),
    access.service.from('organization_checklist_templates').select('id,organization_checklist_template_items(title,position)').eq('id', templateId).eq('organization_id', access.organization.id).maybeSingle(),
  ])
  if (!plan || !template?.organization_checklist_template_items?.length) redirect(operationsPath(slug, '?error=invalid'))
  const { count } = await access.service.from('organization_service_tasks').select('id', { count: 'exact', head: true }).eq('service_plan_id', planId)
  const start = (count ?? 0) * 10
  const { error } = await access.service.from('organization_service_tasks').insert(
    template.organization_checklist_template_items.map((item, index) => ({
      service_plan_id: planId,
      title: item.title,
      position: start + (index + 1) * 10,
      created_by: access.user.id,
    })),
  )
  if (error) redirect(operationsPath(slug, '?error=save'))
  revalidatePath(operationsPath(slug))
  redirect(operationsPath(slug, '?saved=applied'))
}

export async function addServiceTask(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'operations', [...OPERATIONS_MANAGERS])
  const planId = String(form.get('plan_id') || '')
  const assignedTo = String(form.get('assigned_to') || '')
  let title: string, details: string, dueAt: string | null
  try {
    title = operationText(form.get('title'), 200)
    details = operationText(form.get('details') ?? '', 2000, false)
    dueAt = form.get('due_at') ? operationDate(form.get('due_at'), access.organization.timezone) : null
  } catch { redirect(operationsPath(slug, '?error=invalid')) }
  if (!isUuid(planId) || (assignedTo && !isUuid(assignedTo))) redirect(operationsPath(slug, '?error=invalid'))
  const [{ data: plan }, { data: member }, { count }] = await Promise.all([
    access.service.from('organization_service_plans').select('id').eq('id', planId).eq('organization_id', access.organization.id).maybeSingle(),
    assignedTo ? access.service.from('organization_members').select('user_id').eq('organization_id', access.organization.id).eq('user_id', assignedTo).maybeSingle() : Promise.resolve({ data: null }),
    access.service.from('organization_service_tasks').select('id', { count: 'exact', head: true }).eq('service_plan_id', planId),
  ])
  if (!plan || (assignedTo && !member)) redirect(operationsPath(slug, '?error=invalid'))
  const { error } = await access.service.from('organization_service_tasks').insert({
    service_plan_id: planId,
    title,
    details,
    position: ((count ?? 0) + 1) * 10,
    assigned_to: assignedTo || null,
    due_at: dueAt,
    created_by: access.user.id,
  })
  if (error) redirect(operationsPath(slug, '?error=save'))
  revalidatePath(operationsPath(slug))
  redirect(operationsPath(slug, '?saved=task'))
}

export async function updateServiceTask(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'operations', [...OPERATIONS_MANAGERS])
  const taskId = String(form.get('task_id') || '')
  const assignedTo = String(form.get('assigned_to') || '')
  let title: string, details: string, dueAt: string | null
  try {
    title = operationText(form.get('title'), 200)
    details = operationText(form.get('details') ?? '', 2000, false)
    dueAt = form.get('due_at') ? operationDate(form.get('due_at'), access.organization.timezone) : null
  } catch { redirect(operationsPath(slug, '?error=invalid')) }
  if (!isUuid(taskId) || (assignedTo && !isUuid(assignedTo))) redirect(operationsPath(slug, '?error=invalid'))
  const [{ data: task }, { data: member }] = await Promise.all([
    access.service.from('organization_service_tasks').select('id,organization_service_plans!inner(organization_id)').eq('id', taskId).eq('organization_service_plans.organization_id', access.organization.id).maybeSingle(),
    assignedTo ? access.service.from('organization_members').select('user_id').eq('organization_id', access.organization.id).eq('user_id', assignedTo).maybeSingle() : Promise.resolve({ data: null }),
  ])
  if (!task || (assignedTo && !member)) redirect(operationsPath(slug, '?error=invalid'))
  const { error } = await access.service.from('organization_service_tasks').update({ title, details, assigned_to: assignedTo || null, due_at: dueAt, updated_at: new Date().toISOString() }).eq('id', taskId)
  if (error) redirect(operationsPath(slug, '?error=save'))
  revalidatePath(operationsPath(slug))
  redirect(operationsPath(slug, '?saved=task'))
}

export async function copyServicePlan(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'operations', [...OPERATIONS_MANAGERS])
  const sourceId = String(form.get('plan_id') || '')
  let serviceAt: string
  try { serviceAt = operationDate(form.get('service_at'), access.organization.timezone) }
  catch { redirect(operationsPath(slug, '?error=invalid')) }
  if (!isUuid(sourceId)) redirect(operationsPath(slug, '?error=invalid'))
  const [{ data: source }, { data: members }] = await Promise.all([
    access.service.from('organization_service_plans').select('title,notes,service_at,organization_service_tasks(title,details,position,assigned_to,due_at)').eq('id', sourceId).eq('organization_id', access.organization.id).maybeSingle(),
    access.service.from('organization_members').select('user_id').eq('organization_id', access.organization.id),
  ])
  if (!source || source.organization_service_tasks.length > 200) redirect(operationsPath(slug, '?error=invalid'))
  const { data: copy, error: planError } = await access.service.from('organization_service_plans').insert({
    organization_id: access.organization.id, title: source.title, notes: source.notes,
    service_at: serviceAt, status: 'draft', created_by: access.user.id, updated_by: access.user.id,
  }).select('id').single()
  if (planError || !copy) redirect(operationsPath(slug, '?error=save'))
  const membersSet = new Set((members ?? []).map(member => member.user_id))
  const difference = Date.parse(serviceAt) - Date.parse(source.service_at)
  const values = source.organization_service_tasks.map(task => ({
    service_plan_id: copy.id, title: task.title, details: task.details, position: task.position,
    assigned_to: task.assigned_to && membersSet.has(task.assigned_to) ? task.assigned_to : null,
    due_at: task.due_at ? new Date(Date.parse(task.due_at) + difference).toISOString() : null,
    created_by: access.user.id,
  }))
  if (values.length) {
    const { error } = await access.service.from('organization_service_tasks').insert(values)
    if (error) {
      await access.service.from('organization_service_plans').delete().eq('id', copy.id).eq('organization_id', access.organization.id)
      redirect(operationsPath(slug, '?error=save'))
    }
  }
  revalidatePath(operationsPath(slug))
  redirect(operationsPath(slug, '?saved=copy'))
}

export async function uploadOperationsFile(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'operations', [...OPERATIONS_MANAGERS])
  const file = form.get('file')
  const planId = String(form.get('plan_id') || '')
  if (planId) {
    if (!isUuid(planId)) redirect(operationsPath(slug, '?error=invalid'))
    const { data: plan } = await access.service.from('organization_service_plans').select('id').eq('id', planId).eq('organization_id', access.organization.id).maybeSingle()
    if (!plan) redirect(operationsPath(slug, '?error=invalid'))
  }
  if (!(file instanceof File)) redirect(operationsPath(slug, '?error=file'))
  let title: string, validated: ReturnType<typeof validateOperationsFile>, bytes: Uint8Array
  try {
    title = operationText(form.get('title'), 160)
    if (file.size < 1 || file.size > 5 * 1024 * 1024) throw new Error('Invalid size')
    bytes = new Uint8Array(await file.arrayBuffer())
    validated = validateOperationsFile(file.name, bytes)
  } catch { redirect(operationsPath(slug, '?error=file')) }
  const objectPath = `${access.organization.id}/${randomUUID()}`
  const { error: uploadError } = await access.service.storage.from('operations-files').upload(objectPath, bytes, { contentType: validated.contentType, upsert: false })
  if (uploadError) redirect(operationsPath(slug, '?error=save'))
  const { error: recordError } = await access.service.from('organization_operations_files').insert({
    organization_id: access.organization.id, title, filename: validated.filename,
    service_plan_id: planId || null,
    object_path: objectPath, content_type: validated.contentType, size_bytes: bytes.length,
    uploaded_by: access.user.id,
  })
  if (recordError) {
    await access.service.storage.from('operations-files').remove([objectPath])
    redirect(operationsPath(slug, '?error=save'))
  }
  revalidatePath(operationsPath(slug))
  redirect(operationsPath(slug, '?saved=file'))
}

export async function deleteOperationsFile(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'operations', [...OPERATIONS_MANAGERS])
  const fileId = String(form.get('file_id') || '')
  if (!isUuid(fileId)) redirect(operationsPath(slug, '?error=invalid'))
  const { data: file } = await access.service.from('organization_operations_files').select('id,object_path').eq('id', fileId).eq('organization_id', access.organization.id).maybeSingle()
  if (!file) redirect(operationsPath(slug, '?error=invalid'))
  const { error: removeError } = await access.service.storage.from('operations-files').remove([file.object_path])
  if (removeError) redirect(operationsPath(slug, '?error=save'))
  const { error } = await access.service.from('organization_operations_files').delete().eq('id', fileId).eq('organization_id', access.organization.id)
  if (error) redirect(operationsPath(slug, '?error=save'))
  revalidatePath(operationsPath(slug))
  redirect(operationsPath(slug, '?saved=file'))
}

export async function toggleServiceTask(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'operations')
  const taskId = String(form.get('task_id') || '')
  if (!isUuid(taskId)) redirect(operationsPath(slug, '?error=invalid'))
  const { data: task } = await access.service.from('organization_service_tasks')
    .select('id,completed_at,assigned_to,organization_service_plans!inner(organization_id)')
    .eq('id', taskId)
    .eq('organization_service_plans.organization_id', access.organization.id)
    .maybeSingle()
  if (!task) redirect(operationsPath(slug, '?error=invalid'))
  if (!canManageOrganization(access.role) && task.assigned_to !== access.user.id) redirect(operationsPath(slug, '?error=forbidden'))
  const completed = !task.completed_at
  const { error } = await access.service.from('organization_service_tasks').update({
    completed_at: completed ? new Date().toISOString() : null,
    completed_by: completed ? access.user.id : null,
    updated_at: new Date().toISOString(),
  }).eq('id', task.id)
  if (error) redirect(operationsPath(slug, '?error=save'))
  revalidatePath(operationsPath(slug))
}

export async function updateServicePlanStatus(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'operations', [...OPERATIONS_MANAGERS])
  const planId = String(form.get('plan_id') || '')
  const status = form.get('status')
  if (!isUuid(planId) || !isServicePlanStatus(status)) redirect(operationsPath(slug, '?error=invalid'))
  const { data, error } = await access.service.from('organization_service_plans').update({
    status,
    updated_by: access.user.id,
    updated_at: new Date().toISOString(),
  }).eq('id', planId).eq('organization_id', access.organization.id).select('id').maybeSingle()
  if (error || !data) redirect(operationsPath(slug, '?error=save'))
  revalidatePath(operationsPath(slug))
  redirect(operationsPath(slug, '?saved=status'))
}
