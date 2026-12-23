/** CSV text to records and back. Cell text stays inert in both directions. @module */
import { readDelimited, writeDelimited } from '../../../vendor/papaparse/index'

export const delimiters = [',', ';', '\t'] as const
export type Delimiter = (typeof delimiters)[number]

export type FileProblem =
  | Readonly<{ code: 'unreadable' | 'empty' }>
  | Readonly<{ code: 'malformed'; record: number }>
  | Readonly<{ code: 'uneven'; record: number; expected: number; found: number }>
export type CsvFile = Readonly<{ ok: true; records: string[][]; delimiter: Delimiter } | { ok: false; problem: FileProblem }>

/** UTF-8 text with or without a byte order mark, or nothing when the bytes are another encoding. */
export function decode(bytes: BufferSource): string | undefined {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return
  }
}

const MAX_CSV_CHARS = 25 * 1024 * 1024
const MAX_CSV_ROWS = 200_000

/** Every record has the same number of fields. A final line break is ignored and a trailing empty field is kept. */
export async function readCsv(text: string, delimiter: Delimiter | '', signal: AbortSignal,
    progress: (share: number) => void = () => {}): Promise<CsvFile> {
  if (!text.trim()) return { ok: false, problem: { code: 'empty' } }
  if (text.length > MAX_CSV_CHARS) return { ok: false, problem: { code: 'unreadable' } }
  // Papa Parse counts the empty record after a final line break when it guesses the delimiter of a short file.
  const { records, malformed, ...reading } = await readDelimited(text.replace(/(?:\r\n|\n|\r)$/, ''),
    { delimiter, guesses: delimiters, signal, progress })
  if (malformed !== undefined) return { ok: false, problem: { code: 'malformed', record: malformed + 1 } }
  if (records.length > MAX_CSV_ROWS) return { ok: false, problem: { code: 'unreadable' } }
  const expected = records[0].length
  const uneven = records.findIndex(record => record.length !== expected)
  if (uneven >= 0) {
    return { ok: false, problem: { code: 'uneven', record: uneven + 1, expected, found: records[uneven].length } }
  }
  return { ok: true, records, delimiter: delimiters.find(known => known === reading.delimiter) ?? ',' }
}

export type Field = Readonly<{ text: string; /** A number or date that no spreadsheet runs. */ safe?: boolean }>

/** Text that a spreadsheet could run as a formula. A real number such as -5 is not one. */
export function looksLikeFormula(text: string) {
  return /^[=+\-@\t\r]/.test(text) && !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(text)
}

export function writeCsv(records: readonly (readonly Field[])[], options: {
  delimiter: Delimiter
  /** Put an apostrophe before text that looks like a formula. */ protect: boolean
  byteOrderMark: boolean
}) {
  const text = writeDelimited(records.map(record => record.map(field =>
    options.protect && !field.safe && looksLikeFormula(field.text) ? "'" + field.text : field.text)), options.delimiter)
  return (options.byteOrderMark ? '\ufeff' : '') + text
}
