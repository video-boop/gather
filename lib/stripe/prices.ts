export const PRICES = {
  community_monthly: process.env.STRIPE_PRICE_COMMUNITY_MONTHLY,
  community_annual: process.env.STRIPE_PRICE_COMMUNITY_ANNUAL,
  training_monthly: process.env.STRIPE_PRICE_TRAINING_MONTHLY,
  training_annual: process.env.STRIPE_PRICE_TRAINING_ANNUAL,
  mentorship_monthly: process.env.STRIPE_PRICE_MENTORSHIP_MONTHLY,
} as const

export type TierId = 'community' | 'training' | 'mentorship'
export type BillingCycle = 'monthly' | 'annual'

export function getPriceId(tier: TierId, cycle: BillingCycle): string | undefined {
  return PRICES[`${tier}_${cycle}` as keyof typeof PRICES]
}

export const TIER_NAMES: Record<TierId, string> = {
  community: 'Community',
  training: 'Community + Training',
  mentorship: 'Mentorship',
}
