import { getAdmin } from '@/lib/auth/admin'
import { parseSettings } from '@/lib/community-settings'
import { revalidatePath } from 'next/cache'
export async function PATCH(request: Request) {
 const admin = await getAdmin()
 if (!admin) return Response.json({ error: 'Forbidden' }, { status: 403 })
 let settings
 try { settings = parseSettings(await request.json()) } catch (e) { return Response.json({ error: e instanceof Error ? e.message : 'Invalid settings.' }, { status: 400 }) }
 const { data, error } = await admin.service.from('community_settings').update(settings).eq('id',true).select('id').single()
 if (error || !data) return Response.json({ error:'Could not save community settings.' }, { status:500 })
 revalidatePath('/', 'layout')
 return Response.json({ ok:true })
}
