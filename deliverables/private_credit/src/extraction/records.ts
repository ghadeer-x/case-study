/**
 * Shared vocabulary for the Facilities rules: the records a proposal creates and how a rule cites a passage.
 *
 * Rules:
 * - Record keys are local to one document: "agreement", Facility "A", "security.2". Saving maps them to new IDs.
 * - A value on a relationship is an unresolved reference: a party's legal name or "clause 5(a)". A person matches it
 *   to an existing record during review. A name is not an identity. (private_credit README, Directory)
 * - Property and link names come from the Suite. A name the Suite does not have fails the type check.
 * - A term scoped to exactly one named facility belongs to it. Otherwise it belongs to the whole agreement.
 * @module
 */
import type { SuiteObjects } from '@a27/ontology-sdk/objects'
import type { Reason } from '#extraction/reasons'
import { asciiDigits, type Candidate, type Gap, type Clause, type ExtractorInput, type PageText, type Span } from '@a27/document-extraction'

export type FacilitiesObject = 'agreement' | 'agreement_party' | 'facility' | 'pricing_term' | 'margin_step' | 'covenant' | 'covenant_limit' | 'security' | 'amendment' | 'term_change'
type Definition<O extends FacilitiesObject> = SuiteObjects[`facilities.${O}`]
/** The names the Suite gives a record's properties and links. */
export type PropertyOf<O extends FacilitiesObject> = keyof Definition<O>['properties'] & string
export type LinkOf<O extends FacilitiesObject> = keyof Definition<O>['links'] & string

/** A record this document creates. It knows its object, so a rule can only fill what that object has. */
export type Owner<O extends FacilitiesObject> = Readonly<{ object: `object:facilities.${O}`; key: string }>

export const record = <O extends FacilitiesObject>(name: O, key: string): Owner<O> => ({ object: `object:facilities.${name}`, key })
export const AGREEMENT = record('agreement', 'agreement')
/** The key of a limit whose covenant the letter does not name. */
export const UNNAMED = 'limit'
export const LETTER = record('amendment', 'letter')

export const property = <O extends FacilitiesObject>(name: O, field: PropertyOf<O>) => `property:facilities.${name}.${field}`
export const relationship = <O extends FacilitiesObject>(name: O, field: LinkOf<O>) => `relationship:facilities.${name}.${field}`
/** A whole record, for a term the document gives and no rule could read. */
export const object = (name: FacilitiesObject) => 'object:facilities.' + name
/** The targets a rule fills on one object: its properties, then its links. */
export const fields = <O extends FacilitiesObject>(name: O, properties: readonly PropertyOf<O>[], links: readonly LinkOf<O>[] = []) =>
  [...properties.map(field => property(name, field)), ...links.map(field => relationship(name, field))]

const on = (owner: Readonly<{ object: string }>, kind: 'property' | 'relationship', field: string) =>
  owner.object.replace('object:', kind + ':') + '.' + field

/** A passage of a clause by offsets within the clause text. */
export const cite = (clause: Clause, start: number, end: number): Span =>
  ({ page: clause.span.page, start: clause.span.start + start, end: clause.span.start + end, quote: clause.text.slice(start, end) })

/** A resolver can cite a row or passage across clause boundaries on the same page. */
export const pageSpan = (page: PageText, start: number, end: number): Span =>
  ({ page: page.number, start, end, quote: page.text.slice(start, end) })

/** The same passage with surrounding spaces and a final full stop or semicolon left out. */
export function citeTrimmed(clause: Clause, start: number, end: number): Span {
  while (start < end && /\s/.test(clause.text[start])) start++
  while (end > start && /[\s.;,،؛]/.test(clause.text[end - 1])) end--
  return cite(clause, start, end)
}

/** The quote keeps the page's line breaks. The value does not. */
const oneLine = (text: string) => text.replace(/\s+/g, ' ')

type Said = string | readonly string[]
const stated = (record: Owner<FacilitiesObject>, target: string, said: Said, evidence: Span, confidence: number): Candidate =>
  ({ kind: 'value', record, target, value: typeof said === 'string' ? oneLine(said) : said, evidence, confidence })

/** A value the document states. */
export const value = <O extends FacilitiesObject>(owner: Owner<O>, field: PropertyOf<O>, said: Said, evidence: Span, confidence = 0.96) =>
  stated(owner, on(owner, 'property', field), said, evidence, confidence)

/** A value the document does not state, worked out from the passage it cites. */
export const derived = <O extends FacilitiesObject>(owner: Owner<O>, field: PropertyOf<O>,
    from: Readonly<{ value: Said; evidence: Span; confidence: number }>): Candidate =>
  ({ kind: 'value', record: owner, target: on(owner, 'property', field), value: from.value, evidence: from.evidence, confidence: from.confidence, derived: true })

