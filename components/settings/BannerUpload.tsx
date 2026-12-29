'use client'

import { useState, useRef } from 'react'
import ImageCropDialog from './ImageCropDialog'
import { IMAGE_TYPES, validateImage } from '@/lib/uploads'
import { createClient } from '@/lib/supabase/client'

export default function BannerUpload({
  storagePath,
  currentUrl,
  onUploaded,
  height = 160,
}: {
  storagePath: string
  currentUrl: string | null
  onUploaded: (url: string) => void | Promise<void>
  height?: number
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
  const [hovered, setHovered] = useState(false)
  const [dragging, setDragging] = useState(false)

  async function upload(file: File) {
    if (uploading) return
    const validationError = validateImage(file)
    setError(validationError ?? '')
    if (validationError) return
    setUploading(true)
    try {
      const path = `${storagePath}.${IMAGE_TYPES[file.type]}`
      const { error: uploadError } = await supabase.storage.from('banners').upload(path, file, { upsert: true, contentType: file.type })
      if (uploadError) throw new Error('Could not upload the image. Please try again.')
      const { data: { publicUrl } } = supabase.storage.from('banners').getPublicUrl(path)
      const url = `${publicUrl}?v=${Date.now()}`
      await onUploaded(url)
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
    <div style={{ marginBottom: 24 }}>
      <div
        role="button"
        tabIndex={uploading ? -1 : 0}
        aria-label="Choose banner image"
        onKeyDown={e => { if (!uploading && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); fileRef.current?.click() } }}
        onClick={() => !uploading && fileRef.current?.click()}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        style={{
          height,
          borderRadius: 8,
          overflow: 'hidden',
          cursor: uploading ? 'default' : 'pointer',
          position: 'relative',
          border: dragging
            ? '2px dashed var(--purple)'
            : `1px solid ${hovered ? 'var(--purple)' : 'var(--border)'}`,
          background: preview
            ? `url(${preview}) center/cover no-repeat`
            : 'linear-gradient(135deg, rgba(99,68,232,0.15) 0%, rgba(20,10,40,0.4) 100%)',
          transition: 'border-color 0.15s',
        }}
      >
        <div style={{
          position: 'absolute', inset: 0,
          background: 'rgba(0,0,0,0.45)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8,
          opacity: uploading || hovered || !preview ? 1 : 0,
          transition: 'opacity 0.15s',
        }}>
          {uploading ? (
            <span style={{ fontSize: 13, color: 'var(--white)' }}>Uploading…</span>
          ) : (
            <>
              <span style={{ fontSize: 22 }}>🖼️</span>
              <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)' }}>
                {preview ? 'Click or drag to change banner' : 'Click or drag to upload a banner image'}
              </span>
              <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>JPG, PNG · Recommended 1500×400px</span>
            </>
          )}
        </div>
      </div>
      {preview && (
        <button
          type="button"
          className="btn btn-ghost"
          style={{ fontSize: 11, marginTop: 8 }}
          onClick={() => !uploading && fileRef.current?.click()}
          disabled={uploading}
        >
          Change Banner
        </button>
      )}
      {error && <p role="alert" style={{ color: '#f87171', fontSize: 12 }}>{error}</p>}
      {cropFile && <ImageCropDialog file={cropFile} banner onCancel={() => setCropFile(null)} onSave={upload} />}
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
