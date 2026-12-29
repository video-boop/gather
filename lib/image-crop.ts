export function cropRectangle(width: number, height: number, aspect: number, zoom: number, x: number, y: number) {
  if (![width, height, aspect, zoom, x, y].every(Number.isFinite) || width <= 0 || height <= 0 || aspect <= 0) throw new Error('Invalid image dimensions')
  const w = Math.min(width, height * aspect) / Math.max(1, Math.min(4, zoom))
  const h = w / aspect
  const clamp = (n: number) => Math.max(-1, Math.min(1, n))
  return { x: (width - w) * (clamp(x) + 1) / 2, y: (height - h) * (clamp(y) + 1) / 2, width: w, height: h }
}
