import { scheduleInstant } from '@/lib/scheduling'

export const SERVICE_PLAN_STATUSES = ['draft', 'ready', 'complete'] as const
export type ServicePlanStatus = typeof SERVICE_PLAN_STATUSES[number]

export function isServicePlanStatus(value: unknown): value is ServicePlanStatus {
  return typeof value === 'string' && SERVICE_PLAN_STATUSES.includes(value as ServicePlanStatus)
}

export function operationText(value: unknown, maximum: number, required = true) {
  if (typeof value !== 'string') throw new Error('Enter valid text.')
  const text = value.trim()
  if ((required && !text) || text.length > maximum) throw new Error('Enter valid text.')
  return text
}

export function operationDate(value: unknown, timezone: string) {
  if (typeof value !== 'string') throw new Error('Choose a valid date and time.')
  return scheduleInstant(value, timezone)
}

export function checklistItems(value: unknown) {
  if (typeof value !== 'string') throw new Error('Add at least one checklist item.')
  const items = [...new Set(value.split(/\r?\n/).map(item => item.trim()).filter(Boolean))]
  if (!items.length || items.length > 50 || items.some(item => item.length > 200)) {
    throw new Error('Use 1 to 50 checklist items, one per line.')
  }
  return items
}

export const OPERATIONS_FILE_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  txt: 'text/plain',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
}

export function validateOperationsFile(filename: string, bytes: Uint8Array) {
  const safeName = filename.split(/[\\/]/).pop()?.replace(/[\u0000-\u001f\u007f]/g, '').trim() ?? ''
  const extension = safeName.split('.').pop()?.toLowerCase() ?? ''
  const contentType = OPERATIONS_FILE_TYPES[extension]
  if (!contentType || !safeName || safeName.length > 180 || bytes.length < 1 || bytes.length > 5 * 1024 * 1024) throw new Error('Choose a PDF, Word document, text file, PNG, or JPEG up to 5 MB.')
  if (extension === 'pdf' && new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') throw new Error('Invalid PDF file.')
  if (extension === 'docx' && !(bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04)) throw new Error('Invalid Word file.')
  if (extension === 'png' && ![0x89, 0x50, 0x4e, 0x47].every((value, index) => bytes[index] === value)) throw new Error('Invalid PNG file.')
  if (['jpg', 'jpeg'].includes(extension) && !(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) throw new Error('Invalid JPEG file.')
  if (extension === 'txt' && bytes.includes(0)) throw new Error('Invalid text file.')
  return { filename: safeName, contentType }
}
