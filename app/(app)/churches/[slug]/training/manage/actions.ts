'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireOrganizationFeatureAccess } from '@/lib/auth/organizations'
import { isUuid } from '@/lib/validation'
import { parseRichText } from '@/lib/rich-text'
import { videoEmbed } from '@/lib/courses'
import { parseQuizDefinition } from '@/lib/training'

const TRAINING_ROLES = ['owner', 'admin', 'trainer'] as const

export async function saveOrganizationCourse(form: FormData) {
  const slug = String(form.get('slug') || '')
  const { organization, service } = await requireOrganizationFeatureAccess(slug, 'training', [...TRAINING_ROLES])
  const id = String(form.get('id') || '')
  const title = String(form.get('title') || '').trim()
  const description = String(form.get('description') || '').trim()
  if (!title || title.length > 200 || description.length > 10000 || (id && !isUuid(id))) redirect(`/churches/${slug}/training/manage?error=invalid`)
  const values = { title, description, min_tier: 'free', published: form.get('published') === 'on', organization_id: organization.id }
  const result = id
    ? await service.from('courses').update(values).eq('id', id).eq('organization_id', organization.id).select('id').maybeSingle()
    : await service.from('courses').insert(values).select('id').single()
  if (result.error || !result.data) redirect(`/churches/${slug}/training/manage?error=save`)
  revalidatePath(`/churches/${slug}/training`, 'layout')
  redirect(`/churches/${slug}/training/manage?saved=1`)
}

export async function saveOrganizationLesson(form: FormData) {
  const slug = String(form.get('slug') || '')
  const { organization, service } = await requireOrganizationFeatureAccess(slug, 'training', [...TRAINING_ROLES])
  const id = String(form.get('id') || '')
  const course_id = String(form.get('course_id') || '')
  const title = String(form.get('title') || '').trim()
  const module_name = String(form.get('module_name') || '').trim()
  const description = String(form.get('description') || '').trim()
  const video_url = String(form.get('video_url') || '').trim()
  const sort_order = Number(form.get('sort_order'))
  if (!isUuid(course_id) || (id && !isUuid(id)) || !title || title.length > 200 || !module_name || module_name.length > 200 || description.length > 10000 || !videoEmbed(video_url) || !Number.isSafeInteger(sort_order) || sort_order < 0 || sort_order > 10000) redirect(`/churches/${slug}/training/manage?error=invalid`)
  const { data: course } = await service.from('courses').select('id').eq('id', course_id).eq('organization_id', organization.id).maybeSingle()
  if (!course) redirect(`/churches/${slug}/training/manage?error=invalid`)
  let content
  try { content = parseRichText(String(form.get('content') || '')) } catch { redirect(`/churches/${slug}/training/manage?error=invalid`) }
  const values = { content, course_id, title, module_name, description, video_url, sort_order, published: form.get('published') === 'on' }
  const result = id
    ? await service.from('course_lessons').update(values).eq('id', id).eq('course_id', course_id).select('id').maybeSingle()
    : await service.from('course_lessons').insert(values).select('id').single()
  if (result.error || !result.data) redirect(`/churches/${slug}/training/manage?error=save`)
  revalidatePath(`/churches/${slug}/training`, 'layout')
  redirect(`/churches/${slug}/training/manage?saved=1`)
}

export async function deleteOrganizationTraining(form: FormData) {
  const slug = String(form.get('slug') || '')
  const { organization, service } = await requireOrganizationFeatureAccess(slug, 'training', [...TRAINING_ROLES])
  const id = String(form.get('id') || '')
  const kind = String(form.get('kind') || '')
  if (!isUuid(id) || !['course', 'lesson'].includes(kind)) redirect(`/churches/${slug}/training/manage?error=invalid`)
  if (kind === 'course') {
    const { data, error } = await service.from('courses').delete().eq('id', id).eq('organization_id', organization.id).select('id').maybeSingle()
    if (error || !data) redirect(`/churches/${slug}/training/manage?error=save`)
  } else {
    const { data: lesson } = await service.from('course_lessons').select('id,courses!inner(organization_id)').eq('id', id).eq('courses.organization_id', organization.id).maybeSingle()
    if (!lesson) redirect(`/churches/${slug}/training/manage?error=invalid`)
    const { error } = await service.from('course_lessons').delete().eq('id', id)
    if (error) redirect(`/churches/${slug}/training/manage?error=save`)
  }
  revalidatePath(`/churches/${slug}/training`, 'layout')
  redirect(`/churches/${slug}/training/manage?saved=1`)
}

export async function saveOrganizationQuiz(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'training', [...TRAINING_ROLES])
  const id = String(form.get('id') || '')
  const lessonId = String(form.get('lesson_id') || '')
  if (!isUuid(lessonId) || (id && !isUuid(id))) redirect(`/churches/${slug}/training/manage?error=invalid`)
  const { data: lesson } = await access.service.from('course_lessons')
    .select('id,courses!inner(organization_id)')
    .eq('id', lessonId)
    .eq('courses.organization_id', access.organization.id)
    .maybeSingle()
  if (!lesson) redirect(`/churches/${slug}/training/manage?error=invalid`)
  let quiz
  try { quiz = parseQuizDefinition(JSON.parse(String(form.get('quiz_definition') || 'null'))) }
  catch { redirect(`/churches/${slug}/training/manage?error=quiz`) }
  const values = { lesson_id: lessonId, title: quiz.title, passing_score: quiz.passingScore, questions: quiz.questions, published: quiz.published, updated_at: new Date().toISOString() }
  const result = id
    ? await access.service.from('lesson_quizzes').update(values).eq('id', id).eq('lesson_id', lessonId).select('id').maybeSingle()
    : await access.service.from('lesson_quizzes').insert({ ...values, created_by: access.user.id }).select('id').single()
  if (result.error || !result.data) redirect(`/churches/${slug}/training/manage?error=save`)
  revalidatePath(`/courses`, 'layout')
  redirect(`/churches/${slug}/training/manage?saved=quiz`)
}

export async function deleteOrganizationQuiz(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationFeatureAccess(slug, 'training', [...TRAINING_ROLES])
  const id = String(form.get('id') || '')
  if (!isUuid(id)) redirect(`/churches/${slug}/training/manage?error=invalid`)
  const { data: quiz } = await access.service.from('lesson_quizzes')
    .select('id,course_lessons!inner(courses!inner(organization_id))')
    .eq('id', id)
    .eq('course_lessons.courses.organization_id', access.organization.id)
    .maybeSingle()
  if (!quiz) redirect(`/churches/${slug}/training/manage?error=invalid`)
  const { error } = await access.service.from('lesson_quizzes').delete().eq('id', id)
  if (error) redirect(`/churches/${slug}/training/manage?error=save`)
  revalidatePath('/courses', 'layout')
  redirect(`/churches/${slug}/training/manage?saved=quiz`)
}
