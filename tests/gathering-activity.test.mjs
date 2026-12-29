import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import { createRequire } from 'node:module'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
const require = createRequire(import.meta.url)
const source = fs.readFileSync(new URL('../components/organizations/GatheringPlaceActivity.tsx', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText

async function render({ rows = {}, errors = {}, posts = [], postError = false } = {}) {
  const calls = []
  const db = { from(table) {
    const query = { then(resolve, reject) { return Promise.resolve({ data: rows[table] ?? [], error: errors[table] ?? null }).then(resolve, reject) } }
    for (const method of ['select', 'eq', 'in', 'or', 'order', 'limit']) query[method] = (...args) => { calls.push([table, method, ...args]); return query }
    return query
  } }
  const exports = {}
  new Function('exports', 'require', compiled)(exports, name => {
    if (name === '@/lib/supabase/server') return { createClient: async () => db }
    if (name === '@/lib/feed') return { loadPosts: async (client, filter) => {
      assert.equal(client, db)
      calls.push(['posts', filter])
      if (postError) throw new Error('private database details')
      return posts
    } }
    if (name === 'next/link') return { default: props => createElement('a', props) }
    if (name === 'next/image') return { default: props => { const imageProps = { ...props }; delete imageProps.unoptimized; return createElement('img', imageProps) } }
    return require(name)
  })
  const html = renderToStaticMarkup(await exports.default({ organizationId: 'org-a', slug: 'team-a', timezone: 'America/Los_Angeles' }))
  return { html, calls }
}

test('Gathering Place highlights scope every query and link real activity', async () => {
  const { html, calls } = await render({ rows: {
    spaces: [{ id: 'room-a' }], organization_members: [{ user_id: 'leader-a' }],
    events: [{ id: 'event-a', title: 'Team rehearsal', status: 'upcoming', scheduled_at: '2026-10-04T19:00:00Z' }],
  }, posts: [{ id: 'post-a', body: '<script>hello</script>', created_at: '2026-09-24T12:00:00Z', author: { id: 'leader-a', first_name: 'Alex', last_name: 'Lee' }, space: { name: 'Production' }, image_paths: ['leader-a/photo.jpg'] }] })
  for (const table of ['spaces', 'organization_members', 'events']) assert.ok(calls.some(call => call[0] === table && call[1] === 'eq' && call[2] === 'organization_id' && call[3] === 'org-a'))
  assert.deepEqual(calls.find(call => call[0] === 'posts')[1], { spaceIds: ['room-a'] })
  assert.ok(calls.some(call => call[0] === 'events' && call[1] === 'or' && /status.eq.live,and\(status.eq.upcoming,scheduled_at.gte./.test(call[2])))
  assert.match(html, /href="\/posts\/post-a"/)
  assert.match(html, /href="\/events\/event-a"/)
  assert.match(html, /12:00 PM PDT/)
  assert.match(html, /src="\/api\/post-images\/leader-a\/photo.jpg"/)
  assert.match(html, /&lt;script&gt;hello/)
  assert.ok(!html.includes('<script>'))
})

test('empty Gathering Places show honest prompts and no social connect action', async () => {
  const { html, calls } = await render()
  assert.deepEqual(calls.find(call => call[0] === 'posts')[1], { spaceIds: [] })
  assert.match(html, /No upcoming events yet/)
  assert.match(html, /No recent leader updates/)
  assert.match(html, /Social account connections aren’t available yet/)
  assert.ok(!html.includes('<button'))
})

test('activity failures stay distinct from empty states without leaking database errors', async () => {
  const { html, calls } = await render({ errors: { spaces: {}, events: {}, organization_members: {} } })
  assert.ok(!calls.some(call => call[0] === 'posts'))
  assert.match(html, /Events couldn’t load/)
  assert.match(html, /Updates couldn’t load/)
  assert.ok(!html.includes('No upcoming events yet'))
  const failedPosts = await render({ postError: true })
  assert.match(failedPosts.html, /Updates couldn’t load/)
  assert.ok(!failedPosts.html.includes('private database details'))
})
