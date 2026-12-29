import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import { scheduleInstant } from '../lib/scheduling.ts'

const source = fs.readFileSync(new URL('../lib/operations.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
const operations = {}
new Function('require', 'exports', compiled)(name => {
  if (name === '@/lib/scheduling') return { scheduleInstant }
  throw new Error(`Unexpected import ${name}`)
}, operations)

test('Operations validates plans and reusable checklist items', () => {
  assert.equal(operations.operationText(' Sunday Service ', 160), 'Sunday Service')
  assert.equal(operations.operationDate('2026-10-01T09:00', 'America/Los_Angeles'), '2026-10-01T16:00:00.000Z')
  assert.deepEqual(operations.checklistItems('Line check\n Verify stream \nLine check'), ['Line check', 'Verify stream'])
  assert.equal(operations.isServicePlanStatus('complete'), true)
  assert.equal(operations.isServicePlanStatus('deleted'), false)
  for (const value of ['', 'x'.repeat(201)]) assert.throws(() => operations.operationText(value, 200))
  for (const value of ['', Array.from({ length: 51 }, (_, index) => `Task ${index}`).join('\n'), 'x'.repeat(201)]) assert.throws(() => operations.checklistItems(value))
})

test('Operations files reject disguised images, invalid PDFs, and oversized uploads', () => {
  const pdf = new TextEncoder().encode('%PDF-1.7\nexample')
  assert.deepEqual(operations.validateOperationsFile('team/notes.pdf', pdf), { filename: 'notes.pdf', contentType: 'application/pdf' })
  assert.throws(() => operations.validateOperationsFile('notes.pdf', new TextEncoder().encode('not a PDF')))
  assert.throws(() => operations.validateOperationsFile('image.png', new Uint8Array([1, 2, 3])))
  assert.throws(() => operations.validateOperationsFile('script.svg', new Uint8Array([1])))
  assert.throws(() => operations.validateOperationsFile('huge.pdf', new Uint8Array(5 * 1024 * 1024 + 1)))
})
