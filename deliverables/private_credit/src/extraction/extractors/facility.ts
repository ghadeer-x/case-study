/**
 * Each facility: its name, how it is drawn, its financing form and purpose, its committed amount and currency, linked to
 * the agreement.
 *
 * Rules:
 * - A facility exists only where a passage introduces it by name, "Facility A: a term loan of SAR 75,000,000", or a table
 *   gives it a row, "Facility A Term Loan SAR 110,000,000". When both do, they must agree. (engine/review_policy.ts)
 * - A row counts only when it names a known kind of facility, or stands under a "Commitment" column. A drawn or outstanding amount is
 *   a different measure and is not read here. (vocabulary.ttl, commitment_amount)
 * - How it is drawn, its financing form and its purpose are separate facts. A revolving commodity murabaha has all three
 *   that apply. A facility that can be drawn again is revolving, also when it is a murabaha.
 * - An amount repeated in words must be the same amount. When it is not, both are kept for a person.
 * - An amount with no currency keeps the amount and asks for the currency. The other facilities' currency is not used.
 * @module
 */
import { asciiDigits, defineExtractor, type Candidate, type Clause, type Lexicon, matchTerms, parseMoney, plainDecimal, wordAmount } from '@a27/document-extraction'
import { AGREEMENT, cite, fields, gap, link, normalizeTrancheKey, record, value } from '#extraction/records'

