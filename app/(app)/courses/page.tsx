import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { missingCourseSchema } from '@/lib/courses'

export default async function CoursesPage() {
  const db = await createClient()
  const { data: courses, error } = await db.from('courses').select('id,title,description,min_tier').is('organization_id', null).order('created_at')
  if (error && !missingCourseSchema(error)) throw new Error('Could not load courses.')
  return <div className="explore-page">
    <Link className="explore-text-link" href="/spaces">← Explore groups</Link>
    <header className="explore-hero"><p className="explore-eyebrow">TRAINING</p><h1>Build your skills.<br /><span>One lesson at a time.</span></h1><p>Practical video training for the people behind Sunday’s stream.</p></header>
    <div className="explore-grid">{courses?.map(course => <Link className="explore-card" href={`/courses/${course.id}`} key={course.id}><div className="explore-card-top">▶ VIDEO COURSE</div><h2>{course.title}</h2><p>{course.description}</p><div className="explore-card-footer"><span>{course.min_tier} membership</span><span>View lessons →</span></div></Link>)}</div>
    {!courses?.length && <div className="explore-empty"><h2>The lesson library is on its way</h2><p>No published courses are available for your membership yet.</p><Link className="explore-text-link" href="/upgrade">Explore membership options →</Link></div>}
  </div>
}
