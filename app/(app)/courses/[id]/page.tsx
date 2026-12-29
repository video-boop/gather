import Link from 'next/link'
import RichContent from '@/components/editor/RichContent'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isUuid } from '@/lib/validation'
import { videoEmbed } from '@/lib/courses'
import LessonComplete from '@/components/courses/LessonComplete'
import QuizPlayer from '@/components/courses/QuizPlayer'
import { getOrganizationAccess } from '@/lib/auth/organizations'
import { publicQuizQuestions, type QuizQuestion } from '@/lib/training'

export default async function CoursePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lesson?: string }> }) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) notFound()
  const { data: course, error } = await db.from('courses').select('id,title,description,organization_id,organizations(slug,name)').eq('id', id).maybeSingle()
  if (error) throw new Error('Could not load this course.')
  if (!course) notFound()
  const [{ data: lessons, error: lessonsError }, { data: progress, error: progressError }] = await Promise.all([
    db.from('course_lessons').select('id,title,module_name,description,video_url,content').eq('course_id', id).order('sort_order').order('id'),
    db.from('lesson_progress').select('lesson_id'),
  ])
  if (lessonsError || progressError) throw new Error('Could not load lessons or progress.')
  const completed = new Set(progress?.map(p => p.lesson_id))
  const requested = (await searchParams).lesson
  const current = lessons?.find(l => l.id === requested) ?? lessons?.find(l => !completed.has(l.id)) ?? lessons?.[0]
  const total = lessons?.length ?? 0
  const done = lessons?.filter(l => completed.has(l.id)).length ?? 0
  const embed = current ? videoEmbed(current.video_url) : null
  const organization = Array.isArray(course.organizations) ? course.organizations[0] : course.organizations as { slug: string; name: string } | null
  let quiz: { id: string; title: string; passingScore: number; questions: { prompt: string; options: string[] }[] } | null = null
  let latestAttempt: { score_percent: number; passed: boolean } | undefined
  if (organization && current) {
    const access = await getOrganizationAccess(organization.slug)
    if (!access?.paid || !access.teams.features.training) notFound()
    const { data: quizRecord, error: quizError } = await access.service.from('lesson_quizzes').select('id,title,passing_score,questions').eq('lesson_id', current.id).eq('published', true).maybeSingle()
    if (quizError) throw new Error('Could not load the lesson quiz.')
    if (quizRecord) {
      quiz = { id: quizRecord.id, title: quizRecord.title, passingScore: quizRecord.passing_score, questions: publicQuizQuestions(quizRecord.questions as QuizQuestion[]) }
      const { data: attempt } = await access.service.from('quiz_attempts').select('score_percent,passed').eq('quiz_id', quizRecord.id).eq('user_id', user.id).order('submitted_at', { ascending: false }).limit(1).maybeSingle()
      latestAttempt = attempt ?? undefined
    }
  }
  return <div className="explore-page"><Link className="explore-text-link" href={organization ? `/churches/${organization.slug}/training` : '/courses'}>← {organization ? `${organization.name} training` : 'All courses'}</Link>
    <header className="explore-hero"><h1>{course.title}</h1><p>{course.description}</p><p>{done} of {total} lessons complete</p><progress aria-label="Course completion" value={done} max={total || 1} style={{ width: '100%', accentColor: 'var(--purple)' }} /></header>
    {current ? <section aria-label="Current lesson">
      {embed ? <iframe title={current.title} src={embed} allow="fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" style={{ width: '100%', aspectRatio: '16 / 9', border: 0, borderRadius: 12 }} /> : <p>Video unavailable. Please contact the community team.</p>}
      <h2 style={{ marginTop: 20 }}>{current.title}</h2><RichContent content={current.content} fallback={current.description} />{quiz ? <QuizPlayer quiz={quiz} latestAttempt={latestAttempt} /> : <LessonComplete key={current.id} lessonId={current.id} complete={completed.has(current.id)} />}
    </section> : <p>Lessons are being prepared. Check back soon.</p>}
    <nav aria-label="Course lessons" style={{ marginTop: 28 }}>{lessons?.map((lesson, i) => <Link className="course-lesson-link" aria-current={current?.id === lesson.id ? 'page' : undefined} key={lesson.id} href={`/courses/${id}?lesson=${lesson.id}`}><span>{completed.has(lesson.id) ? '✓' : i + 1}</span><span><small>{lesson.module_name}</small><strong>{lesson.title}</strong></span></Link>)}</nav>
  </div>
}
