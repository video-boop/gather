'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireOrganizationFeatureAccess } from '@/lib/auth/organizations'
import { isUuid } from '@/lib/validation'

const TRAINING_ROLES = ['owner', 'admin', 'trainer'] as const
const destination = (slug: string, status: string) => `/churches/${slug}/training/pathways?${status}`

export async function saveLearningPath(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'training', [...TRAINING_ROLES])
  const id = String(form.get('id') || '')
  const title = String(form.get('title') || '').trim()
  const description = String(form.get('description') || '').trim()
  const courseIds = [...new Set(form.getAll('course_ids').map(String))]
  if ((id && !isUuid(id)) || !title || title.length > 200 || description.length > 10000 || courseIds.length < 1 || courseIds.length > 50 || courseIds.some(courseId => !isUuid(courseId))) redirect(destination(slug, 'error=invalid'))
  const { data: courses } = await access.service.from('courses').select('id').eq('organization_id', access.organization.id).in('id', courseIds)
  if (courses?.length !== courseIds.length) redirect(destination(slug, 'error=invalid'))
  const values = { organization_id: access.organization.id, title, description, published: form.get('published') === 'on', updated_at: new Date().toISOString() }
  const result = id
    ? await access.service.from('learning_paths').update(values).eq('id', id).eq('organization_id', access.organization.id).select('id').maybeSingle()
    : await access.service.from('learning_paths').insert({ ...values, created_by: access.user.id }).select('id').single()
  if (result.error || !result.data) redirect(destination(slug, 'error=save'))
  const pathId = result.data.id
  const { error: deleteError } = await access.service.from('learning_path_courses').delete().eq('path_id', pathId)
  const { error: courseError } = deleteError ? { error: deleteError } : await access.service.from('learning_path_courses').insert(courseIds.map((courseId, index) => ({ path_id: pathId, course_id: courseId, sort_order: index })))
  if (courseError) redirect(destination(slug, 'error=save'))
  revalidatePath(`/churches/${slug}/training`, 'layout')
  redirect(destination(slug, 'saved=path'))
}

export async function deleteLearningPath(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'training', [...TRAINING_ROLES])
  const id = String(form.get('id') || '')
  if (!isUuid(id)) redirect(destination(slug, 'error=invalid'))
  const { data, error } = await access.service.from('learning_paths').delete().eq('id', id).eq('organization_id', access.organization.id).select('id').maybeSingle()
  if (error || !data) redirect(destination(slug, 'error=save'))
  revalidatePath(`/churches/${slug}/training`, 'layout')
  redirect(destination(slug, 'saved=deleted'))
}

export async function assignLearningPath(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'training', [...TRAINING_ROLES])
  const pathId = String(form.get('path_id') || '')
  const userId = String(form.get('user_id') || '')
  const dueValue = String(form.get('due_at') || '')
  if (!isUuid(pathId) || !isUuid(userId) || (dueValue && !/^\d{4}-\d{2}-\d{2}$/.test(dueValue))) redirect(destination(slug, 'error=invalid'))
  const dueDate = dueValue ? new Date(`${dueValue}T23:59:59.999Z`) : null
  if (dueDate && Number.isNaN(dueDate.getTime())) redirect(destination(slug, 'error=invalid'))
  const dueAt = dueDate?.toISOString() ?? null
  const [{ data: path }, { data: member }] = await Promise.all([
    access.service.from('learning_paths').select('id').eq('id', pathId).eq('organization_id', access.organization.id).eq('published', true).maybeSingle(),
    access.service.from('organization_members').select('user_id').eq('organization_id', access.organization.id).eq('user_id', userId).maybeSingle(),
  ])
  if (!path || !member) redirect(destination(slug, 'error=invalid'))
  const { error } = await access.service.from('training_assignments').upsert({ organization_id: access.organization.id, path_id: pathId, user_id: userId, assigned_by: access.user.id, due_at: dueAt, assigned_at: new Date().toISOString() }, { onConflict: 'path_id,user_id' })
  if (error) redirect(destination(slug, 'error=save'))
  revalidatePath(`/churches/${slug}/training`, 'layout')
  redirect(destination(slug, 'saved=assignment'))
}

export async function removeLearningAssignment(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'training', [...TRAINING_ROLES])
  const id = String(form.get('id') || '')
  if (!isUuid(id)) redirect(destination(slug, 'error=invalid'))
  const { data, error } = await access.service.from('training_assignments').delete().eq('id', id).eq('organization_id', access.organization.id).select('id').maybeSingle()
  if (error || !data) redirect(destination(slug, 'error=save'))
  revalidatePath(`/churches/${slug}/training`, 'layout')
  redirect(destination(slug, 'saved=assignment'))
}
