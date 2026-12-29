import Link from 'next/link'
import LessonNotesEditor from '@/components/courses/LessonNotesEditor'
import { SaveButton, DeleteButton } from '@/components/courses/AdminFormControls'
import { videoEmbed } from '@/lib/courses'
import { requireAdmin } from '@/lib/auth/admin'
import { missingCourseSchema } from '@/lib/courses'
import { saveCourse, saveLesson, deleteContent, renameModule } from './actions'
import { TIERS } from '@/lib/validation'

type Course = { id: string; title: string; description: string; min_tier: string; published: boolean }
type Lesson = { content?: import("@tiptap/react").JSONContent | null; id: string; title: string; module_name: string; description: string; video_url: string; sort_order: number; published: boolean; course_id: string }
function CourseForm({ course }: { course?: Course }) {
 return <form action={saveCourse} className="course-admin-form"><input type="hidden" name="id" value={course?.id ?? ''} /><label>Course title<input name="title" required maxLength={200} defaultValue={course?.title} /></label><label>Description<textarea name="description" maxLength={10000} defaultValue={course?.description} /></label><label>Membership<select name="min_tier" defaultValue={course?.min_tier ?? 'training'}>{TIERS.map(t => <option key={t}>{t}</option>)}</select></label><label><input type="checkbox" name="published" defaultChecked={course?.published} /> Published</label><SaveButton>{course ? 'Save course' : 'Create course'}</SaveButton></form>
}
function LessonForm({ courseId, lesson }: { courseId: string; lesson?: Lesson }) {
 return <form action={saveLesson} className="course-admin-form"><input type="hidden" name="id" value={lesson?.id ?? ''} /><input type="hidden" name="course_id" value={courseId} /><label>Lesson title<input name="title" required maxLength={200} defaultValue={lesson?.title} /></label><label>Module<input name="module_name" required maxLength={200} defaultValue={lesson?.module_name ?? ''} /></label><LessonNotesEditor content={lesson?.content} description={lesson?.description} /><label>YouTube or Vimeo video URL<input name="video_url" type="url" required defaultValue={lesson?.video_url} placeholder="https://www.youtube.com/watch?v=…" /></label><label>Lesson order<input name="sort_order" type="number" required min={0} max={10000} defaultValue={lesson?.sort_order ?? 0} /></label><label><input type="checkbox" name="published" defaultChecked={lesson?.published} /> Published</label><SaveButton>{lesson ? 'Save lesson' : 'Add lesson'}</SaveButton></form>
}
export default async function AdminCourses({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; q?: string; status?: string }> }) {
 const { service } = await requireAdmin('courses')
 const { data: courses, error } = await service.from('courses').select('*').is('organization_id', null).order('created_at')
 if (missingCourseSchema(error)) return <div className="explore-page"><h1>Course manager</h1><p>Course management is being set up. Your library will be available here once setup is complete.</p></div>
 if (error) throw new Error('Could not load courses.')
 const { data: lessons, error: lessonError } = await service.from('course_lessons').select('*').order('sort_order')
 if (lessonError) throw new Error('Could not load lessons.')
 const status = await searchParams
 const query = (status.q ?? '').trim().toLowerCase()
 const filtered = courses?.filter(c => `${c.title} ${c.description}`.toLowerCase().includes(query) && (status.status === 'published' ? c.published : status.status === 'draft' ? !c.published : true))
 return <div className="explore-page"><h1>Course manager</h1><p>Create a course, add its lessons, then publish both when ready.</p><p>Supported videos: standard YouTube watch links and public Vimeo video links. Configure video privacy with your hosting provider.</p>
 {status.error && <p role="alert">{status.error === 'invalid' ? 'Check the required fields and use a supported video URL.' : 'Could not save. Please try again.'}</p>}{status.saved && <p role="status">Saved.</p>}
 <details className="course-admin-section"><summary>+ New course</summary><CourseForm /></details>
 <form className="course-admin-form" method="get"><label>Search courses<input type="search" name="q" defaultValue={status.q} placeholder="Search by title or description" /></label><label>Show<select name="status" defaultValue={status.status ?? 'all'}><option value="all">All courses</option><option value="draft">Drafts</option><option value="published">Published</option></select></label><button className="btn btn-outline">Filter courses</button><Link href="/admin/courses">Clear filters</Link></form>
 <p>{filtered?.length ?? 0} courses · {lessons?.length ?? 0} lessons in your library</p>
 {filtered?.map(course => {
  const courseLessons = lessons?.filter(l => l.course_id === course.id) ?? []
  const modules = [...new Set(courseLessons.map(l => l.module_name))]
  return <section className="course-admin-section" key={course.id}>
    <h2>{course.title} · {course.published ? 'Published' : 'Draft'}</h2>
    <p>{courseLessons.length} lessons · {modules.length} modules · {course.min_tier} membership</p>
    <details><summary>Edit course & access</summary><CourseForm course={course} /></details>
    <details><summary>Manage modules</summary><p>Set a lesson’s module name to move it. Renaming a module updates all its lessons in this course. Lesson order controls the sequence across modules.</p>{modules.map(name => <form key={name} action={renameModule} className="course-admin-form"><input type="hidden" name="course_id" value={course.id} /><input type="hidden" name="previous" value={name} /><label>Module name<input name="module_name" required maxLength={200} defaultValue={name} /></label><SaveButton>Rename module</SaveButton></form>)}{!modules.length && <p>Add your first lesson to create a module.</p>}</details>
    {courseLessons.map(lesson => <details key={lesson.id}><summary>{lesson.sort_order}. {lesson.title} · {lesson.module_name} · {lesson.published ? 'Published' : 'Draft'}</summary>
      <LessonForm courseId={course.id} lesson={lesson} />
      <details><summary>Preview saved video</summary>{videoEmbed(lesson.video_url) && <iframe loading="lazy" title={`Preview: ${lesson.title}`} src={videoEmbed(lesson.video_url)!} allow="fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" style={{ width: '100%', aspectRatio: '16 / 9', border: 0 }} />}</details>
      <form action={deleteContent}><input type="hidden" name="kind" value="lesson" /><input type="hidden" name="id" value={lesson.id} /><DeleteButton message={`Delete “${lesson.title}” and its member completion records? This cannot be undone.`} /></form>
    </details>)}
    <details><summary>+ Add lesson</summary><LessonForm courseId={course.id} /></details>
    <details><summary>Delete course</summary><p>This permanently removes the course, all its lessons, and member completion records. To hide it without losing data, uncheck Published in the course editor.</p><form action={deleteContent}><input type="hidden" name="kind" value="course" /><input type="hidden" name="id" value={course.id} /><DeleteButton message={`Permanently delete “${course.title}”, all lessons, and member progress? This cannot be undone.`} /></form></details>
  </section>
 })}
 {!filtered?.length && <p>{courses?.length ? 'No courses match your filters.' : 'Your library is empty. Create your first course above.'}</p>}
 </div>
}
