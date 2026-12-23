/** Validate a calendar day without timezone conversion. @module */
export function validDay(value: string) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false
  const day = new Date(value)
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value
}
