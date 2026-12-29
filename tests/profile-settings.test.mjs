import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeProfileLink, readCustomLinks, saveProfileSection } from '../lib/profile-settings.ts'

const form = {
  firstName: 'Example', lastName: 'Member', username: 'example', bio: 'Original bio', role: 'other',
  churchName: 'Example church', location: 'Example city', twitterUrl: '', instagramUrl: '',
  youtubeUrl: '', linkedinUrl: '', websiteUrl: '', churchWebsiteUrl: '',
}
function database(initial, resultError = null, missing = false) {
  const row = { ...initial }; let writes = 0
  return { row, writes: () => writes, client: { from(table) {
    assert.equal(table, 'profiles')
    return { update(patch) {
      writes++
      return { eq(column, id) {
        assert.equal(column, 'id'); assert.equal(id, 'current-user')
        return { select() { return { single: async () => {
          if (resultError || missing) return { data: null, error: resultError }
          Object.assign(row, patch); return { data: { id }, error: null }
        } } } }
      } }
    } }
  } } }
}

test('saving links then a stale profile form preserves every saved link and staff/photo fields', async () => {
  const db = database({ id: 'current-user', bio: 'Original bio', is_admin: true, avatar_url: 'photo.jpg' })
  const links = { ...form, twitterUrl: ' x.com/example ', instagramUrl: 'instagram.com/example', youtubeUrl: 'youtube.com/@example', linkedinUrl: 'linkedin.com/in/example', websiteUrl: 'example.com', churchWebsiteUrl: 'https://church.example/about' }
  await saveProfileSection(db.client, 'current-user', links, 'links')
  await saveProfileSection(db.client, 'current-user', { ...form, bio: 'Updated bio' }, 'profile')
  assert.equal(db.row.bio, 'Updated bio')
  assert.equal(db.row.twitter_url, 'https://x.com/example')
  assert.equal(db.row.instagram_url, 'https://instagram.com/example')
  assert.equal(db.row.youtube_url, 'https://youtube.com/@example')
  assert.equal(db.row.linkedin_url, 'https://linkedin.com/in/example')
  assert.equal(db.row.website_url, 'https://example.com/')
  assert.equal(db.row.church_website_url, 'https://church.example/about')
  assert.equal(db.row.is_admin, true)
  assert.equal(db.row.avatar_url, 'photo.jpg')
})

test('members can save and reorder many custom links without losing them on profile edits', async () => {
  const db = database({ id: 'current-user', custom_links: [] })
  const customLinks = Array.from({ length: 12 }, (_, index) => ({ label: `Project ${index + 1}`, url: `project${index + 1}.example.com` })).reverse()
  await saveProfileSection(db.client, 'current-user', { ...form, customLinks }, 'links')
  await saveProfileSection(db.client, 'current-user', { ...form, bio: 'Updated bio' }, 'profile')
  assert.equal(db.row.custom_links.length, 12)
  assert.deepEqual(db.row.custom_links[0], { label: 'Project 12', url: 'https://project12.example.com/' })
  assert.equal(db.row.custom_links[11].label, 'Project 1')
})

test('custom profile links reject unsafe URLs and disregard malformed stored data', async () => {
  const db = database({ id: 'current-user', custom_links: [] })
  await assert.rejects(saveProfileSection(db.client, 'current-user', { ...form, customLinks: [{ label: 'Bad', url: 'javascript:alert(1)' }] }, 'links'), /Custom link 1/)
  assert.deepEqual(readCustomLinks([{ label: 'Good', url: 'https://example.com/' }, { label: 'Bad', url: 'javascript:alert(1)' }]), [{ label: 'Good', url: 'https://example.com/' }])
  assert.equal(db.writes(), 0)
})

test('saving or clearing links does not replace newer biography changes', async () => {
  const db = database({ bio: 'New bio from another tab', website_url: 'https://old.example/' })
  await saveProfileSection(db.client, 'current-user', form, 'links')
  assert.equal(db.row.website_url, null)
  assert.equal(db.row.bio, 'New bio from another tab')
})

test('failed or zero-row updates cannot report a successful save', async () => {
  for (const db of [database({}, { code: '42501' }), database({}, null, true)]) {
    await assert.rejects(saveProfileSection(db.client, 'current-user', form, 'links'), /Could not save your links/)
  }
  await assert.rejects(saveProfileSection(database({}, { code: '23505' }).client, 'current-user', form, 'profile'), /username is already taken/)
})

test('unsafe and incomplete profile links are rejected before a write', async () => {
  for (const websiteUrl of ['javascript:alert(1)', 'data:text/html,test', 'https://user:password@example.com', 'not a website', '@somebody']) {
    const db = database({})
    await assert.rejects(saveProfileSection(db.client, 'current-user', { ...form, websiteUrl }, 'links'), /Personal Website/)
    assert.equal(db.writes(), 0)
  }
  assert.equal(normalizeProfileLink('  '), null)
  assert.equal(normalizeProfileLink('https://example.com/path?ref=community#about'), 'https://example.com/path?ref=community#about')
})
