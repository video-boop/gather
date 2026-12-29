'use client'

import { useState, useRef } from 'react'
import ImageCropDialog from './ImageCropDialog'
import { IMAGE_TYPES, validateImage } from '@/lib/uploads'
import { createClient } from '@/lib/supabase/client'

export default function AvatarUpload({ userId, currentUrl, initials }: {
  userId: string
  currentUrl: string | null
  initials: string
}) {
  const supabase = createClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(currentUrl)
  const [error, setError] = useState('')
  const [cropFile, setCropFile] = useState<File | null>(null)

  function selectFile(file: File) {
    if (uploading) return
    const message = validateImage(file)
    setError(message ?? '')
    if (!message) setCropFile(file)
  }
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [hovered, setHovered] = useState(false)

  async function upload(file: File) {
    if (uploading) return
    const validationError = validateImage(file)
    setError(validationError ?? '')
    if (validationError) return
    setUploading(true)
    try {
      const path = `${userId}/avatar.${IMAGE_TYPES[file.type]}`
      const { error: uploadError } = await supabase.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type })
      if (uploadError) throw new Error('Could not upload the image. Please try again.')
      const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(path)
      const url = `${publicUrl}?v=${Date.now()}`
      const { error: saveError } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', userId)
      if (saveError) throw new Error('Could not save your photo. Please try again.')
      setPreview(url)
      setCropFile(null)
    } finally { setUploading(false) }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) selectFile(file)
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 24 }}>
      <div
        role="button"
        tabIndex={uploading ? -1 : 0}
        aria-label="Choose profile photo"
        onKeyDown={e => { if (!uploading && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); fileRef.current?.click() } }}
        onClick={() => !uploading && fileRef.current?.click()}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        style={{
          width: 80, height: 80, borderRadius: '50%', flexShrink: 0,
          background: preview ? 'transparent' : 'rgba(99,68,232,0.3)',
          border: dragging ? '2px dashed var(--purple)' : `2px solid ${hovered ? 'var(--purple)' : 'var(--border)'}`,
          overflow: 'hidden', cursor: 'pointer', position: 'relative',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 24, fontWeight: 700, color: 'var(--white)',
          transition: 'border-color 0.15s',
        }}
      >
        {preview
          ? <img src={preview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : initials
        }
        <div style={{
          position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          opacity: uploading || hovered ? 1 : 0,
          transition: 'opacity 0.15s',
        }}>
          {uploading
            ? <span style={{ fontSize: 11, color: 'var(--white)' }}>Uploading…</span>
            : <span style={{ fontSize: 20 }}>📷</span>
          }
        </div>
      </div>
      <div>
        <button
          type="button"
          onClick={() => !uploading && fileRef.current?.click()}
          className="btn btn-ghost"
          style={{ fontSize: 12, marginBottom: 6 }}
          disabled={uploading}
        >
          {uploading ? 'Uploading…' : preview ? 'Change Photo' : 'Upload Photo'}
        </button>
        <p style={{ fontSize: 11, color: 'var(--grey)' }}>Click the circle or drag & drop</p>
        <p style={{ fontSize: 11, color: 'var(--grey)' }}>JPG, PNG or GIF · Max 5MB</p>
      </div>
      {error && <p role="alert" style={{ color: '#f87171', fontSize: 12 }}>{error}</p>}
      {cropFile && <ImageCropDialog file={cropFile} onCancel={() => setCropFile(null)} onSave={upload} />}
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        style={{ display: 'none' }}
        onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) selectFile(f) }}
      />
    </div>
  )
}
