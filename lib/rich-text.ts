import type { JSONContent } from '@tiptap/react'

// Validate before accepting a form payload; rendering still uses an allowlist.
export function parseRichText(value: string): JSONContent | null {
  if (!value) return null
  if (value.length > 90000) throw new Error('Content is too long')
  const doc = JSON.parse(value)
  const types = new Set(['doc','paragraph','text','heading','bulletList','orderedList','listItem','blockquote','codeBlock','hardBreak','horizontalRule','mention'])
  let count = 0
  function check(node: JSONContent, depth: number) {
    if (!node || typeof node !== 'object' || !types.has(node.type ?? '') || depth > 20 || ++count > 2000) throw new Error('Invalid document')
    if (node.text !== undefined && typeof node.text !== 'string') throw new Error('Invalid text')
    if (node.content !== undefined) {
      if (!Array.isArray(node.content)) throw new Error('Invalid children')
      node.content.forEach(child => check(child, depth + 1))
    }
  }
  if (doc?.type !== 'doc') throw new Error('Invalid document')
  check(doc, 0)
  return doc
}
