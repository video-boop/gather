import { isStaffRole, canManage, staffRole } from '../lib/auth/permissions.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import { subscriptionMembership, subscriptionTeamsEntitlement } from '../lib/stripe/membership.ts'
import { isUuid, isRecord, parseEvent } from '../lib/validation.ts'
import { gradeQuiz, parseQuizDefinition, publicQuizQuestions } from '../lib/training.ts'

// Exercise real route handlers with only external services replaced.
function loadRoute(path, dependencies) {
  const source = fs.readFileSync(new URL(path, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const exports = {}
  new Function('require', 'exports', compiled)(name => {
    if (name === 'next/server') return { NextResponse: { json: (body, init) => Response.json(body, init) } }
    if (!(name in dependencies)) throw new Error(`Unexpected import ${name}`)
    return dependencies[name]
  }, exports)
  return exports
}

function webhook({ signatureValid = true, readError = null, writeError = null, price = 'price_training', membershipStatus = 'active' } = {}) {
  const sub = { id: 'sub_test', customer: 'cus_test', status: 'active', cancel_at_period_end: false,
    metadata: { user_id: '12345678-1234-1234-1234-123456789012' },
    items: { data: [{ price: { id: price, recurring: { interval: 'month' } }, current_period_end: 2000000000 }] } }
  let writes = 0
  let entitlementWrite = null
  const service = { from: () => ({
    select: () => ({ eq: () => ({ single: async () => ({ data: { stripe_customer_id: 'cus_test', stripe_subscription_id: 'sub_test', status: membershipStatus }, error: readError }) }) }),
    update: () => { writes++; return { eq: () => ({ error: writeError, neq: async () => ({ error: writeError }) }) } },
    upsert: async value => { writes++; entitlementWrite = value; return { error: writeError } },
  }) }
  const route = loadRoute('../app/api/stripe/webhook/route.ts', {
    '@/lib/stripe/client': { getStripe: () => ({ webhooks: { constructEvent: () => {
      if (!signatureValid) throw new Error('Invalid signature')
      return { id: 'evt_test', type: 'customer.subscription.updated', data: { object: sub } }
    } }, subscriptions: { retrieve: async () => sub } }) },
    '@/lib/supabase/service': { createServiceClient: () => service },
    '@/lib/stripe/prices': { PRICES: { training_monthly: 'price_training' } },
    '@/lib/stripe/membership': { subscriptionMembership, subscriptionTeamsEntitlement }, '@/lib/validation': { isUuid },
  })
  return { route, writes: () => writes, entitlement: () => entitlementWrite }
}

process.env.STRIPE_SECRET_KEY = 'test-only-not-a-real-key'
process.env.STRIPE_WEBHOOK_SECRET = 'test-only-not-a-real-secret'
const request = () => new Request('https://example.com/api/stripe/webhook', { method: 'POST', headers: { 'stripe-signature': 'test' }, body: '{}' })

test('invalid webhook signatures cannot write memberships', async () => {
  const { route, writes } = webhook({ signatureValid: false })
  assert.equal((await route.POST(request())).status, 400)
  assert.equal(writes(), 0)
})
test('failed webhook database reads and writes return retryable failures', async () => {
  for (const options of [{ readError: { message: 'unavailable' } }, { writeError: { message: 'unavailable' } }]) {
    assert.equal((await webhook(options).route.POST(request())).status, 500)
  }
})
test('unknown active Stripe prices fail closed', async () => {
  const { route, writes } = webhook({ price: 'price_unconfigured' })
  assert.equal((await route.POST(request())).status, 500)
  assert.equal(writes(), 0)
})
test('valid webhook synchronization returns success only after database writes', async () => {
  const { route, writes } = webhook()
  assert.equal((await route.POST(request())).status, 200)
  assert.equal(writes(), 3)
})
test('administrative suspension keeps the Teams entitlement inactive', async () => {
  const { route, entitlement } = webhook({ membershipStatus: 'suspended' })
  assert.equal((await route.POST(request())).status, 200)
  assert.equal(entitlement().status, 'inactive')
})
test('admin event API denies non-admin users without touching the database', async () => {
  const route = loadRoute('../app/api/admin/events/route.ts', {
    '@/lib/auth/admin': { getAdmin: async () => null }, '@/lib/validation': { parseEvent },
  })
  const response = await route.POST(new Request('https://example.com/api/admin/events', { method: 'POST', body: '{}' }))
  assert.equal(response.status, 403)
})
test('Gathering Place plan changes require full administrator access before reading input', async () => {
  const route = loadRoute('../app/api/admin/organization-entitlements/[id]/route.ts', {
    '@/lib/auth/admin': { getAdmin: async () => null },
    '@/lib/organizations': { isGatheringPlacePlanKey: () => assert.fail('Must not parse unauthorized data'), isGatheringPlaceStatus: () => assert.fail('Must not parse unauthorized data') },
    '@/lib/validation': { isRecord, isUuid },
    'next/cache': { revalidatePath: () => assert.fail('Must not revalidate unauthorized data') },
  })
  const response = await route.PATCH(new Request('https://example.com/api/admin/organization-entitlements/12345678-1234-1234-1234-123456789012', { method: 'PATCH', body: '{invalid' }), { params: Promise.resolve({ id: '12345678-1234-1234-1234-123456789012' }) })
  assert.equal(response.status, 403)
})
test('event submissions require authentication before parsing or service access', async () => {
  const route = loadRoute('../app/api/events/submissions/route.ts', {
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) },
    '@/lib/supabase/service': { createServiceClient: () => assert.fail('Must not create a service client') },
    '@/lib/validation': { parseEventSubmission: () => assert.fail('Must not parse unauthorized data') },
  })
  const response = await route.POST(new Request('https://example.com/api/events/submissions', { method: 'POST', body: '{invalid' }))
  assert.equal(response.status, 401)
})
test('event submission moderation requires full administrator access before reading input', async () => {
  const route = loadRoute('../app/api/admin/event-submissions/[id]/route.ts', {
    '@/lib/auth/admin': { getAdmin: async () => null },
    '@/lib/validation': { isRecord, isUuid },
  })
  const response = await route.PATCH(new Request('https://example.com/api/admin/event-submissions/12345678-1234-1234-1234-123456789012', { method: 'PATCH', body: '{invalid' }), { params: Promise.resolve({ id: '12345678-1234-1234-1234-123456789012' }) })
  assert.equal(response.status, 403)
})
test('church event API checks workspace management access before reading the request', async () => {
  const route = loadRoute('../app/api/organizations/[slug]/events/route.ts', {
    '@/lib/auth/organizations': { getOrganizationAccess: async () => null },
    '@/lib/validation': { parseEvent: () => assert.fail('Must not parse unauthorized data') },
  })
  const response = await route.POST(
    new Request('https://example.com/api/organizations/team/events', { method: 'POST', body: '{invalid' }),
    { params: Promise.resolve({ slug: 'team' }) },
  )
  assert.equal(response.status, 403)
})
test('Gathering Place Operations mutations enforce the paid feature before parsing input', async () => {
  const actions = loadRoute('../app/(app)/churches/[slug]/operations/actions.ts', {
    'node:crypto': { randomUUID: () => assert.fail('Must not create file path before authorization') },
    '@/lib/auth/organizations': { requireOrganizationFeatureAccess: async (_slug, feature) => { assert.equal(feature, 'operations'); throw new Error('Forbidden') } },
    '@/lib/organizations': { canManageOrganization: () => assert.fail('Must not check role before authorization') },
    '@/lib/operations': { checklistItems: () => assert.fail('Must not parse unauthorized data'), isServicePlanStatus: () => assert.fail('Must not parse unauthorized data'), operationDate: () => assert.fail('Must not parse unauthorized data'), operationText: () => assert.fail('Must not parse unauthorized data'), validateOperationsFile: () => assert.fail('Must not parse unauthorized data') },
    '@/lib/validation': { isUuid: () => assert.fail('Must not parse unauthorized data') },
    'next/cache': { revalidatePath: () => assert.fail('Must not revalidate unauthorized data') },
    'next/navigation': { redirect: () => assert.fail('Must not reach redirect flow') },
  })
  for (const name of ['createServicePlan', 'createChecklistTemplate', 'applyChecklistTemplate', 'addServiceTask', 'updateServiceTask', 'copyServicePlan', 'createWeeklyServiceRecurrence', 'manageWeeklyServiceRecurrence', 'toggleServiceTask', 'updateServicePlanStatus', 'uploadOperationsFile', 'deleteOperationsFile']) {
    const form = new FormData()
    form.set('slug', 'bethel-production')
    await assert.rejects(actions[name](form), /Forbidden/)
  }
})
test('private Operations download checks membership before looking up files', async () => {
  const route = loadRoute('../app/api/organizations/[slug]/operations/files/[id]/route.ts', {
    '@/lib/auth/organizations': { getOrganizationAccess: async () => null },
    '@/lib/validation': { isUuid: () => assert.fail('Must not inspect a file before access check') },
  })
  const response = await route.GET(new Request('https://example.com/api/organizations/test/operations/files/abc'), { params: Promise.resolve({ slug: 'test', id: 'abc' }) })
  assert.equal(response.status, 403)
})
test('quiz attempts require authentication before loading answer keys', async () => {
  const route = loadRoute('../app/api/courses/quizzes/[id]/attempt/route.ts', {
    '@/lib/auth/organizations': { getOrganizationAccess: () => assert.fail('Must not check an organization') },
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) },
    '@/lib/supabase/service': { createServiceClient: () => assert.fail('Must not create a service client') },
    '@/lib/training': { gradeQuiz }, '@/lib/validation': { isUuid },
  })
  const response = await route.POST(new Request('https://example.com/api/courses/quizzes/12345678-1234-1234-1234-123456789012/attempt', { method: 'POST', body: '{}' }), { params: Promise.resolve({ id: '12345678-1234-1234-1234-123456789012' }) })
  assert.equal(response.status, 401)
})
test('checkout rejects malformed plans before calling Stripe', async () => {
  const route = loadRoute('../app/api/stripe/create-checkout/route.ts', {
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'member' } } }) } }) },
    '@/lib/supabase/service': { createServiceClient: () => { throw new Error('Must not reach database') } },
    '@/lib/stripe/client': { getStripe: () => { throw new Error('Must not reach Stripe') } },
    '@/lib/stripe/prices': { getPriceId: () => 'price_valid' }, '@/lib/validation': { isRecord },
  })
  for (const payload of [{ tier: 'admin', billing_cycle: 'monthly' }, { tier: 'mentorship', billing_cycle: 'annual' }, null]) {
    const response = await route.POST(new Request('https://example.com/api/stripe/create-checkout', { method: 'POST', body: JSON.stringify(payload) }))
    assert.equal(response.status, 400)
  }
})

