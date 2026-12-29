import FeatureGate from '@/components/FeatureGate'
export default function GroupsLayout({ children }: { children: React.ReactNode }) { return <FeatureGate feature="groups" label="Community groups">{children}</FeatureGate> }
