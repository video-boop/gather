import { NextResponse } from 'next/server'
import { getAdmin } from '@/lib/auth/admin'
import { isUuid } from '@/lib/validation'

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin('moderation')
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ error: 'Invalid ID.' }, { status: 400 })
  const supabase = admin.service
  const { data, error } = await supabase.from('posts').update({ deleted_at: new Date().toISOString() }).eq('id', id).select('id').maybeSingle()
  if (error) return NextResponse.json({ error: 'Could not remove the post.' }, { status: 400 })
  if (!data) return NextResponse.json({ error: 'Post not found.' }, { status: 404 })

  return NextResponse.json({ ok: true })
}
