'use client'

import { useFormStatus } from 'react-dom'

export function SaveButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus()
  return <button className="btn btn-primary" disabled={pending}>{pending ? 'Saving…' : children}</button>
}

export function DeleteButton({ message }: { message: string }) {
  const { pending } = useFormStatus()
  return <button className="btn btn-outline" disabled={pending} onClick={event => {
    if (!window.confirm(message)) event.preventDefault()
  }}>{pending ? 'Deleting…' : 'Delete permanently'}</button>
}
