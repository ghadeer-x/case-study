/**
 * Find every party a document defines: `Najd Logistics Holdings LLC (the "Borrower")` → name and defined terms.
 *
 * Rules:
 * - Defined terms are returned as written. The context's lexicon decides that "Borrower" means the borrower role.
 * - One party may be given several terms, such as `(the "Customer" / "Borrower")`. All of them are returned.
 * - The name runs back to "between", "and", a comma or the start of the text. A name is a legal name, not an
 *   identity: matching it to a Directory party is a separate, confirmed step.
 * @module
 */
import type { Parsed } from '#domain/parsers/numbers'

export type PartyDefinition = Readonly<{ name: string; terms: readonly string[]; nameStart: number; nameEnd: number }>

const TERM = String.raw`["“«][^"”»]{1,40}["”»]`
/** `"Lender"` or `"Lender" / "Facility Agent"` or `"المقترض" / "العميل"`. */
const TERMS = TERM + String.raw`(?:\s*(?:/|,|،|\bor\b|\band\b|و/أو|أو)\s*(?:the\s+)?${TERM})*`
/** `(the "Borrower")`, `(as "Lender")`, `(ويشار إليه فيما بعد بـ "المقترض")`, or `ويشار إليه فيما بعد بـ(البنك)`. */
const AR_INTRO = String.raw`(?:ويشار\s+(?:إليه|اليه|إليها|اليها)|المشار\s+(?:إليه|اليه|إليها|اليها)|المسم[ىي]|ويعرف)\s+(?:فيما\s+بعد\s+)?(?:بـ*\s*|باسم\s+)?`
const DEFINED = new RegExp(
  String.raw`\s*\(\s*(?:the\s+|as\s+(?:the\s+)?|${AR_INTRO})?(${TERMS})\s*\)|` +
  String.raw`,?\s+as\s+(?:the\s+)?(${TERMS})|` +
  String.raw`\s*${AR_INTRO}[(]([^()]{1,40})[)]|` +
  // Visual-order flipped parentheses in some real Arabic PDFs: `ويشار اليه فيما بعد ب)البنك(`
  String.raw`\s*${AR_INTRO}\)\s*([^()]{1,40}?)\s*\(`,
  'g',
)
const BEFORE_NAME = /\b(?:between|Between|BETWEEN)\s+|\band\s+|[,;:]\s*/g
const BEFORE_AR_NAME = /(?:فيما\s+بين\s+|بين\s+كل\s+من\s+|وبين\s+|بين\s+)(?:(?:الفريق|الطرف)\s+(?:الأول|الاول|الثاني|الثالث)\s+)?|(?:الفريق|الطرف)\s+(?:الأول|الاول|الثاني|الثالث)\s+|[,،;:]\s*/g
const AFTER_PRIOR_PARTY = /^\s*(?:[,،;:]\s*)?(?:and\s+|و\s*(?=[\u0600-\u06FF]))?/i
const AR_NAME_TAIL = /\s+(?:فرع\s+|او\s+أي\s+فرع|أو\s+أي\s+فرع|وعنوانه|سجل\s+تجاري|يحمل\s+وثيقة)[\s\S]*$/

export function findPartyDefinitions(text: string): Parsed<PartyDefinition>[] {
  const found: Parsed<PartyDefinition>[] = []
  let floor = 0
  for (const match of text.matchAll(DEFINED)) {
    const quoted = match[1] ?? match[2]
    const bareAr = match[3] ?? match[4]
    const isArabic = !!bareAr || /[\u0600-\u06FF]/.test(quoted ?? '')
    const before = text.slice(floor, match.index)
    let from = 0
    if (isArabic) {
      const lead = [...before.matchAll(BEFORE_AR_NAME)].at(-1)
      if (lead) {
        from = lead.index + lead[0].length
      } else if (floor > 0 && /^\s*(?:[,،;:]\s*|و\s+)/.test(before)) {
        from = AFTER_PRIOR_PARTY.exec(before)![0].length
      }
      // Trim leading Arabic conjunction "و" glued before a second party name after another definition.
      if (floor > 0 && /^\s*و(?=[\u0600-\u06FF])/.test(before.slice(from)) && !/^\s*(?:وزارة|وكالة)/.test(before.slice(from))) {
        const ws = /^\s*/.exec(before.slice(from))![0].length
        from += ws + 1
      }
    } else if (floor > 0 && /^\s*(?:[,;:]\s*|\band\s+)/i.test(before)) {
      // Immediately following an earlier party definition (e.g. `, and International Bank for Reconstruction and Development`),
      // keep internal "and" inside the legal entity's own name instead of splitting on it.
      const prefix = AFTER_PRIOR_PARTY.exec(before)![0].length
      const inner = [...before.slice(prefix).matchAll(/\b(?:between|Between|BETWEEN)\s+|[;:]\s*/g)].at(-1)
      from = inner ? prefix + inner.index + inner[0].length : prefix
    } else {
      const lead = [...before.matchAll(BEFORE_NAME)].at(-1)
      from = lead ? lead.index + lead[0].length : 0
    }
    let raw = before.slice(from)
    if (isArabic) raw = raw.replace(AR_NAME_TAIL, '')
    const name = raw.trim()
    if (name && !/^testing\s+color$/i.test(name)) {
      const nameStart = floor + from + (raw.length - raw.trimStart().length)
      const terms = quoted
        ? [...quoted.matchAll(/["“«]([^"”»]+)["”»]/g)].map(q => q[1].trim())
        : bareAr.split(/\s*(?:\/|و\/أو|أو|،)\s*/).map(t => t.trim()).filter(Boolean)
      found.push({ value: { name, terms, nameStart, nameEnd: nameStart + name.length },
        start: nameStart, end: match.index + match[0].length })
    }
    floor = match.index + match[0].length
  }
  return found
}
