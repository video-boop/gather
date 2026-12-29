'use client'
import { useState } from 'react'
import type { JSONContent } from '@tiptap/react'
import RichEditor from '@/components/editor/RichEditor'

export default function LessonNotesEditor({ content, description }: { content?: JSONContent | null; description?: string }) {
  const [doc, setDoc] = useState(content ?? null)
  const [text, setText] = useState(description ?? '')
  return <div><p>Lesson notes</p><RichEditor label="Lesson notes" initialContent={content} initialText={description} onChange={(json, value) => { setDoc(json); setText(value) }} /><input type="hidden" name="content" value={doc ? JSON.stringify(doc) : ''} /><input type="hidden" name="description" value={text} /><p className="attachment-hint">Format your lesson notes with headings, lists, quotes and emoji.</p></div>
}
