export function materialLink(input) {
  let url
  try {
    url = new URL(input)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
  const host = url.hostname.replace(/^www\./, '')
  const parts = url.pathname.split('/').filter(Boolean)
  if (host === 'canva.com' && parts[0] === 'design') {
    const ids = parts.slice(1)
    if (['view', 'edit', 'watch'].includes(ids.at(-1))) ids.pop()
    if (ids.length < 1 || ids.length > 2 || ids.some((s) => !/^[-\w]+$/.test(s))) return null
    const href = 'https://www.canva.com/design/' + ids.join('/') + '/view'
    return { type: 'Canva', src: href + '?embed', href }
  }
  let id
  if (host === 'youtu.be') id = parts[0]
  if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
    if (parts[0] === 'watch') id = url.searchParams.get('v')
    else if (['shorts', 'embed', 'live'].includes(parts[0])) id = parts[1]
  }
  if (!id || !/^[-\w]{11}$/.test(id)) return null
  return {
    type: 'YouTube',
    src: 'https://www.youtube-nocookie.com/embed/' + id,
    href: 'https://www.youtube.com/watch?v=' + id,
  }
}
