import { NextResponse } from 'next/server'
import { getStripe } from '@/lib/stripe/client'
import { createServiceClient } from '@/lib/supabase/service'
import { PRICES } from '@/lib/stripe/prices'
import { subscriptionMembership, subscriptionTeamsEntitlement } from '@/lib/stripe/membership'
import { isUuid } from '@/lib/validation'
import type Stripe from 'stripe'

export async function POST(request: Request) {
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Stripe not configured' }, { status: 503 })
  }
  const signature = request.headers.get('stripe-signature')
  if (!signature) return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  let event: Stripe.Event
  try { event = getStripe().webhooks.constructEvent(await request.text(), signature, process.env.STRIPE_WEBHOOK_SECRET) }
  catch { return NextResponse.json({ error: 'Invalid signature' }, { status: 400 }) }

  try {
    let subscriptionId: string | undefined
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const session = event.data.object as Stripe.Checkout.Session
      if (session.mode !== 'subscription') return NextResponse.json({ received: true })
      subscriptionId = typeof session.subscription === 'string' ? session.subscription : session.subscription?.id
    } else if (['customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted'].includes(event.type)) {
      subscriptionId = (event.data.object as Stripe.Subscription).id
    } else {
      return NextResponse.json({ received: true })
    }
    if (!subscriptionId) throw new Error('Subscription missing')
    // Read current Stripe state so a delayed event does not apply its stale payload.
    const subscription = await getStripe().subscriptions.retrieve(subscriptionId)
    const userId = subscription.metadata.user_id
    if (!isUuid(userId)) throw new Error('Subscription member missing')
    const customerId = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id
    const service = createServiceClient()
    const { data: membership, error: readError } = await service.from('memberships')
      .select('stripe_customer_id, stripe_subscription_id, status').eq('user_id', userId).single()
    if (readError || !membership || membership.stripe_customer_id !== customerId) throw new Error('Billing ownership mismatch')
    // An old subscription must never overwrite a newer subscription.
    if (membership.stripe_subscription_id && membership.stripe_subscription_id !== subscription.id) {
      return NextResponse.json({ received: true })
    }
    const priceId = subscription.items.data[0]?.price.id
    const priceEntry = Object.entries(PRICES).find(([, configured]) => configured && configured === priceId)
    if (!priceEntry && ['active','trialing'].includes(subscription.status)) throw new Error('Unrecognized subscription price')
    const tier = priceEntry?.[0].split('_')[0] ?? 'free'
    const update = subscriptionMembership(subscription, tier)
    // Do not let a billing event undo an administrative suspension.
    const { status, ...billingFields } = update
    const { error: billingError } = await service.from('memberships').update(billingFields).eq('user_id', userId)
    if (billingError) throw billingError
    const { error: statusError } = await service.from('memberships').update({ status })
      .eq('user_id', userId).neq('status', 'suspended')
    if (statusError) throw statusError
    const teamsEntitlement = subscriptionTeamsEntitlement(subscription)
    const { error: entitlementError } = await service.from('account_feature_entitlements').upsert({
      user_id: userId,
      ...teamsEntitlement,
      status: membership.status === 'suspended' ? 'inactive' : teamsEntitlement.status,
    }, { onConflict: 'user_id,feature_key' })
    if (entitlementError) throw entitlementError
    return NextResponse.json({ received: true })
  } catch {
    // Stripe retries non-2xx responses. Never acknowledge a failed membership write.
    console.error('Stripe membership synchronization failed', { eventId: event.id, type: event.type })
    return NextResponse.json({ error: 'Membership synchronization failed; retry required.' }, { status: 500 })
  }
}
