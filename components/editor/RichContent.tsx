import { Fragment, type ReactNode } from 'react'
import type { JSONContent } from '@tiptap/react'

// Render an explicit schema as React elements. Stored HTML is never executed.
export default function RichContent({ content, fallback }: { content?: JSONContent | null; fallback: string }) {
  function render(node: JSONContent, depth = 0): ReactNode {
    if (!node || depth > 20) return null
    if (node.type === 'text') {
      let text: ReactNode = typeof node.text === 'string' ? node.text : ''
      for (const mark of (Array.isArray(node.marks) ? node.marks : []).slice(0, 10)) {
        if (!mark || typeof mark !== 'object') continue
        if (mark.type === 'bold') text = <strong>{text}</strong>
        if (mark.type === 'italic') text = <em>{text}</em>
        if (mark.type === 'strike') text = <s>{text}</s>
        if (mark.type === 'underline') text = <u>{text}</u>
        if (mark.type === 'code') text = <code>{text}</code>
        if (mark.type === 'link' && typeof mark.attrs?.href === 'string' && /^https?:\/\//i.test(mark.attrs.href)) text = <a href={mark.attrs.href} target="_blank" rel="noopener noreferrer nofollow">{text}</a>
      }
      return text
    }
    const children = (Array.isArray(node.content) ? node.content : []).slice(0, 1000).map((child, i) => <Fragment key={i}>{render(child, depth + 1)}</Fragment>)
    switch (node.type) {
      case 'mention': return typeof node.attrs?.id === 'string' && /^[0-9a-f-]{36}$/i.test(node.attrs.id) ? <a className="member-mention" href={`/profile/${node.attrs.id}`}>@{typeof node.attrs.label === 'string' ? node.attrs.label : 'Member'}</a> : null
      case 'doc': return children
      case 'paragraph': return <p>{children}</p>
      case 'heading': return node.attrs?.level === 3 ? <h3>{children}</h3> : <h2>{children}</h2>
      case 'bulletList': return <ul>{children}</ul>
      case 'orderedList': return <ol>{children}</ol>
      case 'listItem': return <li>{children}</li>
      case 'blockquote': return <blockquote>{children}</blockquote>
      case 'codeBlock': return <pre><code>{children}</code></pre>
      case 'hardBreak': return <br />
      case 'horizontalRule': return <hr />
      default: return null
    }
  }
  return <div className="rich-content">{content?.type === 'doc' ? render(content) : <p>{fallback}</p>}</div>
}
