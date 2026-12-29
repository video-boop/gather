import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import { aiDiagnostic } from '../lib/ai-diagnostics.ts'
import { parseAssistantRequest } from '../lib/community-assistant.ts'
function route(admin, generateText) {
 const compiled = ts.transpileModule(fs.readFileSync(new URL('../app/api/admin/assistant/route.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
 const exports = {}
 const dependencies = {
  '@/lib/auth/admin': { getAdmin: async () => admin },
  '@/lib/community-assistant-server': { assistantActivity: async () => ({ posts: [] }) },
  '@/lib/community-assistant': { parseAssistantRequest, assistantTasks: { summary: 'Summary' }, assistantSystem: 'Review only' },
  '@/lib/ai-diagnostics': { aiDiagnostic },
  ai: { generateText },
 }
 new Function('require', 'exports', compiled)(name => dependencies[name], exports)
 return exports
}
const request = body => new Request('https://example.com/api/admin/assistant', { method: 'POST', body: JSON.stringify(body) })
test('assistant denies non-admins before calling AI', async () => {
 const r = route(null, () => { throw new Error('Must not call AI') })
 assert.equal((await r.POST(request({ task: 'summary', brief: '' }))).status, 403)
})
test('assistant rejects unknown tasks, oversized briefs, and empty course briefs', () => {
 for (const value of [{ task: 'ban', brief: '' }, { task: 'summary', brief: 'x'.repeat(2001) }, { task: 'course', brief: '' }, { task: '__proto__', brief: '' }]) assert.equal(parseAssistantRequest(value), null)
})
test('assistant returns drafts without any mutation capability and bounds generation', async () => {
 const r = route({ user: { id: 'admin' }, service: {} }, async options => {
  assert.equal(options.tools, undefined)
  assert.equal(options.maxRetries, 0)
  assert.equal(options.maxOutputTokens, 1800)
  return { text: 'Draft suggestion' }
 })
 const response = await r.POST(request({ task: 'summary', brief: '' }))
 assert.equal(response.status, 200)
 assert.equal((await response.json()).text, 'Draft suggestion')
})
test('provider errors do not leak provider details', async () => {
 const r = route({ user: { id: 'admin' }, service: {} }, async () => { throw new Error('secret-provider-detail') })
 const response = await r.POST(request({ task: 'summary', brief: '' }))
 assert.equal(response.status, 503)
 assert.equal((await response.text()).includes('secret-provider-detail'), false)
})

test('diagnostics classify provider errors without exposing messages or credentials', () => {
 const d = aiDiagnostic({ name: 'GatewayForbiddenError', statusCode: 403, message: 'Verify your account with a credit card secret-example', requestBody: 'private member content' })
 assert.equal(d.reason, 'account_verification')
 assert.equal(d.status, 403)
 assert.equal(JSON.stringify(d).includes('secret-example'), false)
 assert.equal(JSON.stringify(d).includes('private member content'), false)
})
