import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const source = fs.readFileSync(new URL('../lib/feed.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
const exports = {}
new Function('exports', compiled)(exports)

function client(reactionError = null, inspectPosts = () => {}) {
  const rows = {
    posts: [{ id: 'p1', author_id: 'u1', space_id: 's1' }, { id: 'p2', author_id: 'u1', space_id: 's1' }],
    profiles: [{ id: 'u1', first_name: 'Member' }], spaces: [{ id: 's1', name: 'Group' }], reactions: [{ post_id: 'p1' }],
  }
  return {
    auth: { getUser: async () => ({ data: { user: { id: 'viewer' } } }) },
    from(table) {
      const query = { select: () => query, is: (column, value) => { if (table === 'posts') inspectPosts({ column, value }); return query }, order: () => query, limit: () => query,
        in: (column, value) => { if (table === 'posts') inspectPosts({ column, value }); return query },
        or: (value) => { if (table === 'posts') inspectPosts({ cursor: value }); return query },
        eq: (column, value) => { if (table === 'reactions') { assert.equal(column, 'user_id'); assert.equal(value, 'viewer') } return query },
        then(resolve, reject) { return Promise.resolve({ data: rows[table], error: table === 'reactions' ? reactionError : null }).then(resolve, reject) },
      }
      return query
    },
  }
}

test('feed restores only the current member’s saved likes', async () => {
  const posts = await exports.loadPosts(client())
  assert.equal(posts[0].liked, true)
  assert.equal(posts[1].liked, false)
})
test('reaction read failure is surfaced instead of showing false unliked state', async () => {
  await assert.rejects(exports.loadPosts(client({ message: 'unavailable' })), /Unable to load reactions/)
})
test('feed pagination validates and applies a stable cursor', async () => {
  let clause = ''
  await exports.loadPosts(client(null, value => { clause = value.cursor ?? clause }), {
    before: { created_at: '2026-09-20T12:00:00.000Z', id: '11111111-1111-4111-8111-111111111111' },
  })
  assert.match(clause, /created_at\.lt\.2026-09-20T12:00:00\.000Z/)
  assert.match(clause, /id\.lt\.11111111-1111-4111-8111-111111111111/)
  await assert.rejects(exports.loadPosts(client(), { before: { created_at: 'bad', id: 'also-bad' } }), /Invalid feed cursor/)
})
test('feed can be limited to followed groups', async () => {
  let filter
  await exports.loadPosts(client(null, value => { if (value.column === 'space_id') filter = value }), { spaceIds: ['s1', 's2'] })
  assert.deepEqual(filter, { column: 'space_id', value: ['s1', 's2'] })
  assert.deepEqual(await exports.loadPosts(client(), { spaceIds: [] }), [])
})

test('profile timeline is explicitly limited to personal posts', async () => {
 const filters=[]
 await exports.loadPosts(client(null, value=>filters.push(value)), {authorId:'u1',profileOnly:true})
 assert.ok(filters.some(f=>f.column==='space_id' && f.value===null))
})
