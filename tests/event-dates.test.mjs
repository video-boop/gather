import test from 'node:test'
import assert from 'node:assert/strict'
import { eventDateRange, eventIsCurrent } from '../lib/events.ts'

test('conference dates include year without a viewer timezone shift', () => {
  assert.match(eventDateRange('2026-10-14', '2026-10-16'), /Oct.*14.*16.*2026/)
  assert.match(eventDateRange('2026-12-31', '2027-01-02'), /2026.*2027/)
})
test('multi-day conference stays visible until its local final day ends', () => {
  const event = { scheduled_at: '2026-12-02T08:00:00Z', ends_on: '2026-12-08', event_timezone: 'America/Los_Angeles' }
  assert.equal(eventIsCurrent(event, new Date('2026-12-09T07:59:00Z')), true)
  assert.equal(eventIsCurrent(event, new Date('2026-12-09T08:00:00Z')), false)
})
test('timed community events retain existing scheduling behavior', () => {
  const event = { scheduled_at: '2026-10-01T12:00:00Z', ends_on: null, event_timezone: null }
  assert.equal(eventIsCurrent(event, new Date('2026-10-01T11:00:00Z')), true)
  assert.equal(eventIsCurrent(event, new Date('2026-10-01T13:00:00Z')), false)
})
