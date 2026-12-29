import FeatureGate from '@/components/FeatureGate'
export default function DirectoryLayout({ children }: { children: React.ReactNode }) { return <FeatureGate feature="directory" label="Member directory">{children}</FeatureGate> }
