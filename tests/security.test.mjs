import test from 'node:test'
import assert from 'node:assert/strict'
import { safeNextPath, parseEvent, parseEventSubmission } from '../lib/validation.ts'
import { distanceMiles, eventLocation } from '../lib/events.ts'
import { canManageOrganization, canManageOrganizationTraining, invitationEmail, organizationBrandColor, organizationImageUrl, organizationName, organizationSlug, organizationTimezone, resolveGatheringPlaceAccess, resolveTeamsAccess } from '../lib/organizations.ts'
import { validateImage } from '../lib/uploads.ts'
import { subscriptionMembership } from '../lib/stripe/membership.ts'

test('auth redirects stay on the application origin', () => {
  for (const input of ['https://attacker.example', '//attacker.example', '/\\attacker.example', '/\n/attacker.example', '', null]) {
    assert.equal(safeNextPath(input), '/dashboard')
  }
  assert.equal(safeNextPath('/reset-password'), '/reset-password')
  assert.equal(safeNextPath('/dashboard?welcome=true'), '/dashboard?welcome=true')
})

test('church workspaces require safe names, slugs, roles, and active paid owners', () => {
  assert.equal(organizationName(' Grace Community '), 'Grace Community')
  assert.equal(organizationName('x'), null)
  assert.equal(organizationSlug(' Grace-Team '), 'grace-team')
  assert.equal(organizationSlug('../other-team'), null)
  assert.equal(canManageOrganization('owner'), true)
  assert.equal(canManageOrganization('trainer'), false)
  assert.equal(canManageOrganizationTraining('trainer'), true)
  assert.equal(organizationBrandColor('#6a45e8'), '#6A45E8')
  assert.equal(organizationBrandColor('purple'), null)
  assert.equal(organizationTimezone('America/Los_Angeles'), 'America/Los_Angeles')
  assert.equal(organizationTimezone('Somewhere/Unsafe'), null)
  assert.equal(organizationImageUrl('https://example.com/logo.png'), 'https://example.com/logo.png')
  assert.equal(organizationImageUrl('javascript:alert(1)'), undefined)
  assert.equal(invitationEmail(' Person@Example.com '), 'person@example.com')
  assert.equal(invitationEmail('not-an-email'), undefined)
})

test('Teams access supports an add-on boundary without breaking early access memberships', () => {
  const membership = { tier: 'community', status: 'active', current_period_end: null }
  assert.deepEqual(resolveTeamsAccess(membership, null), { enabled: true, source: 'included', workspaceLimit: 1, memberLimit: 25 })
  assert.deepEqual(resolveTeamsAccess(membership, null, true), { enabled: false, source: 'none', workspaceLimit: 0, memberLimit: 0 })
  assert.deepEqual(resolveTeamsAccess(null, { feature_key: 'teams', status: 'active', workspace_limit: 3, member_limit: 80 }), { enabled: true, source: 'entitlement', workspaceLimit: 3, memberLimit: 80 })
  assert.equal(resolveTeamsAccess(null, { feature_key: 'teams', status: 'cancelled' }).enabled, false)
  assert.equal(resolveTeamsAccess({ tier: 'training', status: 'suspended' }, { feature_key: 'teams', status: 'active' }).enabled, false)
})

test('Gathering Place plans sponsor free members and unlock organization features', () => {
  const starter = resolveGatheringPlaceAccess({ plan_key: 'starter', status: 'active', source: 'manual', sponsored_member_limit: 10 })
  assert.equal(starter.enabled, true)
  assert.equal(starter.memberLimit, 11)
  assert.equal(starter.sponsoredMemberLimit, 10)
  assert.deepEqual(starter.features, { starter: true, training: false, operations: false })
  assert.equal(starter.monthlyPrice, 19)

  const complete = resolveGatheringPlaceAccess({ plan_key: 'complete', status: 'trialing', source: 'stripe', sponsored_member_limit: 25 })
  assert.deepEqual(complete.features, { starter: true, training: true, operations: true })
  assert.equal(complete.monthlyPrice, 59)
  assert.equal(resolveGatheringPlaceAccess({ plan_key: 'complete', status: 'cancelled' }).enabled, false)
})

const validEvent = {
  title: 'Community workshop', description: 'Learn together', scheduled_at: '2026-10-01T12:00:00Z',
  duration_minutes: 90, min_tier: 'training', status: 'upcoming',
  host_id: '12345678-1234-1234-1234-123456789012', join_url: 'https://meet.google.com/abc-defg-hij', replay_url: 'https://example.com/replay', replay_expires_at: null,
}
test('event input matches the database schema and derives paid status', () => {
  const event = parseEvent(validEvent)
  assert.equal(event.is_free, false)
  assert.equal(event.scheduled_at, '2026-10-01T12:00:00.000Z')
  assert.equal(event.duration_minutes, 90)
  assert.equal(event.join_url, 'https://meet.google.com/abc-defg-hij')
  assert.equal(parseEvent({ ...validEvent, min_tier: 'free' }).is_free, true)
  for (const invalid of [null, {}, { ...validEvent, duration_minutes: -1 },
    { ...validEvent, min_tier: 'admin' }, { ...validEvent, host_id: 'fake' },
    { ...validEvent, scheduled_at: 'invalid' }, { ...validEvent, join_url: 'javascript:alert(1)' }, { ...validEvent, replay_url: 'javascript:alert(1)' }]) {
    assert.throws(() => parseEvent(invalid))
  }
})

