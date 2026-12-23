/**
 * The adapter for Papa Parse. Naseej reads and writes CSV text only through this module.
 */
import Papa from 'papaparse'

export interface CsvReading {
  /** Records with every field as text. */ readonly records: string[][]
  /** The delimiter that was given or detected. */ readonly delimiter: string
  /** The first record with broken quotes, from 0. */ readonly malformed?: number
}

/** Characters between two progress reports. The page can paint and a person can cancel there. */
const CHUNK = 256 * 1024

/** Read text in steps. Cancel through the signal. */
export function readDelimited(text: string, options: {
  /** One of the supported delimiters, or an empty string to detect it. */ delimiter: string
  guesses: readonly string[]
  signal: AbortSignal
  progress: (share: number) => void
}): Promise<CsvReading> {
  return new Promise((resolve, reject) => {
    const records: string[][] = []
    let delimiter = options.delimiter, malformed: number | undefined
    Papa.parse<string[]>(text, {
      delimiter: options.delimiter,
      delimitersToGuess: [...options.guesses],
      chunkSize: CHUNK,
      chunk({ data, errors, meta }: Papa.ParseResult<string[]>, parser: Papa.Parser) {
        if (options.signal.aborted) {
          parser.abort()
          return
        }
        const quote = errors.find(error => error.type === 'Quotes')
        if (quote && malformed === undefined) malformed = records.length + (quote.row ?? 0)
        for (const record of data) records.push(record)
        delimiter = meta.delimiter
        options.progress(text.length ? Math.min(1, meta.cursor / text.length) : 1)
        if (text.length > CHUNK) {
          parser.pause()
          setTimeout(() => parser.resume())
        }
      },
      complete() {
        if (options.signal.aborted) reject(options.signal.reason)
        else resolve({ records, delimiter, malformed })
      },
    })
  })
}

/** Text with each field quoted only where it must be. */
export function writeDelimited(records: readonly (readonly string[])[], delimiter: string) {
  return Papa.unparse(records.map(record => [...record]), { delimiter, newline: '\r\n' })
}
