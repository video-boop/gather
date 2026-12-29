import test from 'node:test'
import assert from 'node:assert/strict'
import { parseRichText } from '../lib/rich-text.ts'
test('lesson documents reject invalid, deeply nested, and oversized payloads', () => {
 assert.equal(parseRichText(''), null)
 assert.equal(parseRichText('{"type":"doc","content":[{"type":"paragraph"}]}').type, 'doc')
 for (const bad of ['{}', '{"type":"doc","content":[{"type":"script"}]}', 'x'.repeat(90001)]) assert.throws(() => parseRichText(bad))
 let node = { type: 'text', text: 'deep' }
 for (let i=0;i<22;i++) node = { type: 'paragraph', content: [node] }
 assert.throws(() => parseRichText(JSON.stringify({ type: 'doc', content: [node] })))
})
