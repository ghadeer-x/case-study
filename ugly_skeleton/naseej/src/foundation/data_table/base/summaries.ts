/** One total for a column. Each uses the stored values once and never counts an empty value as zero. @module */
import type { CellValue, KindId } from './dataset'

export type Summary = 'none' | 'count' | 'distinct' | 'empty' | 'filled' | 'sum' | 'mean' | 'median' | 'minimum' | 'maximum' | 'range'
export type Total = Readonly<{ unit: 'value' | 'number' | 'share'; value: CellValue }>

export function summariesFor(kind: KindId): readonly Summary[] {
  const common: Summary[] = ['none', 'count', 'distinct', 'empty', 'filled']
  if (kind === 'number') return [...common, 'sum', 'mean', 'median', 'minimum', 'maximum', 'range']
  return kind === 'date' || kind === 'time' ? [...common, 'minimum', 'maximum'] : common
}

/** Decimal parts such as 0.1 + 0.2 lose their binary tail. */
const tidy = (number: number) => Number(number.toPrecision(15))

export function summarize(summary: Summary, cells: readonly CellValue[]): Total | undefined {
  const filled = cells.filter(cell => cell !== null)
  const number = (value: number): Total => ({ unit: 'number', value })
  switch (summary) {
    case 'none': return
    case 'count': return number(filled.length)
    case 'distinct': return number(new Set(filled).size)
    case 'empty': return { unit: 'share', value: cells.length ? (cells.length - filled.length) / cells.length : 0 }
    case 'filled': return { unit: 'share', value: cells.length ? filled.length / cells.length : 0 }
  }
  if (!filled.length) return { unit: 'value', value: null }
  const sorted = [...filled].sort((a, b) => a < b ? -1 : a > b ? 1 : 0)
  const first = sorted[0], last = sorted[sorted.length - 1]
  if (summary === 'minimum') return { unit: 'value', value: first }
  if (summary === 'maximum') return { unit: 'value', value: last }
  const numbers = sorted.map(Number), sum = numbers.reduce((total, next) => total + next, 0)
  if (summary === 'sum') return number(tidy(sum))
  if (summary === 'mean') return number(tidy(sum / numbers.length))
  if (summary === 'range') return number(tidy(Number(last) - Number(first)))
  const middle = numbers.length / 2
  return number(numbers.length % 2 ? numbers[Math.floor(middle)] : tidy((numbers[middle - 1] + numbers[middle]) / 2))
}
