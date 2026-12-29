import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import { createRequire } from 'node:module'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
const require = createRequire(import.meta.url)
const source = fs.readFileSync(new URL('../components/editor/RichContent.tsx', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText
const exports = {}
new Function('exports', 'require', compiled)(exports, require)
const render = content => renderToStaticMarkup(createElement(exports.default, { content, fallback: '<script>legacy</script>' }))
test('rich posts render allowed formatting and escape member text', () => {
  const html = render({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '<script>alert(1)</script>', marks: [{ type: 'bold' }] }] }] })
  assert.match(html, /<strong>&lt;script&gt;/)
  assert.ok(!html.includes('<script>'))
})
test('rich posts reject executable links and arbitrary HTML nodes', () => {
  const html = render({ type: 'doc', content: [{ type: 'script', content: [{ type: 'text', text: 'evil' }] }, { type: 'text', text: 'click', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }] })
  assert.ok(!html.includes('href=')); assert.ok(!html.includes('evil'))
})
test('legacy posts remain escaped plain text', () => { assert.match(render(null), /&lt;script&gt;legacy/) })
test('mentions link only to local member profiles and escape their labels', () => {
 const html = render({ type: 'doc', content: [{ type: 'mention', attrs: { id: '11111111-1111-4111-8111-111111111111', label: '<img onerror=alert(1)>' } }] })
 assert.match(html, /href="\/profile\/11111111/)
 assert.ok(!html.includes('<img'))
 assert.ok(!render({ type: 'doc', content: [{ type: 'mention', attrs: { id: 'https://evil.example', label: 'bad' } }] }).includes('href='))
})
test('malformed marks are ignored without crashing a feed', () => {
 assert.match(render({ type: 'doc', content: [{ type: 'text', text: 'Safe', marks: [null, false, { type: 'bold' }] }] }), /<strong>Safe<\/strong>/)
})
