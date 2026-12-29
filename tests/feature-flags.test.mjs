import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultFeatureFlags, parseFeatureFlags } from '../lib/feature-flags.ts'
import { defaultSettings, parseSettings } from '../lib/community-settings.ts'

test('feature release controls validate overrides and default newly introduced modules', () => {
  assert.deepEqual(parseFeatureFlags(defaultFeatureFlags), defaultFeatureFlags)
  assert.equal(parseFeatureFlags({ ...defaultFeatureFlags, events: false }).events, false)
  assert.throws(() => parseFeatureFlags({ ...defaultFeatureFlags, teams: 'yes' }), /Choose whether teams is enabled/)
  assert.equal(parseFeatureFlags({ groups: false }).events, true)
  assert.equal(parseFeatureFlags({ groups: false }).groups, false)
})

test('community settings parse feature release controls with the rest of the admin form', () => {
  const parsed = parseSettings({ ...defaultSettings, feature_flags: { ...defaultFeatureFlags, courses: false } })
  assert.equal(parsed.feature_flags.courses, false)
  assert.equal(parsed.feature_flags.events, true)
})
