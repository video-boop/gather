'use server'
import { requireAdmin } from '@/lib/auth/admin'
import { isTier, isUuid } from '@/lib/validation'
import { parseRichText } from '@/lib/rich-text'
import { videoEmbed } from '@/lib/courses'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function saveCourse(form: FormData) {
 const { service } = await requireAdmin('courses')
 const id = String(form.get('id') || '')
 const title = String(form.get('title') || '').trim()
 const description = String(form.get('description') || '').trim()
 const min_tier = String(form.get('min_tier') || '')
 if (!title || title.length > 200 || description.length > 10000 || !isTier(min_tier) || (id && !isUuid(id))) redirect('/admin/courses?error=invalid')
 const values = { title, description, min_tier, published: form.get('published') === 'on' }
 const result = id ? await service.from('courses').update(values).eq('id', id).select('id').single() : await service.from('courses').insert(values).select('id').single()
 if (result.error || !result.data) redirect('/admin/courses?error=save')
 revalidatePath('/courses', 'layout'); revalidatePath('/admin/courses')
 redirect('/admin/courses?saved=1')
}
export async function saveLesson(form: FormData) {
 const { service } = await requireAdmin('courses')
 const id = String(form.get('id') || '')
 const course_id = String(form.get('course_id') || '')
 const title = String(form.get('title') || '').trim()
 const module_name = String(form.get('module_name') || '').trim()
 const description = String(form.get('description') || '').trim()
 const video_url = String(form.get('video_url') || '').trim()
 const sort_order = Number(form.get('sort_order'))
 if (!isUuid(course_id) || (id && !isUuid(id)) || !title || title.length > 200 || !module_name || module_name.length > 200 || description.length > 10000 || !videoEmbed(video_url) || !Number.isSafeInteger(sort_order) || sort_order < 0 || sort_order > 10000) redirect('/admin/courses?error=invalid')
 let content
 try { content = parseRichText(String(form.get('content') || '')) } catch { redirect('/admin/courses?error=invalid') }
 const values = { content, course_id, title, module_name, description, video_url, sort_order, published: form.get('published') === 'on' }
 const result = id ? await service.from('course_lessons').update(values).eq('id', id).eq('course_id', course_id).select('id').single() : await service.from('course_lessons').insert(values).select('id').single()
 if (result.error || !result.data) redirect('/admin/courses?error=save')
 revalidatePath('/courses', 'layout'); revalidatePath('/admin/courses')
 redirect('/admin/courses?saved=1')
}

export async function deleteContent(form: FormData) {
 const { service } = await requireAdmin('courses')
 const id = String(form.get('id') || '')
 const kind = form.get('kind')
 if (!isUuid(id) || !['course', 'lesson'].includes(String(kind))) redirect('/admin/courses?error=invalid')
 const table = kind === 'course' ? 'courses' : 'course_lessons'
 const { data, error } = await service.from(table).delete().eq('id', id).select('id').single()
 if (error || !data) redirect('/admin/courses?error=save')
 revalidatePath('/courses', 'layout'); revalidatePath('/admin/courses')
 redirect('/admin/courses?saved=1')
}

export async function renameModule(form: FormData) {
 const { service } = await requireAdmin('courses')
 const courseId = String(form.get('course_id') || '')
 const previous = String(form.get('previous') || '')
 const name = String(form.get('module_name') || '').trim()
 if (!isUuid(courseId) || !previous || !name || name.length > 200) redirect('/admin/courses?error=invalid')
 const { data, error } = await service.from('course_lessons').update({ module_name: name }).eq('course_id', courseId).eq('module_name', previous).select('id')
 if (error || !data?.length) redirect('/admin/courses?error=save')
 revalidatePath('/courses', 'layout'); revalidatePath('/admin/courses')
 redirect('/admin/courses?saved=1')
}
