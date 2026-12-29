import { getOrganizationAccess } from '@/lib/auth/organizations'
import { isUuid } from '@/lib/validation'

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params
  const access = await getOrganizationAccess(slug)
  if (!access || !access.teams.features.operations) return new Response(null, { status: 403 })
  if (!isUuid(id)) return new Response(null, { status: 400 })
  const { data: record } = await access.service.from('organization_operations_files')
    .select('filename,object_path,content_type')
    .eq('id', id).eq('organization_id', access.organization.id).maybeSingle()
  if (!record) return new Response(null, { status: 404 })
  const { data, error } = await access.service.storage.from('operations-files').download(record.object_path)
  if (error || !data) return new Response(null, { status: 404 })
  const safeName = record.filename.replace(/[\r\n"\\]/g, '_')
  return new Response(data, { headers: {
    'Content-Type': record.content_type,
    'Content-Disposition': `attachment; filename="${safeName}"`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  } })
}
