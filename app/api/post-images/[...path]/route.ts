import { createClient } from '@/lib/supabase/server'

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params
  if (path.length !== 3 || path.some(p => !/^[a-zA-Z0-9.-]+$/.test(p) || p.includes('..'))) return new Response(null, { status: 400 })
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return new Response(null, { status: 401 })
  // Download through the viewer's RLS session; never expose a public storage URL.
  const { data, error } = await db.storage.from('post-images').download(path.join('/'))
  if (error || !data) return new Response(null, { status: 404 })
  if (!['image/jpeg','image/png','image/webp','image/gif'].includes(data.type)) return new Response(null, { status: 415 })
  return new Response(data, { headers: { 'Content-Type': data.type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } })
}