test('community event metadata requires safe URLs, valid coordinates, and known categories', () => {
  const proposal = parseEventSubmission({
    title: 'Church media workshop', description: 'Hands-on training', scheduled_at: '2026-11-05T18:00:00Z', duration_minutes: 120,
    category: 'media', event_format: 'hybrid', organizer_name: 'Community Arts Network', venue_name: 'Main Hall', city: 'Redding', region: 'CA', country: 'USA',
    latitude: '40.5865', longitude: '-122.3917', registration_url: 'https://events.example/register', image_url: '',
  })
  assert.equal(proposal.category, 'media')
  assert.equal(proposal.latitude, 40.5865)
  assert.equal(proposal.registration_url, 'https://events.example/register')
  assert.equal(eventLocation(proposal), 'Hybrid · Main Hall, Redding, CA, USA')
  const nearby = distanceMiles({ latitude: 40.5865, longitude: -122.3917 }, proposal)
  assert.ok(nearby !== null && nearby < 0.01)
  for (const invalid of [
    { ...proposal, category: 'casino' },
    { ...proposal, event_format: 'teleport' },
    { ...proposal, latitude: 100 },
    { ...proposal, longitude: null },
    { ...proposal, registration_url: 'http://events.example/register' },
    { ...proposal, image_url: 'javascript:alert(1)' },
  ]) assert.throws(() => parseEventSubmission(invalid))
})

test('uploads reject oversized and non-raster image files', () => {
  assert.equal(validateImage({ type: 'image/png', size: 1024 }), null)
  assert.ok(validateImage({ type: 'image/svg+xml', size: 1024 }))
  assert.ok(validateImage({ type: 'image/jpeg', size: 6 * 1024 * 1024 }))
  assert.ok(validateImage({ type: 'image/png', size: 0 }))
})

function subscription(status) {
  return { id: 'sub_test', customer: 'cus_test', status, cancel_at_period_end: false,
    items: { data: [{ price: { id: 'price_test', recurring: { interval: 'month' } },
      current_period_start: 1770000000, current_period_end: 1772000000 }] } }
}
test('only active and trialing Stripe subscriptions grant paid access', () => {
  for (const status of ['active', 'trialing']) assert.equal(subscriptionMembership(subscription(status), 'training').tier, 'training')
  for (const status of ['past_due', 'unpaid', 'canceled', 'incomplete', 'incomplete_expired', 'paused']) {
    const update = subscriptionMembership(subscription(status), 'training')
    assert.equal(update.tier, 'free')
    assert.equal(update.status, status === 'canceled' ? 'cancelled' : status)
  }
  assert.equal(subscriptionMembership(subscription('canceled'), 'training').stripe_subscription_id, null)
})

test('course embeds allow only known HTTPS video providers and valid IDs', async () => {
  const { videoEmbed } = await import('../lib/courses.ts')
  assert.equal(videoEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
  assert.equal(videoEmbed('https://youtu.be/dQw4w9WgXcQ'), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
  assert.equal(videoEmbed('https://vimeo.com/123456'), 'https://player.vimeo.com/video/123456')
  for (const url of ['javascript:alert(1)', 'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ', 'https://user@youtube.com/watch?v=dQw4w9WgXcQ', 'http://vimeo.com/123', 'https://vimeo.com/123/evil', 'https://youtube.com/watch?v=bad']) assert.equal(videoEmbed(url), null)
})

test('invitation errors distinguish account conflicts from delivery failures', async () => {
 const { invitationError, accountStatus } = await import('../lib/invitations.ts')
 assert.equal(invitationError('email_exists').status,409)
 assert.equal(invitationError('user_already_exists').code,'account_exists')
 assert.equal(invitationError('over_email_send_rate_limit').status,429)
 assert.equal(invitationError('unexpected_failure').code,'delivery_failed')
 assert.equal(accountStatus({ email_confirmed_at:'today', invited_at:'yesterday' }),'Confirmed')
 assert.equal(accountStatus({ invited_at:'today' }),'Invited')
 assert.equal(accountStatus({}),'Unconfirmed')
})
test('community settings validate public content and reject unsafe logos', async () => {
 const { parseSettings, defaultSettings } = await import('../lib/community-settings.ts')
 assert.equal(parseSettings(defaultSettings).community_name,'Gather Community')
 assert.equal(parseSettings(defaultSettings).platform_name,'Gather')
 for (const patch of [{community_name:''},{platform_name:''},{contact_email:'bad'},{logo_url:'javascript:alert(1)'},{logo_url:'https://user:pass@example.com/logo.png'},{platform_url:'http://gather.example'},{show_platform_attribution:'yes'},{guidelines:'a'.repeat(20001)}]) assert.throws(()=>parseSettings({...defaultSettings,...patch}))
})
