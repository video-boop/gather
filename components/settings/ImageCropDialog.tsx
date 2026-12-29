'use client'

import { useEffect, useRef, useState, useId } from 'react'
import { createPortal } from 'react-dom'
import { cropRectangle } from '@/lib/image-crop'
import './image-crop.css'

export default function ImageCropDialog({ file, banner = false, onCancel, onSave }: {
  file: File; banner?: boolean; onCancel: () => void; onSave: (file: File) => Promise<void>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [zoom, setZoom] = useState(1)
  const [x, setX] = useState(0)
  const [y, setY] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const saving = useRef(false)
  const title = useId()
  const aspect = banner ? 15 / 4 : 1
  const crop = size.width ? cropRectangle(size.width, size.height, aspect, zoom, x, y) : null
  useEffect(() => {
    const url = URL.createObjectURL(file)
    if (image.current) image.current.src = url
    dialog.current?.showModal()
    return () => URL.revokeObjectURL(url)
  }, [file])

  async function save() {
    if (!crop || !image.current || saving.current) return
    saving.current = true; setBusy(true); setError('')
    try {
      const canvas = document.createElement('canvas')
      canvas.width = banner ? 1500 : 512; canvas.height = banner ? 400 : 512
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Your browser could not prepare this image.')
      context.drawImage(image.current, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Could not prepare the image.')), 'image/png'))
      await onSave(new File([blob], 'cropped.png', { type: 'image/png' }))
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save the image.') }
    finally { saving.current = false; setBusy(false) }
  }

  return createPortal(<dialog className="image-crop-dialog" ref={dialog} aria-labelledby={title} onCancel={e => { e.preventDefault(); if (!busy) onCancel() }}>
    <h2 id={title}>Position your {banner ? 'banner' : 'photo'}</h2>
    <p>Drag to reposition, or use the sliders below.</p>
    <div className={`image-crop-stage ${banner ? '' : 'image-crop-circle'}`} style={{ aspectRatio: aspect }}
      onPointerDown={e => { if (busy || !crop) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x, y, px: e.clientX, py: e.clientY } }}
      onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}
      onPointerMove={e => {
        if (!drag.current || !crop || busy) return
        const rect = e.currentTarget.getBoundingClientRect()
        const clamp = (n: number) => Math.max(-1, Math.min(1, n))
        if (size.width > crop.width) setX(clamp(drag.current.x - 2 * (e.clientX - drag.current.px) * crop.width / rect.width / (size.width - crop.width)))
        if (size.height > crop.height) setY(clamp(drag.current.y - 2 * (e.clientY - drag.current.py) * crop.height / rect.height / (size.height - crop.height)))
      }}>
      <img ref={image} alt="Crop preview" draggable={false}
        onLoad={e => { const img = e.currentTarget; if (img.naturalWidth * img.naturalHeight > 40000000) { setError('Please choose an image smaller than 40 megapixels.'); return } setSize({ width: img.naturalWidth, height: img.naturalHeight }) }}
        onError={() => setError('This image could not be opened. Try a JPG or PNG.')}
        style={crop ? { width: `${size.width / crop.width * 100}%`, height: `${size.height / crop.height * 100}%`, left: `${-crop.x / crop.width * 100}%`, top: `${-crop.y / crop.height * 100}%` } : { visibility: 'hidden' }} />
    </div>
    {file.type === 'image/gif' && <p>The saved crop will be a still image.</p>}
    <fieldset disabled={busy || !crop}>
      <label>Zoom <input type="range" min="1" max="4" step="0.01" value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label>
      <label>Horizontal position <input type="range" min="-1" max="1" step="0.01" value={x} onChange={e => setX(Number(e.target.value))} /></label>
      <label>Vertical position <input type="range" min="-1" max="1" step="0.01" value={y} onChange={e => setY(Number(e.target.value))} /></label>
      <button type="button" className="btn btn-ghost" onClick={() => { setX(0); setY(0); setZoom(1) }}>Reset & recenter</button>
    </fieldset>
    {error && <p role="alert">{error}</p>}
    <div className="image-crop-actions">
      <button type="button" className="btn btn-ghost" disabled={busy} onClick={onCancel}>Cancel</button>
      <button type="button" className="btn btn-primary" disabled={busy || !crop} onClick={save}>{busy ? 'Saving…' : 'Save image'}</button>
    </div>
  </dialog>, document.body)
}
