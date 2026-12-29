import { Node, mergeAttributes } from '@tiptap/core'
export const Mention = Node.create({
  name: 'mention', group: 'inline', inline: true, atom: true,
  addAttributes() { return { id: { default: null }, label: { default: 'Member' } } },
  parseHTML() { return [{ tag: 'span[data-mention-id]', getAttrs: el => ({ id: el.getAttribute('data-mention-id'), label: el.textContent?.replace(/^@/, '') }) }] },
  renderHTML({ node, HTMLAttributes }) { return ['span', mergeAttributes(HTMLAttributes, { 'data-mention-id': node.attrs.id, class: 'member-mention' }), `@${node.attrs.label}`] },
  renderText({ node }) { return `@${node.attrs.label}` },
})
