// Accept only recognized YouTube URLs; never render user-supplied iframe markup.
export function youtubePostVideo(text: string): { id: string; embed: string; url: string } | null {
  for (const match of text.matchAll(/https:\/\/[^\s<>"']+/g)) {
    try {
      const url = new URL(match[0].replace(/[).,!?]+$/, ''))
      if (url.username || url.password || url.port) continue
      let id: string | null = null
      if (url.hostname === 'youtu.be') id = url.pathname.slice(1)
      if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
        id = url.pathname === '/watch' ? url.searchParams.get('v') : /^\/(?:shorts|live|embed)\/([\w-]{11})\/?$/.exec(url.pathname)?.[1] ?? null
      }
      if (id && /^[\w-]{11}$/.test(id)) return { id, embed: `https://www.youtube-nocookie.com/embed/${id}`, url: `https://www.youtube.com/watch?v=${id}` }
    } catch { /* Ignore malformed links. */ }
  }
  return null
}
