import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: 'Invalid origin.' }, { status: 403 })
  }
  const { id } = await params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return Response.json({ error: 'Invalid post.' }, { status: 400 })
  }
  const auth = await createClient()
  const { data: { user }, error: authError } = await auth.auth.getUser()
  if (authError || !user) return Response.json({ error: 'Sign in to delete a post.' }, { status: 401 })

  // Read with the member's permissions first: suspended members and inaccessible
  // Rooms remain blocked. Never accept an author ID supplied by the browser.
  const { data: post, error: readError } = await auth.from('posts').select('id,author_id')
    .eq('id', id).is('deleted_at', null).maybeSingle()
  if (readError) return Response.json({ error: 'Could not check this post.' }, { status: 503 })
  if (!post || post.author_id !== user.id) return Response.json({ error: 'Post unavailable.' }, { status: 404 })

  // A normal update cannot hide a row from its own SELECT policy. Use server-only
  // credentials after authorization, retaining the ownership filter on the write.
  const service = createServiceClient()
  const { data: removed, error } = await service.from('posts')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id).eq('author_id', user.id).is('deleted_at', null).select('id').maybeSingle()
  if (error) return Response.json({ error: 'Could not delete this post.' }, { status: 503 })
  if (!removed) return Response.json({ error: 'Post unavailable.' }, { status: 404 })
  return Response.json({ deleted: true })
}
