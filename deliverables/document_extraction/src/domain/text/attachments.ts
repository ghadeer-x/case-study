/**
 * Whether a document includes the attachment it refers to, such as "Schedule 2".
 *
 * Rules:
 * - An attachment is included when a line of its own opens with its name: "SCHEDULE 2" or "Schedule 2 - Repayments".
 * - A sentence that wraps so that a line begins with "Schedule 2" only refers to it, and so does a table of contents.
 *   When the line could be either, the attachment counts as absent, so that a person looks.
 * @module
 */
import { asciiDigits } from '#domain/parsers/numbers'
import type { DocumentText } from '#domain/text/document_text'

const NAME = /^(?:(?:Schedule|SCHEDULE|Annex|ANNEX|Annexure|ANNEXURE|Appendix|APPENDIX|Exhibit|EXHIBIT)\s+(?:\d{1,3}|[A-Z]{1,2})\b|(?:ال)?(?:ملحق|جدول|مرفق)(?:\s+رقم)?\s+\(?(?:[\d\u0660-\u0669]{1,3}|[أابجدهو])\)?(?=$|[\s\-–—:(]))/
/** The rest of a heading: nothing, or a title after a dash, a colon or in capitals/Arabic. */
const TITLE = /^\s*$|^\s*[-–—:(]|^\s+[A-Z\u0600-\u06FF]/
const CONTENTS = /\.{3,}|\s[\d\u0660-\u0669]+$/
/** The line before ends inside a sentence, so the next line continues it. */
const OPEN = /(?:[,،]|\b(?:a|an|the|of|to|by|in|on|for|from|with|and|or|under|see|per)|(?<![\p{L}\p{N}])(?:في|من|إلى|الى|على|عن|وفق|وفقاً|وفقا|بموجب|راجع|انظر|حسب))$/iu

const plain = (reference: string) => {
  const normalized = asciiDigits(reference).trim().toLowerCase().replace(/\s+/g, ' ')
  const arabic = /^(?:و|ب|ل)?(?:ال|ل)?(ملحق|جدول|مرفق)(?:\s+رقم)?\s+\(?([0-9]+|[أابجدهو])\)?$/.exec(normalized)
  return arabic ? `${arabic[1]} ${arabic[2] === 'ا' ? 'أ' : arabic[2]}` : normalized
}

export function attachments(document: DocumentText): ReadonlySet<string> {
  const found = new Set<string>()
  for (const page of document.pages) {
    let before = ''
    for (const raw of page.text.split('\n')) {
      const line = raw.trim(), name = NAME.exec(line)
      const rest = name && line.slice(name[0].length)
      if (name && rest !== null && TITLE.test(rest) && !/[.;,،؛]$/.test(rest) && !CONTENTS.test(rest) && !OPEN.test(before)) found.add(plain(name[0]))
      before = line
    }
  }
  return found
}

export const includes = (held: ReadonlySet<string>, reference: string) => held.has(plain(reference))
