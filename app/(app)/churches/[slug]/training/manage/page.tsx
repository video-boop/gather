import Link from 'next/link'
import LessonNotesEditor from '@/components/courses/LessonNotesEditor'
import { DeleteButton, SaveButton } from '@/components/courses/AdminFormControls'
import QuizEditor from '@/components/courses/QuizEditor'
import { requireOrganizationFeatureAccess } from '@/lib/auth/organizations'
import { saveOrganizationCourse, saveOrganizationLesson, deleteOrganizationTraining } from './actions'

type Course = { id: string; title: string; description: string; published: boolean }
type Lesson = { id: string; course_id: string; title: string; module_name: string; description: string; video_url: string; sort_order: number; published: boolean; content?: import('@tiptap/react').JSONContent | null }
type Quiz = { id: string; lesson_id: string; title: string; passing_score: number; questions: import('@/lib/training').QuizQuestion[]; published: boolean }

function CourseForm({ slug, course }: { slug: string; course?: Course }) {
  return <form action={saveOrganizationCourse} className="course-admin-form"><input type="hidden" name="slug" value={slug} /><input type="hidden" name="id" value={course?.id ?? ''} /><label>Course title<input name="title" required maxLength={200} defaultValue={course?.title} /></label><label>Description<textarea name="description" maxLength={10000} defaultValue={course?.description} /></label><label><input type="checkbox" name="published" defaultChecked={course?.published} /> Published to this Gathering Place</label><SaveButton>{course ? 'Save course' : 'Create course'}</SaveButton></form>
}

function LessonForm({ slug, courseId, lesson }: { slug: string; courseId: string; lesson?: Lesson }) {
  return <form action={saveOrganizationLesson} className="course-admin-form"><input type="hidden" name="slug" value={slug} /><input type="hidden" name="id" value={lesson?.id ?? ''} /><input type="hidden" name="course_id" value={courseId} /><label>Lesson title<input name="title" required maxLength={200} defaultValue={lesson?.title} /></label><label>Module<input name="module_name" required maxLength={200} defaultValue={lesson?.module_name ?? 'Getting started'} /></label><LessonNotesEditor content={lesson?.content} description={lesson?.description} /><label>YouTube or Vimeo video URL<input name="video_url" type="url" required defaultValue={lesson?.video_url} placeholder="https://www.youtube.com/watch?v=…" /></label><label>Lesson order<input name="sort_order" type="number" required min={0} max={10000} defaultValue={lesson?.sort_order ?? 0} /></label><label><input type="checkbox" name="published" defaultChecked={lesson?.published} /> Published to this Gathering Place</label><SaveButton>{lesson ? 'Save lesson' : 'Add lesson'}</SaveButton></form>
}

export default async function OrganizationTrainingManager({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string; saved?: string }> }) {
  const { slug } = await params
  const { organization, service } = await requireOrganizationFeatureAccess(slug, 'training', ['owner', 'admin', 'trainer'])
  const [{ data: courses, error }, { data: lessons, error: lessonsError }, { data: quizzes, error: quizzesError }] = await Promise.all([
    service.from('courses').select('id,title,description,published').eq('organization_id', organization.id).order('created_at'),
    service.from('course_lessons').select('id,course_id,title,module_name,description,video_url,sort_order,published,content,courses!inner(organization_id)').eq('courses.organization_id', organization.id).order('sort_order'),
    service.from('lesson_quizzes').select('id,lesson_id,title,passing_score,questions,published,course_lessons!inner(courses!inner(organization_id))').eq('course_lessons.courses.organization_id', organization.id),
  ])
  if (error || lessonsError || quizzesError) throw new Error('Could not load the church training manager.')
  const status = await searchParams
  return <div className="explore-page"><Link className="explore-text-link" href={`/churches/${slug}/training`}>← Team training</Link><header className="explore-hero"><p className="explore-eyebrow">TRAINING MANAGER</p><h1>{organization.name}</h1><p>Create private courses, lessons, and knowledge checks specifically for this production team.</p></header>
    <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><Link className="btn btn-ghost" href={`/churches/${slug}/training/pathways`}>Pathways & assignments</Link><Link className="btn btn-ghost" href={`/churches/${slug}/training/progress`}>Progress report</Link></p>
    {status.saved && <p role="status">Saved.</p>}{status.error && <p role="alert" className="form-error">{status.error === 'invalid' ? 'Check the required fields and use a supported YouTube or Vimeo URL.' : status.error === 'quiz' ? 'Every quiz needs a title, passing score, and valid questions with one correct answer.' : 'Could not save. Please try again.'}</p>}
    <details className="course-admin-section"><summary>+ New team course</summary><CourseForm slug={slug} /></details>
    <p>{courses?.length ?? 0} courses · {lessons?.length ?? 0} lessons</p>
    {courses?.map(course => {
      const courseLessons = (lessons ?? []).filter(lesson => lesson.course_id === course.id) as Lesson[]
      return <section className="course-admin-section" key={course.id}><h2>{course.title} · {course.published ? 'Published' : 'Draft'}</h2><p>{courseLessons.length} lessons</p><details><summary>Edit course</summary><CourseForm slug={slug} course={course} /></details>
        {courseLessons.map(lesson => { const quiz = (quizzes ?? []).find(item => item.lesson_id === lesson.id) as Quiz | undefined; return <details key={lesson.id}><summary>{lesson.sort_order}. {lesson.title} · {lesson.module_name} · {lesson.published ? 'Published' : 'Draft'}{quiz ? ` · Quiz ${quiz.published ? 'published' : 'draft'}` : ''}</summary><LessonForm slug={slug} courseId={course.id} lesson={lesson} /><details><summary>{quiz ? 'Edit lesson quiz' : '+ Add lesson quiz'}</summary><QuizEditor slug={slug} lessonId={lesson.id} quiz={quiz} /></details><form action={deleteOrganizationTraining}><input type="hidden" name="slug" value={slug} /><input type="hidden" name="kind" value="lesson" /><input type="hidden" name="id" value={lesson.id} /><DeleteButton message={`Delete “${lesson.title}” and its completion records?`}/></form></details> })}
        <details><summary>+ Add lesson</summary><LessonForm slug={slug} courseId={course.id} /></details><details><summary>Delete course</summary><form action={deleteOrganizationTraining}><input type="hidden" name="slug" value={slug} /><input type="hidden" name="kind" value="course" /><input type="hidden" name="id" value={course.id} /><DeleteButton message={`Delete “${course.title}”, all lessons, and completion records?`}/></form></details>
      </section>
    })}
    {!courses?.length && <div className="explore-empty"><h2>Create the first team course</h2><p>Add a course, then organize its videos and written content into lessons.</p></div>}
  </div>
}
