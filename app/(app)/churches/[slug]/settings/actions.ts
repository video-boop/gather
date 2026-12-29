'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireOrganizationAccess } from '@/lib/auth/organizations'
import {
  organizationBrandColor,
  organizationDescription,
  organizationImageUrl,
  organizationMeetingProvider,
  organizationName,
  organizationTimezone,
} from '@/lib/organizations'

export async function updateOrganizationSettings(form: FormData) {
  const slug = String(form.get('slug') || '')
  const access = await requireOrganizationAccess(slug, ['owner', 'admin'])
  const name = organizationName(form.get('name'))
  const description = organizationDescription(form.get('description'))
  const brandColor = organizationBrandColor(form.get('brand_color'))
  const timezone = organizationTimezone(form.get('timezone'))
  const meetingProvider = organizationMeetingProvider(form.get('default_meeting_provider'))
  const logoUrl = organizationImageUrl(form.get('logo_url'))
  const coverUrl = organizationImageUrl(form.get('cover_url'))
  if (!name || description === null || !brandColor || !timezone || !meetingProvider || logoUrl === undefined || coverUrl === undefined) {
    redirect(`/churches/${slug}/settings?error=invalid`)
  }
  const { error } = await access.service.from('organizations').update({
    name,
    description,
    brand_color: brandColor,
    timezone,
    default_meeting_provider: meetingProvider,
    logo_url: logoUrl,
    cover_url: coverUrl,
    updated_at: new Date().toISOString(),
  }).eq('id', access.organization.id)
  if (error) redirect(`/churches/${slug}/settings?error=save`)
  revalidatePath('/churches')
  revalidatePath(`/churches/${slug}`)
  revalidatePath(`/churches/${slug}/settings`)
  redirect(`/churches/${slug}/settings?saved=1`)
}
