'use client'
import { EditorContent, useEditor } from '@tiptap/react'
import { Mention } from './Mention'
import MentionPicker from './MentionPicker'
import StarterKit from '@tiptap/starter-kit'
import type { JSONContent } from '@tiptap/react'

export default function RichEditor({ initialContent, initialText = '', onChange, disabled = false, label = 'Post content', mentions = false }: {
  label?: string; mentions?: boolean
  initialContent?: JSONContent | null; initialText?: string; disabled?: boolean
  onChange: (content: JSONContent, text: string) => void
}) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false } }), Mention],
    immediatelyRender: false,
    content: initialContent ?? { type: 'doc', content: initialText.split('\n').map(text => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] })) },
    editable: !disabled,
    editorProps: { attributes: { role: 'textbox', 'aria-label': label, 'aria-multiline': 'true', class: 'rich-editor-input' } },
    onUpdate: ({ editor }) => onChange(editor.getJSON(), editor.getText()),
  })
  if (!editor) return <p>Loading editor…</p>
  return <div className="rich-editor" inert={disabled}>
    <div className="editor-toolbar" aria-label="Text formatting">
      <button type="button" onClick={() => editor.chain().focus().toggleBold().run()}>Bold</button>
      <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()}>Italic</button>
      <button type="button" onClick={() => editor.chain().focus().toggleBulletList().run()}>List</button>
      <button type="button" onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>Heading</button>
      <button type="button" onClick={() => editor.chain().focus().toggleBlockquote().run()}>Quote</button>
      <button type="button" onClick={() => editor.chain().focus().undo().run()}>Undo</button>
      <button type="button" onClick={() => editor.chain().focus().redo().run()}>Redo</button>
      {mentions && <MentionPicker onSelect={(id, label) => editor.chain().focus().insertContent([{ type: 'mention', attrs: { id, label } }, { type: 'text', text: ' ' }]).run()} />}
      <details><summary>Emoji 😊</summary><div className="emoji-picker">{['😀','❤️','🙌','🎉','👍','🙏','🔥','😂','🎥','🎵','👋','💡'].map(emoji => <button type="button" key={emoji} aria-label={`Insert ${emoji}`} onClick={() => editor.chain().focus().insertContent(emoji).run()}>{emoji}</button>)}</div></details>
    </div>
    <EditorContent editor={editor} />
  </div>
}
