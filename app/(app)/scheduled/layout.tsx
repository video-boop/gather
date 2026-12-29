import FeatureGate from '@/components/FeatureGate'
export default function ScheduledPostsLayout({ children }: { children: React.ReactNode }) { return <FeatureGate feature="scheduled_posts" label="Scheduled posts">{children}</FeatureGate> }
