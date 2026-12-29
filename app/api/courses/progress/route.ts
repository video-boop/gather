import { createClient } from '@/lib/supabase/server'
import { isUuid } from '@/lib/validation'
async function update(request: Request, complete: boolean) {
 const db = await createClient()
 const { data: { user } } = await db.auth.getUser()
 if (!user) return Response.json({ error: 'Sign in required.' }, { status: 401 })
 const body = await request.json().catch(() => null)
 if (!isUuid(body?.lessonId)) return Response.json({ error: 'Invalid lesson.' }, { status: 400 })
 const { data: lesson, error: lessonError } = await db.from('course_lessons').select('id').eq('id', body.lessonId).maybeSingle()
 if (lessonError) return Response.json({ error: 'Could not load lesson.' }, { status: 500 })
 if (!lesson) return Response.json({ error: 'Lesson unavailable.' }, { status: 404 })
 const result = complete
   ? await db.from('lesson_progress').insert({ user_id: user.id, lesson_id: lesson.id })
   : await db.from('lesson_progress').delete().eq('user_id', user.id).eq('lesson_id', lesson.id)
 if (result.error && !(complete && result.error.code === '23505')) return Response.json({ error: 'Could not save progress.' }, { status: 500 })
 return Response.json({ ok: true })
}
export async function POST(request: Request) { return update(request, true) }
export async function DELETE(request: Request) { return update(request, false) }
