import type Stripe from 'stripe'

export function subscriptionMembership(subscription: Stripe.Subscription, tier: string) {
  const item = subscription.items.data[0]
  const active = subscription.status === 'active' || subscription.status === 'trialing'
  return {
    tier: active ? tier : 'free',
    status: subscription.status === 'canceled' ? 'cancelled' : subscription.status,
    billing_cycle: item?.price.recurring?.interval === 'year' ? 'annual' : 'monthly',
    stripe_customer_id: typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id,
    stripe_subscription_id: subscription.status === 'canceled' ? null : subscription.id,
    stripe_price_id: item?.price.id ?? null,
    current_period_start: item?.current_period_start ? new Date(item.current_period_start * 1000).toISOString() : null,
    current_period_end: item?.current_period_end ? new Date(item.current_period_end * 1000).toISOString() : null,
    cancel_at_period_end: subscription.cancel_at_period_end,
    updated_at: new Date().toISOString(),
  }
}

export function subscriptionTeamsEntitlement(subscription: Stripe.Subscription) {
  const item = subscription.items.data[0]
  const enabled = subscription.status === 'active' || subscription.status === 'trialing'
  return {
    feature_key: 'teams',
    status: enabled ? subscription.status : subscription.status === 'canceled' ? 'cancelled' : 'inactive',
    source: 'membership',
    workspace_limit: 1,
    member_limit: 25,
    current_period_end: item?.current_period_end ? new Date(item.current_period_end * 1000).toISOString() : null,
    stripe_subscription_item_id: item?.id ?? null,
    updated_at: new Date().toISOString(),
  }
}
