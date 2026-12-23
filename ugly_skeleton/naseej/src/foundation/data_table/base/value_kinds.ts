/** Read, compare, format and write every kind of value. A formatted value never replaces the stored one. @module */
import { isCalendarDay, type CellValue, type Choice, type Column, type KindId } from './dataset'

/** How values read in the active language. */
export interface Language {
  readonly locale: string
  readonly yes: string
  readonly no: string
}
export type ReadCode = 'not_a_number' | 'too_precise' | 'not_a_date' | 'not_a_boolean' | 'not_a_choice' | 'ambiguous_choice'
export type Read = Readonly<{ ok: true; value: CellValue } | { ok: false; code: ReadCode }>
type Typed = Pick<Column, 'kind' | 'choices'>

const value = (read: CellValue): Read => ({ ok: true, value: read })
const refuse = (code: ReadCode): Read => ({ ok: false, code })
// Direction marks that spreadsheets and browsers add around mixed text.
const marks = /[\u061c\u200e\u200f\u2066-\u2069]/g
const westernDigits = (text: string) => text.replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660))
  .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x6f0))

/** Text without case, marks or digit shapes, for search and choice names. */
export function fold(text: string) {
  return westernDigits(text.normalize('NFKD').replace(/[\p{M}\u0640]/gu, '').replace(marks, '')).toLowerCase()
}

const plainNumber = new Intl.NumberFormat('en', { useGrouping: false, maximumFractionDigits: 20 })

/** A number with a decimal point and no grouping, in any language. */
export function writeNumber(number: number) {
  return plainNumber.format(number)
}

function readNumber(text: string): Read {
  const clean = westernDigits(text.replace(marks, '').trim()).replace(/٫/g, '.').replace(/٬/g, ',').replace(/−/g, '-')
  const match = /^([+-]?)(\d+|\d{1,3}(?:,\d{3})+)?(?:\.(\d+))?$/.exec(clean)
  if (!match || (match[2] === undefined && match[3] === undefined)) return refuse('not_a_number')
  const whole = (match[2] ?? '').replace(/,/g, '').replace(/^0+(?=\d)/, '') || '0'
  const fraction = (match[3] ?? '').replace(/0+$/, '')
  const digits = whole + (fraction && '.' + fraction)
  const number = Number((match[1] === '-' ? '-' : '') + digits)
  // A longer number would silently change. Refuse it, so an identifier can stay text.
  if (writeNumber(Math.abs(number)) !== digits) return refuse('too_precise')
  return value(number === 0 ? 0 : number)
}

function readDate(text: string): Read {
  const match = /^(\d{4})([-/])(\d{1,2})\2(\d{1,2})$/.exec(westernDigits(text.replace(marks, '').trim()))
  if (!match) return refuse('not_a_date')
  const day = [match[1], match[3].padStart(2, '0'), match[4].padStart(2, '0')].join('-')
  return isCalendarDay(day) ? value(day) : refuse('not_a_date')
}

const truths = ['true', 'yes', '1', 'نعم'].map(fold), falsehoods = ['false', 'no', '0', 'لا'].map(fold)

function readBoolean(text: string, language: Language): Read {
  const word = fold(text.trim())
  if (truths.includes(word) || word === fold(language.yes)) return value(true)
  if (falsehoods.includes(word) || word === fold(language.no)) return value(false)
  return refuse('not_a_boolean')
}

function readChoice(text: string, choices: readonly Choice[]): Read {
  const name = text.trim(), exact = choices.filter(choice => choice.label === name)
  const matches = exact.length ? exact : choices.filter(choice => fold(choice.label) === fold(name))
  if (!matches.length) return refuse('not_a_choice')
  return matches.length === 1 ? value(matches[0].id) : refuse('ambiguous_choice')
}

/** Nothing typed is empty for every kind. Text keeps its own spaces, so a file reads back unchanged. */
export function readText(column: Typed, text: string, language: Language): Read {
  if (!text.trim()) return value(column.kind === 'text' && text ? text : null)
  switch (column.kind) {
    case 'text': return value(text)
    case 'number': return readNumber(text)
    // A filter names a calendar day. The moment itself is never typed.
    case 'date': case 'time': return readDate(text)
    case 'boolean': return readBoolean(text, language)
    case 'choice': return readChoice(text, column.choices)
  }
}

