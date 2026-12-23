/**
 * The agreement itself: its parties and their roles, title, date and governing law.
 *
 * Rules:
 * - Parties come only from definitions such as `X (the "Borrower")`. "The Borrower shall…" names no one.
 * - A party defined by several compatible roles, such as `(the "Lender" / "Facility Agent")`, creates one
 *   `agreement_party` per role. A party named as both borrower and lender settles neither.
 * - A party's legal name is an unresolved reference on `agreement_party.party`. (records.ts)
 * - The governing law is what follows "governed by". A clause headed "Governing law" may name the law alone.
 * - The title is the document's own heading as written, up to the parties. Nothing is composed.
 * @module
 */
import { defineExtractor, type Candidate, matchTerms, parseDate, findPartyDefinitions } from '@a27/document-extraction'
import type { SuiteObjects } from '@a27/ontology-sdk/objects'
import { AGREEMENT, body, cite, citeTrimmed, fields, link, record, refer, value } from '#extraction/records'

type PartyRole = SuiteObjects['facilities.agreement_party']['properties']['role']

const LAWS_OF = String.raw`(?:the\s+)?(?:laws?\s+of\s+(?:the\s+)?)?`
const GOVERNED = new RegExp(String.raw`\bgoverned\s+by,?\s+(?:and\s+(?:shall\s+be\s+)?construed\s+in\s+accordance\s+with,?\s+)?` + LAWS_OF, 'i')
const LAW_ALONE = new RegExp('^' + LAWS_OF, 'i')

const AR_HEADING = /^((?:اتفاقية\s+(?:تسهيلات|قرض|تمويل|مرابحة)|عقد\s+(?:فتح\s+إ?عتماد\s+مالي|قرض|تسهيلات|تمويل|مرابحة))[^\n.؛]{0,90}?)(?:\s+(?:(?:المؤرخة|المؤرخ|مؤرخة|مؤرخ)\s+(?:في\s+)?|بتاريخ\s+))?(?=(?:[\d\u0660-\u0669]|\s*(?:فيما\s+)?بين\s)|[\n.؛]|$)/m
const AR_HEADED = /^(?:القانون|النظام)\s+(?:الواجب\s+التطبيق|الحاكم|المطبق)$/
const AR_GOVERNED = /(?:(?:يخضع|تخضع)\s+(?:هذا\s+العقد|هذه\s+الاتفاقية)\s+(?:و(?:يُ?فسر|تُ?فسر)\s+)?(?:وفقاً\s+|وفقا\s+|طبقاً\s+|طبقا\s+)?ل(?:أحكام\s+)?|(?:إن\s+)?(?:القانون|النظام)\s+الذي\s+يحكم\s+(?:هذا\s+العقد|هذه\s+الاتفاقية)\s+هو\s+)/

export const agreement = defineExtractor({
  key: 'facilities.agreement', version: 4, documents: ['facility_agreement'],
  targets: [
    ...fields('agreement', ['title', 'agreement_date', 'governing_law']),
    ...fields('agreement_party', ['role'], ['agreement', 'party']),
  ],
  run(clause, { lexicon }) {
    const found: Candidate[] = []

    const seen = new Map<PartyRole, string[]>()
    for (const party of findPartyDefinitions(clause.text)) {
      const matched = new Map<PartyRole, boolean>()
      for (const term of party.value.terms) {
        const hit = matchTerms(term, lexicon, 'party_role')[0]
        if (!hit) continue
        const role = hit.value as PartyRole
        matched.set(role, (matched.get(role) ?? false) || hit.exact)
      }
      if (!matched.size || (matched.has('beneficiary') && matched.has('financier'))) continue
      const span = cite(clause, party.value.nameStart, party.value.nameEnd)
      for (const [role, exact] of matched) {
        const names = seen.get(role) ?? []
        if (!names.includes(party.value.name)) names.push(party.value.name)
        seen.set(role, names)
        const index = names.indexOf(party.value.name)
        const owner = record('agreement_party', index === 0 ? role : `${role}.${index + 1}`)
        const confidence = exact ? 0.96 : 0.6
        found.push(
          link(owner, 'agreement', AGREEMENT, span),
          value(owner, 'role', role, span, confidence),
          refer(owner, 'party', party.value.name, span, confidence),
        )
      }
    }

    const heading = /^((?:[A-Z]{2,}[ -])*AGREEMENT|(?:Loan|Credit|Facility|Facilities)\s+Agreement)\b(?:,?\s+dated\s+)?/.exec(clause.text)
      ?? (clause.span.page === 1 ? AR_HEADING.exec(clause.text) : null)
    if (heading) {
      const start = heading.index
      const date = parseDate(clause.text, start + heading[1].length)
      const between = clause.text.search(/\s+between\s+|\s+(?:فيما\s+)?بين\s+/i)
      if (date.ok && (between < 0 || date.value.start < between)) {
        found.push(value(AGREEMENT, 'agreement_date', date.value.value, cite(clause, date.value.start, date.value.end)))
        found.push(value(AGREEMENT, 'title', clause.text.slice(start, date.value.end), cite(clause, start, date.value.end)))
      } else {
        const title = citeTrimmed(clause, start, start + heading[1].length)
        if (title.quote) found.push(value(AGREEMENT, 'title', title.quote, title))
      }
    }

    const { start, text } = body(clause)
    const headed = /^governing law$/i.test(clause.heading ?? '') || AR_HEADED.test((clause.heading ?? '').trim())
    const governed = GOVERNED.exec(text) ?? AR_GOVERNED.exec(text) ?? (headed ? LAW_ALONE.exec(text) : null)
    if (governed) {
      const from = start + governed.index + governed[0].length
      const law = citeTrimmed(clause, from, from + clause.text.slice(from).search(/[.;؛](?:\s|$)|$/))
      // Elsewhere a clause may be governed by something else, such as Schedule 2.
      if (law.quote && (headed || /\blaws?\b/i.test(governed[0] + law.quote) || /(?:قانون|قوانين|نظام|أنظمة|انظمة|أحكام|احكام)/.test(governed[0] + law.quote))) {
        found.push(value(AGREEMENT, 'governing_law', law.quote, law))
      }
    }
    return found
  },
})
