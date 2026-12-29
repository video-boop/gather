import {
  siApplepodcasts, siBluesky, siDiscord, siFacebook, siGithub, siInstagram,
  siPatreon, siPinterest, siSoundcloud, siSpotify, siSubstack, siThreads,
  siTiktok, siTwitch, siVimeo, siX, siYoutube,
  type SimpleIcon,
} from 'simple-icons'

const brands: [string, SimpleIcon][] = [
  ['youtube.com', siYoutube], ['youtu.be', siYoutube], ['instagram.com', siInstagram],
  ['x.com', siX], ['twitter.com', siX], ['facebook.com', siFacebook],
  ['tiktok.com', siTiktok], ['spotify.com', siSpotify], ['podcasts.apple.com', siApplepodcasts],
  ['threads.net', siThreads], ['twitch.tv', siTwitch], ['vimeo.com', siVimeo],
  ['github.com', siGithub], ['discord.com', siDiscord], ['discord.gg', siDiscord],
  ['substack.com', siSubstack], ['patreon.com', siPatreon], ['pinterest.com', siPinterest],
  ['bsky.app', siBluesky], ['soundcloud.com', siSoundcloud],
]

export default function PlatformLogo({ url }: { url: string }) {
  let hostname = ''
  try { hostname = new URL(url).hostname.toLowerCase() } catch { /* invalid links never reach the profile */ }
  const icon = brands.find(([domain]) => hostname === domain || hostname.endsWith(`.${domain}`))?.[1]
  if (icon) return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d={icon.path} /></svg>
  if (hostname === 'linkedin.com' || hostname.endsWith('.linkedin.com')) {
    return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect width="24" height="24" rx="3" /><text x="3" y="18" fontFamily="Arial,sans-serif" fontSize="17" fontWeight="bold" fill="var(--dark)">in</text></svg>
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></svg>
}