function writeTime(moment: number) {
  const date = new Date(moment)
  return Number.isNaN(date.getTime()) ? String(moment) : date.toISOString()
}

/** The calendar day of a moment in the person's time zone, as YYYY-MM-DD. */
export function dayOf(moment: number) {
  const date = new Date(moment), part = (value: number, length: number) => String(value).padStart(length, '0')
  return [part(date.getFullYear(), 4), part(date.getMonth() + 1, 2), part(date.getDate(), 2)].join('-')
}

/** Plain text for an editor, the clipboard or a file that will be read again. */
export function writeValue(column: Typed, cell: CellValue): string {
  if (cell === null) return ''
  if (column.kind === 'choice') return column.choices.find(choice => choice.id === cell)?.label ?? ''
  if (typeof cell !== 'number') return String(cell)
  return column.kind === 'time' ? writeTime(cell) : writeNumber(cell)
}

// Intl formatters are slow to create and a table formats thousands of cells.
const formatters = new Map<string, { number: Intl.NumberFormat; date: Intl.DateTimeFormat; time: Intl.DateTimeFormat; text: Intl.Collator }>()

export function formatsOf(locale: string, timeZone?: string) {
  const key = timeZone ? `${locale}|${timeZone}` : locale
  let formats = formatters.get(key)
  if (!formats) {
    const tag = locale === 'ar' || locale.startsWith('ar-')
      ? 'ar-SA-u-ca-gregory-nu-latn'
      : locale
    formats = {
      number: new Intl.NumberFormat(tag, { maximumFractionDigits: 20, numberingSystem: 'latn' }),
      date: new Intl.DateTimeFormat(tag, { dateStyle: 'medium', calendar: 'gregory', numberingSystem: 'latn', timeZone: 'UTC' }),
      time: new Intl.DateTimeFormat(tag, { dateStyle: 'medium', timeStyle: 'short', calendar: 'gregory', numberingSystem: 'latn', ...(timeZone && { timeZone }) }),
      text: new Intl.Collator(locale, { numeric: true }),
    }
    formatters.set(key, formats)
  }
  return formats
}

/** The value as a person reads it. */
export function displayValue(column: Typed, cell: CellValue, language: Language): string {
  if (cell === null) return ''
  if (column.kind === 'time' && typeof cell === 'number') {
    return Math.abs(cell) > 8.64e15 ? String(cell) : formatsOf(language.locale).time.format(cell)
  }
  if (typeof cell === 'number') return formatsOf(language.locale).number.format(cell)
  if (typeof cell === 'boolean') return cell ? language.yes : language.no
  // A filter on a moment names a day.
  if (column.kind === 'date' || column.kind === 'time') return formatsOf(language.locale).date.format(new Date(cell + 'T00:00:00Z'))
  return column.kind === 'choice' ? writeValue(column, cell) : cell
}

/** Order two filled values. The caller keeps empty values last. Choices follow their supplied order. */
export function compareValues(column: Typed, a: CellValue, b: CellValue, locale: string): number {
  if (column.kind === 'text') return formatsOf(locale).text.compare(String(a), String(b))
  if (column.kind === 'choice') {
    const place = (id: CellValue) => column.choices.findIndex(choice => choice.id === id)
    return place(a) - place(b)
  }
  return a === b ? 0 : a! < b! ? -1 : 1
}

/** A kind that every filled value fits. Identifiers with leading zeros stay text. */
export function suggestKind(texts: readonly string[], language: Language): KindId | undefined {
  const filled = texts.filter(text => text.trim())
  if (!filled.length) return
  const fits = (kind: KindId) => filled.every(text => readText({ kind, choices: [] }, text, language).ok)
  if (filled.every(text => !/^\s*[01٠١]\s*$/.test(text)) && fits('boolean')) return 'boolean'
  if (fits('date')) return 'date'
  if (filled.every(text => !/^\s*[+-]?0\d/.test(westernDigits(text))) && fits('number')) return 'number'
}

/** One choice for each different text, in the order of first use. */
export function choicesFrom(texts: Iterable<string>, newId: () => string = () => crypto.randomUUID()): Choice[] {
  const found = new Map<string, Choice>()
  for (const text of texts) {
    const label = text.trim()
    if (label && !found.has(fold(label))) found.set(fold(label), { id: newId(), label })
  }
  return [...found.values()]
}
