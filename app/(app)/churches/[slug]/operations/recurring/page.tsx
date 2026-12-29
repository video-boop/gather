import Link from 'next/link'
import { requireOrganizationFeatureAccess } from '@/lib/auth/organizations'
import { createWeeklyServiceRecurrence, manageWeeklyServiceRecurrence } from '../actions'

type Rule = { id: string; source_plan_id: string; starts_at: string; timezone: string; active: boolean }
type Plan = { id: string; title: string; service_at: string; recurrence_id: string | null }

export default async function RecurringServicePlans({ params, searchParams }: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ error?: string; saved?: string }>
}) {
  const { slug } = await params
  const access = await requireOrganizationFeatureAccess(slug, 'operations', ['owner', 'admin'])
  const [{ data: rules, error: ruleError }, { data: plans, error: planError }] = await Promise.all([
    access.service.from('organization_service_recurrences').select('id,source_plan_id,starts_at,timezone,active')
      .eq('organization_id', access.organization.id).order('created_at', { ascending: false }),
    access.service.from('organization_service_plans').select('id,title,service_at,recurrence_id')
      .eq('organization_id', access.organization.id).order('service_at', { ascending: false }),
  ])
  if (ruleError || planError) throw new Error('Could not load recurring service plans.')
  const typedRules = (rules ?? []) as Rule[]
  const typedPlans = (plans ?? []) as Plan[]
  const sourceIds = new Set(typedRules.map(rule => rule.source_plan_id))
  const names = new Map(typedPlans.map(plan => [plan.id, plan.title]))
  const availablePlans = typedPlans.filter(plan => plan.recurrence_id === null && !sourceIds.has(plan.id))
  const status = await searchParams
  const errorMessages: Record<string, string> = {
    invalid: 'Choose a first date after the source plan, within the next year.',
    duplicate: 'That service plan already has a weekly schedule. Pause or remove it below before creating another.',
    save: 'The schedule could not be saved. Please try again.',
  }

  return <div className="explore-page">
    <Link className="explore-text-link" href={`/churches/${slug}/operations`}>← Operations</Link>
    <header className="explore-hero"><p className="explore-eyebrow">RECURRING SERVICE PLANS</p><h1>Make every week ready.</h1><p>Choose a plan as your template. We create the next four weeks of service plans automatically, with fresh tasks, assignments, and due times.</p></header>
    {status.error && <p role="alert" className="form-error">{errorMessages[status.error] ?? errorMessages.save}</p>}
    {status.saved && <p role="status">Weekly schedule updated.</p>}

    <section className="course-admin-section"><h2>Start a weekly schedule</h2><p className="operations-notes">Choose the first new service after your source plan. That date sets the weekday and local time in {access.organization.timezone}. Each week copies the source plan’s current tasks; existing weeks keep their own changes.</p>
      <form action={createWeeklyServiceRecurrence} className="course-admin-form"><input type="hidden" name="slug" value={slug} />
        <label>Plan to repeat<select name="source_plan_id" required defaultValue=""><option value="" disabled>Choose a service plan</option>{availablePlans.map(plan => <option key={plan.id} value={plan.id}>{plan.title} · {new Date(plan.service_at).toLocaleDateString('en-US', { timeZone: access.organization.timezone })}</option>)}</select></label>
        <label>First service date and time<input type="datetime-local" name="starts_at" required /></label>
        <button className="btn btn-primary" disabled={!availablePlans.length}>Start weekly schedule</button>
      </form>
      {!availablePlans.length && <p className="empty-state">Create a new standalone service plan to start another weekly schedule.</p>}
    </section>

    <section className="course-admin-section"><p className="explore-eyebrow">YOUR SCHEDULES</p><h2>Weekly rules</h2>
      <div className="operations-file-list">{typedRules.map(rule => {
        const start = new Date(rule.starts_at)
        const label = start.toLocaleString('en-US', { timeZone: rule.timezone, weekday: 'long', hour: 'numeric', minute: '2-digit' })
        const generated = typedPlans.filter(plan => plan.recurrence_id === rule.id).length
        return <div className="card" key={rule.id}><div><strong>{names.get(rule.source_plan_id) ?? 'Service plan'}</strong><p>Every {label} · {rule.active ? 'Active' : 'Paused'} · {generated} plans created</p><small>First service: {start.toLocaleString('en-US', { timeZone: rule.timezone, dateStyle: 'medium', timeStyle: 'short' })}</small></div><div className="operations-rule-actions"><form action={manageWeeklyServiceRecurrence}><input type="hidden" name="slug" value={slug} /><input type="hidden" name="recurrence_id" value={rule.id} /><input type="hidden" name="operation" value={rule.active ? 'pause' : 'resume'} /><button className="btn btn-ghost btn-sm">{rule.active ? 'Pause' : 'Resume'}</button></form><form action={manageWeeklyServiceRecurrence}><input type="hidden" name="slug" value={slug} /><input type="hidden" name="recurrence_id" value={rule.id} /><input type="hidden" name="operation" value="remove" /><button className="btn btn-ghost btn-sm">Remove rule</button></form></div></div>
      })}</div>
      {!typedRules.length && <p className="empty-state">No weekly schedules yet.</p>}
      <p className="operations-notes">Pausing or removing a rule stops future creation. Plans already created remain available in Operations.</p>
    </section>
  </div>
}