test('billing portal refuses a customer record owned by another member', async () => {
  const route = loadRoute('../app/api/stripe/portal/route.ts', {
    '@/lib/supabase/server': { createClient: async () => ({
      auth: { getUser: async () => ({ data: { user: { id: 'member' } } }) },
      from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { stripe_customer_id: 'cus_wrong' } }) }) }) }),
    }) },
    '@/lib/stripe/client': { getStripe: () => ({
      customers: { retrieve: async () => ({ id: 'cus_wrong', metadata: { supabase_user_id: 'another-member' } }) },
      billingPortal: { sessions: { create: () => { throw new Error('Must not create a portal session') } } },
    }) },
  })
  assert.equal((await route.POST()).status, 403)
})

test('every course management action requires administrator authorization', async () => {
  const actions = loadRoute('../app/(admin)/admin/courses/actions.ts', {
    '@/lib/auth/admin': { requireAdmin: async () => { throw new Error('Unauthorized') } },
    '@/lib/validation': {}, '@/lib/courses': {}, '@/lib/rich-text': {},
    'next/cache': { revalidatePath: () => assert.fail('Must not revalidate') },
    'next/navigation': { redirect: () => assert.fail('Must not reach mutation flow') },
  })
  for (const name of ['saveCourse', 'saveLesson', 'deleteContent', 'renameModule']) {
    await assert.rejects(actions[name](new FormData()), /Unauthorized/)
  }
})

