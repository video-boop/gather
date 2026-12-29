import { getOrganizationAccess } from '@/lib/auth/organizations'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { gradeQuiz, type QuizQuestion } from '@/lib/training'
import { isUuid } from '@/lib/validation'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id)) return Response.json({ error: 'Invalid quiz.' }, { status: 400 })
  const auth = await createClient()
  const { data: { user } } = await auth.auth.getUser()
  if (!user) return Response.json({ error: 'Sign in required.' }, { status: 401 })
  const service = createServiceClient()
  const { data: quiz, error } = await service.from('lesson_quizzes')
    .select('id,lesson_id,passing_score,questions,published,course_lessons!inner(course_id)')
    .eq('id', id)
    .maybeSingle()
  if (error) return Response.json({ error: 'Could not load the quiz.' }, { status: 500 })
  if (!quiz?.published) return Response.json({ error: 'Quiz unavailable.' }, { status: 404 })
  const relation = Array.isArray(quiz.course_lessons) ? quiz.course_lessons[0] : quiz.course_lessons
  const { data: course } = await service.from('courses').select('organization_id,organizations!inner(slug)').eq('id', relation.course_id).maybeSingle()
  const organization = Array.isArray(course?.organizations) ? course.organizations[0] : course?.organizations
  if (!course?.organization_id || !organization?.slug) return Response.json({ error: 'Quiz unavailable.' }, { status: 404 })
  const access = await getOrganizationAccess(organization.slug)
  if (!access || !access.paid || !access.teams.features.training || access.user.id !== user.id) return Response.json({ error: 'Forbidden.' }, { status: 403 })
  const body = await request.json().catch(() => null)
  let scorePercent
  try { scorePercent = gradeQuiz(quiz.questions as QuizQuestion[], body?.answers) }
  catch (cause) { return Response.json({ error: cause instanceof Error ? cause.message : 'Answer every question.' }, { status: 400 }) }
  const passed = scorePercent >= quiz.passing_score
  const { error: attemptError } = await service.from('quiz_attempts').insert({ quiz_id: quiz.id, user_id: user.id, score_percent: scorePercent, passed })
  if (attemptError) return Response.json({ error: 'Could not save the quiz attempt.' }, { status: 500 })
  if (passed) {
    const { error: progressError } = await service.from('lesson_progress').upsert({ user_id: user.id, lesson_id: quiz.lesson_id }, { onConflict: 'user_id,lesson_id', ignoreDuplicates: true })
    if (progressError) return Response.json({ error: 'Your score was saved, but lesson progress could not be updated.' }, { status: 500 })
  }
  return Response.json({ scorePercent, passed, passingScore: quiz.passing_score })
}
