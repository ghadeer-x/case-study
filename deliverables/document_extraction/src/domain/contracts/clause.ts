/**
 * One numbered passage of a document, such as clause 5(a). Extractors read a clause at a time.
 *
 * Not here:
 * - Splitting a document into clauses. The clause tree builder owns it.
 * @module
 */
import type { Span } from '#domain/text/span'

export type Clause = Readonly<{
  /** Stable within the document, for example "5(a)" or "p1-c3" when unnumbered. */ id: string
  /** The number as written, for example "5(a)". */ number?: string
  /** The enclosing clause, so "5(a)" can read the heading of "5". */ parent?: string
  heading?: string
  /** Where the text after the number and heading starts, within `text`. */ bodyStart?: number
  text: string
  span: Span
}>