test('user administration denies non-admins and self-demotion before writes', async () => {
  const id = '12345678-1234-1234-1234-123456789012'
  for (const admin of [null, { user: { id }, service: { from: () => assert.fail('No database access expected') } }]) {
    const route = loadRoute('../app/api/admin/users/[id]/route.ts', {
      '@/lib/auth/admin': { getAdmin: async () => admin },
      '@/lib/auth/permissions': { isStaffRole },
      '@/lib/validation': { isUuid, isRecord, isTier: () => false },
    })
    const response = await route.PATCH(new Request('https://example.com/api/admin/users/' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_admin: false }) }), { params: Promise.resolve({ id }) })
    assert.equal(response.status, admin ? 400 : 403)
  }
})

test('invitation endpoint denies non-admins without sending email', async () => {
  const route = loadRoute('../app/api/admin/invitations/route.ts', { '@/lib/auth/admin': { getAdmin: async () => null }, '@/lib/invitations': {} })
  const response = await route.POST(new Request('https://example.com/api/admin/invitations', { method: 'POST', body: JSON.stringify({ email: 'person@example.com' }) }))
  assert.equal(response.status, 403)
})


test('staff permission matrix isolates moderation, courses, and full administration', () => {
  const expected = {
    member: [], moderator: ['staff', 'moderation'], course_manager: ['staff', 'courses'], admin: ['staff', 'moderation', 'courses', 'admin'],
  }
  for (const [role, allowed] of Object.entries(expected)) {
    for (const capability of ['staff', 'moderation', 'courses', 'admin']) assert.equal(canManage(role, capability), allowed.includes(capability))
  }
  assert.equal(staffRole({ is_admin: true, staff_role: 'member' }), 'admin')
  assert.equal(staffRole({ is_admin: false, staff_role: 'admin' }), 'member')
  assert.equal(staffRole({ staff_role: 'unknown' }), 'member')
})

