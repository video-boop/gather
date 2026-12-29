import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { getStripe } from '@/lib/stripe/client'
import { getPriceId } from '@/lib/stripe/prices'
import { isRecord } from '@/lib/validation'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body: unknown = await request.json().catch(() => null)
  if (!isRecord(body) || typeof body.tier !== 'string' || !['community','training','mentorship'].includes(body.tier) ||
      typeof body.billing_cycle !== 'string' || !['monthly','annual'].includes(body.billing_cycle) || (body.tier === 'mentorship' && body.billing_cycle !== 'monthly')) {
    return NextResponse.json({ error: 'Choose a valid membership and billing cycle.' }, { status: 400 })
  }
  const tier = body.tier as 'community' | 'training' | 'mentorship'
  const billingCycle = body.billing_cycle as 'monthly' | 'annual'
  const priceId = getPriceId(tier, billingCycle)
  if (!process.env.STRIPE_SECRET_KEY || !priceId) return NextResponse.json({ error: 'Billing is not available yet.' }, { status: 503 })
  try {
    const service = createServiceClient()
    const { data: membership, error } = await service.from('memberships')
      .select('stripe_customer_id, stripe_subscription_id, status, mentorship_application_status').eq('user_id', user.id).single()
    if (error || !membership) throw new Error('Membership unavailable')
    if (membership.status === 'suspended') return NextResponse.json({ error: 'Membership suspended.' }, { status: 403 })
    if (tier === 'mentorship' && membership.mentorship_application_status !== 'approved') {
      return NextResponse.json({ error: 'Mentorship requires an approved application.' }, { status: 403 })
    }
    if (membership.stripe_subscription_id) return NextResponse.json({ error: 'Use Manage Billing to change your existing subscription.' }, { status: 409 })
    let customerId = membership.stripe_customer_id as string | null
    if (!customerId) {
      const customer = await getStripe().customers.create({ email: user.email, metadata: { supabase_user_id: user.id } },
        { idempotencyKey: `community-customer-${user.id}` })
      const { error: saveError } = await service.from('memberships').update({ stripe_customer_id: customer.id })
        .eq('user_id', user.id).is('stripe_customer_id', null)
      if (saveError) throw new Error('Could not save billing customer')
      const { data: saved, error: readError } = await service.from('memberships').select('stripe_customer_id').eq('user_id', user.id).single()
      if (readError || !saved?.stripe_customer_id) throw new Error('Billing customer unavailable')
      customerId = saved.stripe_customer_id
    }
    const customer = await getStripe().customers.retrieve(customerId!)
    if (customer.deleted || customer.metadata.supabase_user_id !== user.id) {
      return NextResponse.json({ error: 'Billing account could not be verified. Contact the administrator.' }, { status: 403 })
    }
    const appUrl = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
    const session = await getStripe().checkout.sessions.create({
      customer: customerId!, mode: 'subscription', line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${appUrl}/billing/success`, cancel_url: `${appUrl}/upgrade`,
      metadata: { user_id: user.id, tier, billing_cycle: billingCycle },
      subscription_data: { metadata: { user_id: user.id, tier, billing_cycle: billingCycle } },
    }, { idempotencyKey: `community-checkout-${user.id}-${tier}-${billingCycle}-${Math.floor(Date.now() / 1800000)}` })
    return NextResponse.json({ url: session.url })
  } catch {
    return NextResponse.json({ error: 'Could not start checkout. Please try again.' }, { status: 502 })
  }
}