/** A link to a record the document only names, such as a party or "clause 5(a)". A person matches it. */
export const refer = <O extends FacilitiesObject>(owner: Owner<O>, field: LinkOf<O>, name: string, evidence: Span, confidence = 0.96) =>
  stated(owner, on(owner, 'relationship', field), name, evidence, confidence)

/** A link to another record this document creates. */
export const link = <O extends FacilitiesObject>(owner: Owner<O>, field: LinkOf<O>, to: Owner<FacilitiesObject>, evidence: Span): Candidate =>
  ({ kind: 'link', record: owner, target: on(owner, 'relationship', field), to, evidence, confidence: 0.96 })

/** "Schedule 2" or "الملحق 2" / "للملحق 2", as an agreement refers to it. */
const ATTACHMENT = /(?:\b(?:Schedule|Annex(?:ure)?|Appendix|Exhibit)\s+(?:\d{1,3}|[A-Z]{1,2})\b|(?<![\p{L}\p{N}])(?:و|ب|ل)?(?:ال|ل)?(?:ملحق|جدول|مرفق)(?:\s+رقم)?\s+\(?(?:[\d\u0660-\u0669]{1,3}|[أابجدهو])\)?(?![\p{L}\p{N}]))/iu

/** The attachment a passage refers to. One the document does not include is a question, because its terms are unread. */
export function attachment<O extends FacilitiesObject>(owner: Owner<O>, field: PropertyOf<O>, clause: Clause, from: number, to: number,
    { attached }: Pick<ExtractorInput, 'attached'>): Candidate[] {
  const named = ATTACHMENT.exec(clause.text.slice(from, to))
  if (!named) return []
  const span = cite(clause, from + named.index, from + named.index + named[0].length)
  return [value(owner, field, span.quote, span), ...(attached(span.quote) ? [] : [gap(owner, field, 'uncertain', span, 'facilities.schedule_not_attached')])]
}

const open = (record: Owner<FacilitiesObject>, target: string, gap: Gap, evidence?: Span, reason?: Reason): Candidate =>
  ({ kind: 'gap', record, target, gap, ...(evidence ? { evidence } : {}), ...(reason ? { reason } : {}) })

/** A property a person has to decide. */
export const gap = <O extends FacilitiesObject>(owner: Owner<O>, field: PropertyOf<O>, kind: Gap, evidence?: Span, reason?: Reason) =>
  open(owner, on(owner, 'property', field), kind, evidence, reason)

/** A link a person has to choose, because the document does not say which record it means. */
export const unmatched = <O extends FacilitiesObject>(owner: Owner<O>, field: LinkOf<O>, evidence: Span) =>
  open(owner, on(owner, 'relationship', field), 'missing', evidence)

/** A whole record the passage gives and no rule could read. It hangs on the record that needs it. */
export const unread = (owner: Owner<FacilitiesObject>, name: FacilitiesObject, evidence: Span, reason: Reason) =>
  open(owner, object(name), 'uncertain', evidence, reason)

/** Every value stated for one target, for a rule that compares them. */
export const statedValues = (candidates: readonly Candidate[], target: string) =>
  candidates.filter((row): row is Extract<Candidate, { kind: 'value' }> => row.kind === 'value' && row.target === target)

export const TRANCHE = /(?:\b(?:Facility|Tranche)\s+([A-Z]\d{0,2})\b|(?<![\p{L}\p{N}])(?:و|ف|ب|ل)?(?:ال)?(?:تسهيل|شريحة)\s+\(?([A-Z]\d{0,2}|[أابجدهو]|[\d\u0660-\u0669]{1,2})\)?(?![\p{L}\p{N}]))/gu

export const normalizeTrancheKey = (raw: string) => {
  const digits = asciiDigits(raw)
  return digits === 'ا' ? 'أ' : digits
}

/** The facilities a passage names, in order of first mention. */
export const tranches = (text: string) =>
  [...new Set([...text.matchAll(TRANCHE)].map(match => normalizeTrancheKey(match[1] ?? match[2])))]

/** The one facility a passage is about, when it names exactly one. */
export function scope(text: string): string | undefined {
  const named = tranches(text)
  return named.length === 1 ? named[0] : undefined
}

/** The clause text after its number and heading, with the offset where that body starts. */
export function body({ text, bodyStart: start = 0 }: Clause) {
  return { start, text: text.slice(start) }
}

/** The heading that governs a clause: its own or its parent's. */
export const headingOf = (clause: Clause, parent?: Clause) => clause.heading ?? parent?.heading