test('server staff guard rejects cross-role access and all suspended staff', async () => {
  for (const role of ['member', 'moderator', 'course_manager', 'admin']) {
    for (const status of ['active', 'suspended']) {
      const service = { from: table => ({ select: () => ({ eq: () => ({ single: async () => ({ data: table === 'profiles' ? { is_admin: role === 'admin', staff_role: role === 'admin' ? 'member' : role } : { status } }) }) }) }) }
      const guard = loadRoute('../lib/auth/admin.ts', {
        'server-only': {}, './permissions': { canManage, staffRole },
        'next/navigation': { redirect: () => { throw new Error('redirect') } },
        '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'actor' } } }) } }) },
        '@/lib/supabase/service': { createServiceClient: () => service },
      })
      for (const capability of ['admin', 'moderation', 'courses', 'staff']) {
        assert.equal(Boolean(await guard.getAdmin(capability)), status !== 'suspended' && canManage(role, capability))
      }
    }
  }
})

test('group creation checks moderator permission before any writes', async () => {
  const route = loadRoute('../app/api/admin/spaces/route.ts', {
    '@/lib/auth/admin': { getAdmin: async capability => { assert.equal(capability, 'moderation'); return null } },
    '@/lib/spaces': { parseSpace: () => assert.fail('Must not parse unauthorized data') },
  })
  assert.equal((await route.POST(new Request('https://example.com/api/admin/spaces', { method: 'POST', body: '{}' }))).status, 403)
})

