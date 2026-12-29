export default function PlatformAttribution({ communityName, platformName, platformUrl, visible = true, compact = false }: {
  communityName: string
  platformName: string
  platformUrl?: string
  visible?: boolean
  compact?: boolean
}) {
  if (!visible) return null
  const brand = platformUrl
    ? <a href={platformUrl} target="_blank" rel="noopener noreferrer">{platformName}</a>
    : <strong>{platformName}</strong>
  return <p className={`platform-attribution${compact ? ' compact' : ''}`}>
    {compact ? <>Powered by {brand}</> : <>{communityName} is powered by {brand}</>}
  </p>
}
