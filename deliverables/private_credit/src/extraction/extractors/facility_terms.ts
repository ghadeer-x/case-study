/**
 * When each facility is drawn, when it matures and how it is repaid.
 *
 * Rules:
 * - A date is recorded only when the text states one. "Sixty months after the Utilisation Date" is a definition,
 *   never a computed date. When the text gives both, both are kept. "Do not invent dates the document does not give."
 * - A term belongs to the one facility its sentence names. A sentence naming none or several is not assigned.
 * - A repayment profile that refers to a schedule keeps the reference. A person is asked for a schedule the document does not
 *   include.
 * @module
 */
import { defineExtractor, type Candidate, type Clause, parseDate } from '@a27/document-extraction'
import { attachment, cite, citeTrimmed, fields, type Owner, record, scope, value } from '#extraction/records'

/** Sentences of a clause with their offsets. A full stop inside a number, such as 3.50, does not end one. */
function sentences(text: string) {
  const found: { start: number; text: string }[] = []
  let start = 0
  for (const stop of text.matchAll(/\.(?=\s|$)/g)) {
    found.push({ start, text: text.slice(start, stop.index + 1) })
    start = stop.index + 1
  }
  if (text.slice(start).trim()) found.push({ start, text: text.slice(start) })
  return found
}

/** Up to " and is repayable…", ", repayable…", "، ويسدد…", a semicolon or the end of the sentence. */
const until = (text: string, from: number) => {
  const stop = text.slice(from).search(/\s+and\s+(?:is|are|shall)\b|,\s+repayable\b|[،,]\s*و(?:يُ?سدد|يتم\s+سداد|يستحق)|[;؛]|\.(?:\s|$)|$/)
  return from + stop
}

/** ", on 1 February 2029", ", falling on 1 February 2029", ", scheduled for 1 February 2029" or "، الموافق 1 يونيو 2030". */
const ON_DATE = /(?:,?\s+(?:falling\s+on|scheduled\s+for|being|on|of)\s+(?=\S*\d|[A-Z][a-z]+\s+\d)|[،,]?\s+(?:الموافق|في\s+تاريخ|بتاريخ|الواقع\s+في|في)\s+(?=[\d\u0660-\u0669]))/g
/** "drawn in a single amount on 1 June 2025" or "يسحب التسهيل أ في 1 يونيو 2025", up to where the date starts. */
const DRAWN = /(?:\b(?:drawn|utili[sz]ed)\b[^.;]*?\bon\s+(?:the\s+Utili[sz]ation\s+Date(?:\s+of|,\s*(?:scheduled\s+for|being|falling\s+on))\s+)?(?=\d|[A-Z][a-z]+\s+\d)|(?:يُ?سحب|يتم\s+سحب|تُ?سحب|يُ?ستخدم)[^.؛;]*?(?:في\s+تاريخ|بتاريخ|في)\s+(?:تاريخ\s+السحب\s+(?:الموافق|في)\s+)?(?=[\d\u0660-\u0669]))/i
const UTILISATION_DEF = /(?:\bUtili[sz]ation Date(?:,\s*being|\s+(?:is|means))\s+|تاريخ\s+(?:السحب|الاستخدام)(?:\s+ل(?:لتسهيل|لشريحة)\s+\(?[^\s،.؛]+\)?)?\s*(?:هو|يكون|يعني|:)\s*)/i
const MATURES = /(?:\b(?:matures(?:\s+on)?|(?:final\s+)?maturity\s+date\s+(?:is|shall be|means))\s+|يستحق(?:\s+(?:(?:ال)?(?:تسهيل|شريحة)\s+\(?[^\s،.؛]+\)?|السداد|بالكامل|كاملاً)){0,2}\s+(?:في\s+تاريخ\s+|بتاريخ\s+|في\s+|(?=بعد\s+))|تاريخ\s+الاستحقاق(?:\s+النهائي)?(?:\s+ل(?:لتسهيل|لشريحة)\s+\(?[^\s،.؛]+\)?)?\s*(?:هو|يكون|يعني|:)\s*)/i
const REPAID = /(?:\b(?:is\s+|shall\s+be\s+)?(?:repayable|repaid)\s+(?:in\s+)?|(?:يُ?سدد|يتم\s+سداد)(?:\s+(?:(?:ال)?(?:تسهيل|شريحة)\s+\(?[^\s،.؛]+\)?|أصل\s+التسهيل|المبلغ)){0,2}\s+(?:على\s+|في\s+)?)/i

function dateOrDefinition(clause: Clause, owner: Owner<'facility'>, field: 'utilisation' | 'maturity',
    from: number, to: number): Candidate[] {
  const date = parseDate(clause.text.slice(from, to))
  if (date.ok && date.value.start <= 4) {
    return [value(owner, `${field}_date`, date.value.value,
      citeTrimmed(clause, from + date.value.start, from + date.value.end))]
  }
  for (const lead of clause.text.slice(from, to).matchAll(ON_DATE)) {
    const start = from + lead.index + lead[0].length, stated = parseDate(clause.text.slice(0, to), start)
    if (!stated.ok || stated.value.start !== start) continue
    const definition = citeTrimmed(clause, from, from + lead.index)
    return [value(owner, `${field}_definition`, definition.quote, definition),
      value(owner, `${field}_date`, stated.value.value, citeTrimmed(clause, start, stated.value.end))]
  }
  const definition = citeTrimmed(clause, from, to)
  return [value(owner, `${field}_definition`, definition.quote, definition)]
}

export const facilityTerms = defineExtractor({
  key: 'facilities.facility_terms', version: 5, documents: ['facility_agreement'],
  targets: [...fields('facility', ['utilisation_date', 'utilisation_definition', 'maturity_date', 'maturity_definition', 'repayment_profile', 'repayment_schedule_reference'])],
  run(clause, input) {
    const found: Candidate[] = []
    for (const sentence of sentences(clause.text)) {
      const tranche = scope(sentence.text)
      if (!tranche) continue
      const owner = record('facility', tranche), at = (offset: number) => sentence.start + offset

      const drawn = DRAWN.exec(sentence.text)
      const drawnOn = drawn && parseDate(clause.text, at(drawn.index + drawn[0].length))
      if (drawn && drawnOn?.ok && drawnOn.value.start === at(drawn.index + drawn[0].length)) {
        found.push(value(owner, 'utilisation_date', drawnOn.value.value, cite(clause, drawnOn.value.start, drawnOn.value.end)))
      }
      const utilisation = drawnOn?.ok ? null : UTILISATION_DEF.exec(sentence.text)
      if (utilisation) {
        const from = at(utilisation.index + utilisation[0].length)
        found.push(...dateOrDefinition(clause, owner, 'utilisation', from, until(clause.text, from)))
      }
      const matures = MATURES.exec(sentence.text)
      if (matures) {
        const from = at(matures.index + matures[0].length)
        found.push(...dateOrDefinition(clause, owner, 'maturity', from, until(clause.text, from)))
      }
      const repaid = REPAID.exec(sentence.text)
      if (repaid) {
        const from = at(repaid.index + repaid[0].length)
        const profile = citeTrimmed(clause, from, at(sentence.text.length))
        if (profile.quote) found.push(
          value(owner, 'repayment_profile', profile.quote, profile, 0.92),
          ...attachment(owner, 'repayment_schedule_reference', clause, from, at(sentence.text.length), input),
        )
      }
    }
    return found
  },
})