test('report moderation checks staff permission before reading the request', async () => {
  const route = loadRoute('../app/api/admin/reports/[id]/route.ts', {
    '@/lib/auth/admin': { getAdmin: async capability => { assert.equal(capability, 'moderation'); return null } },
    '@/lib/validation': { isRecord, isUuid },
  })
  const request = new Request('https://example.com/api/admin/reports/12345678-1234-1234-1234-123456789012', { method: 'PATCH', body: '{invalid' })
  assert.equal((await route.PATCH(request, { params: Promise.resolve({ id: '12345678-1234-1234-1234-123456789012' }) })).status, 403)
})

test('group validation requires explicit access and preserves URLs', async () => {
  const { isTier, isHttpUrl } = await import('../lib/validation.ts')
  const { parseSpace } = loadRoute('../lib/spaces.ts', { './validation': { isRecord, isTier, isHttpUrl } })
  const group = { name: 'Audio team', slug: 'audio-team', category: 'Production', description: '', min_tier: 'free', sort_order: 4, is_active: false }
  assert.equal(parseSpace(group, true).is_active, false)
  assert.equal(parseSpace({ category: '  Sound  ' }).category, 'Sound')
  for (const invalid of [{ ...group, slug: '../admin' }, { ...group, min_tier: 'admin' }, { ...group, category: '' }, { ...group, sort_order: -1 }, { ...group, is_active: 'true' }]) assert.throws(() => parseSpace(invalid, true))
  assert.throws(() => parseSpace({ slug: 'renamed' }))
})

test('quiz definitions validate answer keys, grade attempts, and hide correct answers', () => {
  const quiz = parseQuizDefinition({ title: 'Signal flow', passingScore: 80, published: true, questions: [
    { prompt: 'What comes first?', options: ['Source', 'Speaker'], correctIndex: 0 },
    { prompt: 'What carries digital audio?', options: ['Dante', 'Paint'], correctIndex: 0 },
  ] })
  assert.equal(gradeQuiz(quiz.questions, [0, 1]), 50)
  assert.equal(gradeQuiz(quiz.questions, [0, 0]), 100)
  assert.deepEqual(publicQuizQuestions(quiz.questions), [
    { prompt: 'What comes first?', options: ['Source', 'Speaker'] },
    { prompt: 'What carries digital audio?', options: ['Dante', 'Paint'] },
  ])
  assert.throws(() => parseQuizDefinition({ ...quiz, questions: [{ prompt: 'Bad', options: ['Same', 'same'], correctIndex: 0 }] }))
  assert.throws(() => gradeQuiz(quiz.questions, [0]))
})

test('settings writes require full administrator authorization', async () => {
 const route = loadRoute('../app/api/admin/settings/route.ts', {
  '@/lib/auth/admin': { getAdmin: async () => null },
  '@/lib/community-settings': { parseSettings: () => assert.fail('Unauthorized body must not be processed') },
  'next/cache': { revalidatePath: () => assert.fail('Unauthorized changes must not invalidate pages') },
 })
 assert.equal((await route.PATCH(new Request('https://example.com/api/admin/settings',{method:'PATCH',body:'{}'}))).status,403)
})

test('team guard blocks suspended, missing, and unreadable memberships before private queries', async () => {
  for (const result of [
    { data: { status: 'suspended' }, error: null },
    { data: null, error: null },
    { data: { status: 'active' }, error: { message: 'unavailable' } },
  ]) {
    const guard = loadRoute('../lib/auth/organizations.ts', {
      'server-only': {}, 'next/navigation': { redirect() {} },
      '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'actor' } } }) } }) },
      '@/lib/supabase/service': { createServiceClient: () => ({ from(table) {
        assert.equal(table, 'memberships', 'Do not access private workspace data');
        return { select: () => ({ eq: () => ({ maybeSingle: async () => result }) }) };
      } }) },
      '@/lib/teams-entitlement': { loadGatheringPlaceAccess: () => assert.fail('Do not grant entitlement access') },
    });
    assert.equal(await guard.getOrganizationAccess('private-team'), null);
  }
});

