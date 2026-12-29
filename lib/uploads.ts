export const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp',
}

export function validateImage(file: { type: string; size: number }) {
  if (!Object.hasOwn(IMAGE_TYPES, file.type)) return 'Choose a JPG, PNG, GIF, or WebP image.'
  if (file.size > 5 * 1024 * 1024) return 'Choose an image smaller than 5 MB.'
  if (!file.size) return 'This file is empty.'
  return null
}
