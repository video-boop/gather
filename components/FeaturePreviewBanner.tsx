export default function FeaturePreviewBanner({ label }: { label: string }) {
  return <div className="feature-preview-banner" role="status"><strong>Staff preview:</strong> {label} is currently hidden from members.</div>
}
