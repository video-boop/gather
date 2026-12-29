import FeatureGate from '@/components/FeatureGate'
export default function CoursesLayout({ children }: { children: React.ReactNode }) { return <FeatureGate feature="courses" label="Course library">{children}</FeatureGate> }
