import FeaturePreviewBanner from '@/components/FeaturePreviewBanner'
import { requireReleasedFeature } from '@/lib/feature-flags-server'
import type { FeatureKey } from '@/lib/feature-flags'

export default async function FeatureGate({ feature, label, children }: { feature: FeatureKey; label: string; children: React.ReactNode }) {
  const { preview } = await requireReleasedFeature(feature)
  return <>{preview && <FeaturePreviewBanner label={label} />}{children}</>
}