const INTRODUCED = /(?:(?:^|[\s(])(?:\([a-z]\)\s*)?((?:Facility|Tranche) ([A-Z]\d{0,2}))\s*(?::|[-–—]|\bis\b|\bmeans\b)|(?:^|[\s(])(?:\([أابجدهو]\)\s*|[أابجدهو][-–—]\s*)?((?:ال)?(?:تسهيل|شريحة)\s+\(?([A-Z]\d{0,2}|[أابجدهو]|[\d\u0660-\u0669]{1,2})\)?)\s*(?::|[-–—]|هو\s+|هي\s+|يعني\s+|تعني\s+|عبارة\s+عن\s+))/g
/** One table row on a line of its own: the name, some words and the amount that ends it. */
const ROW = /^[ \t]*(?:((?:Facility|Tranche) ([A-Z]\d{0,2}))|((?:ال)?(?:تسهيل|شريحة)\s+\(?([A-Z]\d{0,2}|[أابجدهو]|[\d\u0660-\u0669]{1,2})\)?))[ \t]+(.*?[\d\u0660-\u0669]{1,3}(?:[,\u066C][\d\u0660-\u0669]{3})+(?:[.\u066B][\d\u0660-\u0669]+)?[ \t]*(?:(?:ريال\s+سعودي|دولار\s+أمريكي|درهم\s+إماراتي|دينار\s+أردني|دينار\s+كويتي|ريال\s+قطري|دينار\s+بحريني|ريال\s+عماني|جنيه\s+مصري|يورو|ر\.?\s?س\.?|د\.?\s?أ\.?)?[ \t]*(?:\([^()\n]*\))?))[ \t]*$/gm
/** Words of a sentence, which a row does not have. */
const SENTENCE = /\b(?:a|an|the|of|in|at|by|and|or|to|from|is|are|shall|will|may|has|have)\b|[:;؛]|(?<![\p{L}\p{N}])(?:يلتزم|يجب|يستحق|يسدد|يُسدد|وفقاً|بموجب)(?![\p{L}\p{N}])/iu

/** "of 15,000,000" or "بمبلغ 15,000,000": grouped digits, so a number of months or a clause is never an amount. */
const BARE = /(?:\bof\s+|(?<![\p{L}\p{N}])(?:بمبلغ|بقيمة|مبلغ)\s+|^|\s)([\d\u0660-\u0669]{1,3}(?:[,\u066C][\d\u0660-\u0669]{3})+(?:[.\u066B][\d\u0660-\u0669]+)?)(?![\d\u0660-\u0669%٪])/u

/** "(Saudi Riyals One Hundred Twenty-Five Million)" or "(SAR 125 Million)" right after figures it does not match. */
function differentInWords(clause: Clause, end: number, amount: string) {
  const inner = /^\s*\(([^()]*)\)/.exec(clause.text.slice(end))
  if (!inner) return
  const words = inner[1].split(/\s+/)
  // Leave out the currency before the number, which may take several words.
  for (let skip = 0; skip < Math.min(words.length, 4); skip++) {
    const said = wordAmount(words.slice(skip).join(' '))
    if (!said) continue
    if (said === amount) return
    return { amount: said, span: cite(clause, end + inner[0].indexOf('('), end + inner[0].length) }
  }
}

/** Where a facility is named, and the text that describes it. */
type Mention = Readonly<{ key: string; nameStart: number; nameEnd: number; end: number }>

function mentions({ text }: Clause, lexicon: Lexicon): Mention[] {
  const introductions = [...text.matchAll(INTRODUCED)]
  const rows = [...text.matchAll(ROW)].filter(row => {
    const words = row[5].replace(/\([^()]*\)$/, '')
    return !SENTENCE.test(words) && (KINDS.some(kind => matchTerms(words, lexicon, kind).length > 0) ||
      /\bcommitments?\b|مبلغ\s+الالتزام|حد\s+التسهيل|قيمة\s+التسهيل/i.test(text.slice(0, row.index)))
  })
  return [
    ...introductions.map((intro, at) => {
      const label = intro[1] ?? intro[3], key = normalizeTrancheKey(intro[2] ?? intro[4])
      const nameStart = intro.index + intro[0].indexOf(label)
      return { key, nameStart, nameEnd: nameStart + label.length, end: introductions[at + 1]?.index ?? text.length }
    }),
    ...rows.map(row => {
      const label = row[1] ?? row[3], key = normalizeTrancheKey(row[2] ?? row[4])
      const nameStart = row.index + row[0].indexOf(label)
      return { key, nameStart, nameEnd: nameStart + label.length, end: row.index + row[0].length }
    }),
  ]
}

/** The three facts that together say what kind of facility it is. */
const KINDS = ['draw_structure', 'financing_form', 'purpose'] as const

/** The value of one kind named before the amount, or the first one named at all. Revolving wins over term. */
function kindOf(passage: string, amountAt: number, lexicon: Lexicon, kind: typeof KINDS[number]) {
  const all = matchTerms(passage, lexicon, kind), before = all.filter(term => term.end <= amountAt)
  const named = before.length ? before : all.slice(0, 1)
  return named.find(term => term.value === 'revolving') ?? named[0]
}

export const facility = defineExtractor({
  key: 'facilities.facility', version: 4, documents: ['facility_agreement'],
  targets: [...fields('facility', ['facility_name', ...KINDS, 'commitment_amount', 'currency'], ['agreement'])],
  run(clause, { lexicon }) {
    const found: Candidate[] = []
    for (const { key, nameStart, nameEnd, end: until } of mentions(clause, lexicon)) {
      const passage = clause.text.slice(nameEnd, until), money = parseMoney(passage)
      const owner = record('facility', key), name = cite(clause, nameStart, nameEnd)
      found.push(value(owner, 'facility_name', name.quote, name), link(owner, 'agreement', AGREEMENT, name))
      for (const kind of KINDS) {
        const named = kindOf(passage, money.ok ? money.value.start : passage.length, lexicon, kind)
        if (named) {
          found.push(value(owner, kind, named.value,
            cite(clause, nameEnd + named.start, nameEnd + named.end), named.exact ? 0.96 : 0.6))
        }
      }
      if (money.ok) {
        const evidence = cite(clause, nameEnd + money.value.start, nameEnd + money.value.end)
        found.push(value(owner, 'commitment_amount', money.value.value.amount, evidence),
          value(owner, 'currency', money.value.value.currency, evidence))
        const words = differentInWords(clause, nameEnd + money.value.end, money.value.value.amount)
        if (words) {
          found.push(value(owner, 'commitment_amount', words.amount, words.span),
            gap(owner, 'commitment_amount', 'conflict', words.span, 'facilities.words_figures_differ'))
        }
      } else if (!money.error.code.endsWith('no_match')) {
        // An amount is there but unclear, such as "$" alone: a person decides the amount and the currency.
        const passageSpan = cite(clause, nameEnd, until)
        found.push(gap(owner, 'commitment_amount', 'uncertain', passageSpan),
          gap(owner, 'currency', 'uncertain', passageSpan))
      } else {
        const bare = BARE.exec(passage), amount = bare && plainDecimal(asciiDigits(bare[1]))
        if (bare && amount) {
          const end = nameEnd + bare.index + bare[0].length, evidence = cite(clause, end - bare[1].length, end)
          found.push(value(owner, 'commitment_amount', amount, evidence),
            gap(owner, 'currency', 'missing', evidence, 'facilities.currency_not_stated'))
        }
      }
    }
    return found
  },
})
