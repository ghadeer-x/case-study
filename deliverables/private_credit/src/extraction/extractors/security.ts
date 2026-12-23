/**
 * Security: one record per instrument, with its type, description and ranking.
 *
 * Rules:
 * - A security clause listing several instruments yields one record each. Ranking belongs to the instrument that
 *   states it, never to its neighbours. (vocabulary.ttl, Security)
 * - A new instrument starts only where the text names its type: "a mortgage over X and Y" is one instrument.
 * - A record is keyed by its lettered part when the clause has them, otherwise by its order.
 * - A security clause whose text names no known type is shown to a person, never dropped.
 * - A pledge of shares and a pledge of bank accounts are kinds of their own. One over both, or over anything else, is a pledge.
 * - An instrument with no stated ranking keeps the ranking open for review instead of assuming one.
 * @module
 */
import { defineExtractor, type Candidate, type Lexicon, matchTerms } from '@a27/document-extraction'
import { AGREEMENT, body, cite, citeTrimmed, fields, gap, headingOf, link, object, record, scope, unread, value } from '#extraction/records'

const SECTION = /^(?:security|collateral|security package|الضمانات|الضمان|الرهون\s+والضمانات|حزمة\s+الضمانات|الضمانات\s+العينية\s+والشخصية)$/i
const SPLIT = /[;؛]\s*(?:and\s+|و\s*)?|[,،]\s*(?:and\s+|و\s*)?|\s+and\s+|\s+و(?=\s|[\u0600-\u06FF])/g
/** What may come before the type of an instrument: an article, a ranking or one describing word. */
const BEFORE_TYPE = /^(?:(?:(?:an?|the)\s+)?(?:[a-z-]+[\s-]+){0,2}|(?:[\u0600-\u06FF]+[\s-]+){0,2})$/i

/** Whether the text starts with an instrument, such as "first-ranking pledge over" or "رهن عقاري". */
function startsInstrument(text: string, lexicon: Lexicon) {
  const [type] = matchTerms(text.slice(0, 60), lexicon, 'security_type')
  return !!type && BEFORE_TYPE.test(text.slice(0, type.start))
}

export const security = defineExtractor({
  key: 'facilities.security', version: 3, documents: ['facility_agreement'],
  targets: [...fields('security', ['security_type', 'description', 'ranking'], ['agreement', 'facility']),
    object('security')],
  run(clause, input) {
    const parent = clause.parent ? input.clause(clause.parent) : undefined
    const heading = headingOf(clause, parent)
    const secured = /(?:\bsecured by\s+|مضمون(?:ة)?\s+ب(?:ـ\s*)?|بضمان\s+)/i.exec(clause.text)
    if (!(heading && SECTION.test(heading)) && !secured) return []
    const { start, text } = secured ? { start: secured.index + secured[0].length, text: clause.text.slice(secured.index + secured[0].length) } : body(clause)
    const found: Candidate[] = []
    const cuts = [...text.matchAll(SPLIT)].filter(cut => startsInstrument(text.slice(cut.index + cut[0].length), input.lexicon))
    const part = /\(([a-zأابجدهو]+)\)$/.exec(clause.id)?.[1]
    let from = 0, index = 0
    for (const cut of [...cuts, { index: text.length, 0: '' }]) {
      const item = citeTrimmed(clause, start + from, start + cut.index)
      from = cut.index + cut[0].length
      const words = item.quote.replace(/^(?:(?:\([a-zأابجدهو]+\)|[أابجدهو][-–—])\s+)?(?:(?:an?|the)\s+)?/i, '')
      const [type] = matchTerms(words, input.lexicon, 'security_type')
      if (!type) continue
      index++
      const pledged = type.value === 'pledge' ? new Set(matchTerms(words, input.lexicon, 'pledged_asset').filter(match => match.exact).map(match => match.value)) : null
      const owner = record('security', !part ? String(index) : index > 1 ? part + '.' + index : part)
      const offset = item.start - clause.span.start + (item.quote.length - words.length)
      found.push(
        value(owner, 'security_type', pledged?.size === 1 ? [...pledged][0] : type.value, cite(clause, offset + type.start, offset + type.end), type.exact ? 0.96 : 0.6),
        value(owner, 'description', words, cite(clause, offset, offset + words.length), 0.92),
        link(owner, 'agreement', AGREEMENT, item),
      )
      const [ranking] = matchTerms(words, input.lexicon, 'ranking')
      found.push(ranking
        ? value(owner, 'ranking', ranking.value, cite(clause, offset + ranking.start, offset + ranking.end))
        : gap(owner, 'ranking', 'missing', item))
      const tranche = scope(words)
      if (tranche) found.push(link(owner, 'facility', record('facility', tranche), item))
    }
    if (!found.length && clause.number) found.push(unread(AGREEMENT, 'security', clause.span, 'facilities.security_not_read'))
    return found
  },
})
