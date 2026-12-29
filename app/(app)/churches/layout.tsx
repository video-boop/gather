import FeatureGate from '@/components/FeatureGate'
export default function TeamsLayout({ children }: { children: React.ReactNode }) { return <FeatureGate feature="teams" label="Gathering Places">{children}</FeatureGate> }