test('active free members can use their sponsored team with the assigned role', async () => {
  const guard = loadRoute('../lib/auth/organizations.ts', {
    'server-only': {}, 'next/navigation': { redirect() {} },
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'actor' } } }) } }) },
    '@/lib/supabase/service': { createServiceClient: () => ({ from(table) {
      const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: {
        memberships: { status: 'active' }, organizations: { id: 'org', billing_owner_id: 'owner' }, organization_members: { role: 'member' },
      }[table] }) }; return query;
    } }) },
    '@/lib/teams-entitlement': { loadGatheringPlaceAccess: async () => ({ enabled: true, features: { training: true } }) },
  });
  assert.equal((await guard.getOrganizationAccess('team')).role, 'member');
  assert.equal(await guard.getOrganizationAccess('team', ['owner', 'admin']), null);
});

test('suspended accounts cannot accept a private team invitation', async () => {
  const actions = loadRoute('../app/church-invite/[token]/actions.ts', {
    'node:crypto': { createHash: () => ({ update: () => ({ digest: () => 'hash' }) }) },
    'next/navigation': { redirect: url => { throw new Error(url) } },
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'actor' } } }) } }) },
    '@/lib/supabase/service': { createServiceClient: () => ({ from(table) {
      assert.equal(table, 'memberships');
      return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { status: 'suspended' } }) }) }) };
    } }) },
    '@/lib/teams-entitlement': { loadGatheringPlaceAccess: () => assert.fail('Do not read private invitations') },
  });
  const form = new FormData(); form.set('token', 'a'.repeat(43));
  await assert.rejects(actions.acceptOrganizationInvitation(form), /^Error: \/suspended$/);
});

function postDeletion({ user = { id: 'owner' }, post = { author_id: 'owner' }, readError = null, writeError = null, removed = { id: 'post' } } = {}) {
  let writes = 0
  const filters = []
  let patch
  const read = { select() { return this }, eq() { return this }, is() { return this }, maybeSingle: async () => ({ data: post, error: readError }) }
  const write = { update(value) { writes++; patch = value; return this }, eq(key, value) { filters.push([key, value]); return this }, is(key, value) { filters.push([key, value]); return this }, select() { return this }, maybeSingle: async () => ({ data: removed, error: writeError }) }
  const route = loadRoute('../app/api/posts/[id]/route.ts', {
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user }, error: null }) }, from: () => read }) },
    '@/lib/supabase/service': { createServiceClient: () => ({ from: () => write }) },
  })
  return { route, writes: () => writes, filters, patch: () => patch }
}
const deletionId = '12345678-1234-1234-1234-123456789012'
const deletionRequest = (origin = 'https://example.com') => new Request(`https://example.com/api/posts/${deletionId}`, { method: 'DELETE', headers: { origin } })
const deletionParams = { params: Promise.resolve({ id: deletionId }) }

