'use client'

import { useId, useRef, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'

export default function ResponsiveSidebar({ label, children }: { label: string; children: ReactNode }) {
  const pathname = usePathname()
  const [openPath, setOpenPath] = useState<string | null>(null)
  const open = openPath === pathname
  const panelId = useId()
  const toggle = useRef<HTMLButtonElement>(null)

  return <aside className={`sidebar${open ? ' mobile-open' : ''}`} onKeyDown={event => {
    if (event.key === 'Escape' && open) { setOpenPath(null); toggle.current?.focus() }
  }}>
    <button ref={toggle} type="button" className="mobile-nav-toggle" aria-expanded={open} aria-controls={panelId}
      onClick={() => setOpenPath(open ? null : pathname)}>
      <span>{label}</span><span>{open ? 'Close menu ×' : 'Menu ☰'}</span>
    </button>
    <div id={panelId} className="sidebar-content" onClick={event => {
      if ((event.target as HTMLElement).closest('a') && open) {
        setOpenPath(null)
        toggle.current?.focus()
      }
    }}>{children}</div>
  </aside>
}
