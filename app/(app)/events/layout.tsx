import FeatureGate from '@/components/FeatureGate'
export default function EventsLayout({ children }: { children: React.ReactNode }) { return <FeatureGate feature="events" label="Gatherings">{children}</FeatureGate> }