test('post deletion rejects unsigned, non-owner and inaccessible posts without writing', async () => {
  for (const [options, status] of [[{ user: null }, 401], [{ post: { author_id: 'someone-else' } }, 404], [{ post: null }, 404], [{ readError: {} }, 503]]) {
    const db = postDeletion(options)
    assert.equal((await db.route.DELETE(deletionRequest(), deletionParams)).status, status)
    assert.equal(db.writes(), 0)
  }
})
test('post deletion rejects foreign origins and malformed identifiers', async () => {
  const db = postDeletion()
  assert.equal((await db.route.DELETE(deletionRequest('https://other.example'), deletionParams)).status, 403)
  assert.equal((await db.route.DELETE(deletionRequest(), { params: Promise.resolve({ id: 'bad' }) })).status, 400)
  assert.equal(db.writes(), 0)
})
test('post deletion soft-deletes only the authenticated owners active post', async () => {
  const db = postDeletion()
  assert.equal((await db.route.DELETE(deletionRequest(), deletionParams)).status, 200)
  assert.deepEqual(db.filters, [['id', deletionId], ['author_id', 'owner'], ['deleted_at', null]])
  assert.deepEqual(Object.keys(db.patch()), ['deleted_at'])
  assert.ok(Number.isFinite(Date.parse(db.patch().deleted_at)))
})
test('post deletion reports write failures and missing rows instead of false success', async () => {
  for (const [options, status] of [[{ writeError: {} }, 503], [{ removed: null }, 404]]) {
    const db = postDeletion(options)
    assert.equal((await db.route.DELETE(deletionRequest(), deletionParams)).status, status)
  }
})

const senderId = '12345678-1234-1234-1234-123456789012'
const receiverId = '87654321-4321-4321-4321-210987654321'
function messageRoute({ user = { id: senderId }, members = [{ user_id: senderId, status: 'active' }, { user_id: receiverId, status: 'active' }], dayCount = 0, minuteCount = 0 } = {}) {
  let writes = 0; let sent
  const service = { from(table) {
    if (table === 'memberships') return { select() { return this }, in: async () => ({ data: members, error: null }) }
    if (table === 'direct_messages') return {
      select() { return this }, eq() { return this }, gte(value) { return Promise.resolve({ count: value === undefined ? null : this.calls++ === 0 ? dayCount : minuteCount, error: null }) }, calls: 0,
      insert(value) { writes++; sent = value; return { select() { return { single: async () => ({ data: { id: 'new-message' }, error: null }) } } } },
    }
    if (table === 'notifications') return { insert: async () => ({ error: null }) }
    throw new Error('Unexpected table')
  } }
  // Share the count cursor across the two direct_messages reads.
  let reads = 0
  const originalFrom = service.from.bind(service)
  service.from = table => {
    const result = originalFrom(table)
    if (table === 'direct_messages') result.gte = async () => ({ count: reads++ === 0 ? dayCount : minuteCount, error: null })
    return result
  }
  const route = loadRoute('../app/api/messages/route.ts', {
    '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user }, error: null }) } }) },
    '@/lib/supabase/service': { createServiceClient: () => service },
  })
  const request = body => new Request('https://example.com/api/messages', { method: 'POST', headers: { origin: 'https://example.com' }, body: JSON.stringify(body) })
  return { route, request, writes: () => writes, sent: () => sent }
}
test('private messages reject unauthenticated, invalid, suspended and rate-limited sends', async () => {
  const cases = [
    [{ user: null }, { recipientId: receiverId, body: 'Hello' }, 401],
    [{}, { recipientId: senderId, body: 'Hello' }, 400],
    [{}, { recipientId: receiverId, body: '   ' }, 400],
    [{ members: [{ user_id: senderId, status: 'active' }, { user_id: receiverId, status: 'suspended' }] }, { recipientId: receiverId, body: 'Hello' }, 404],
    [{ dayCount: 40 }, { recipientId: receiverId, body: 'Hello' }, 429],
    [{ minuteCount: 5 }, { recipientId: receiverId, body: 'Hello' }, 429],
  ]
  for (const [options, input, status] of cases) {
    const fixture = messageRoute(options)
    assert.equal((await fixture.route.POST(fixture.request(input))).status, status)
    assert.equal(fixture.writes(), 0)
  }
})
test('private message sender comes from verified session, not browser input', async () => {
  const fixture = messageRoute()
  assert.equal((await fixture.route.POST(fixture.request({ recipientId: receiverId, body: ' Hello ', sender_id: receiverId }))).status, 201)
  assert.deepEqual(fixture.sent(), { sender_id: senderId, recipient_id: receiverId, body: 'Hello' })
})
