/**
 * Turn a reviewed proposal into ordered steps, one per record, each through the Action that creates its object.
 *
 * Rules:
 * - Nothing is guessed. A term the document names but cannot identify, such as a party's legal name or
 *   "clause 5(a)", needs a person's choice of an existing record. Every review needs a decision: a value, or
 *   null to leave the term empty. A missing decision refuses the whole save.
 * - A term the blueprint requires cannot be left empty. A record the blueprint expects and the document does not
 *   give can only be left open, for the trail to follow up. (engine/requirements.ts)
 * - A decision that answers nothing is refused, so a stale or mistyped answer cannot slip into a record.
 * - A confirmed finding preserves its value, including a list, and its original evidence. A new answer has no citation.
 * - A document that refers to a saved record, such as a letter to its agreement, must have been read beside the
 *   record the person chose. Otherwise a contradiction between them was never shown. (contracts/known_record.ts)
 * - A record that links to another proposed record is saved after it. A cycle refuses the save.
 * - A property the context names in `sourceRevision` receives the proposal's document revision, so each record
 *   says which document it was read from. A rule or a decision cannot set it.
 * - A context's trail adds records beside the proposal, such as evidence and open items. They belong to the
 *   context's own blueprint and link only to records the plan hands the trail. (contracts/trail.ts)
 * - An imported file is saved first, through its own Action, as source `s0`. Every record whose object a context
 *   links to its source, trail records included, links to it. A rule, a decision or a trail cannot set that link.
 * - A party the document names may be created instead of chosen, only through a relationship the context opens to
 *   its party register. Names that fold to the same party create one record, linked from every relationship that
 *   names it. The new record gets only its name. (domain/text/party_names.ts)
 * - The Suite declares the record types allowed at each relationship end. Database checks every target.
 * - Each `add_<object>` Action goes through the host's usual permission and value checks.
 * @module
 */
import type { Result } from '@a27/core/primitives'
import { refused } from '#domain/extraction_errors'
import type { RecordKey } from '#domain/contracts/candidate'
import type { ExcerptInput } from '#domain/contracts/library'
import type { Proposal } from '#domain/engine/proposal'
import type { OpenTerm, SavedTerm, Trail, TrailTarget } from '#domain/contracts/trail'
import type { SourceFile } from '#domain/text/source_file'
import { partyKey } from '#domain/text/party_names'

export type StepValue = string | number | boolean | readonly string[] | null | Readonly<{ ref: string }> | Readonly<{ record: string }>

export type SaveStep = Readonly<{ ref: string; objectId: string; actionId: string; values: Readonly<Record<string, StepValue>> }>

/** An existing record, or a new party with the name a person confirmed. */
export type Reference = string | Readonly<{ create: string }>

export type Decisions = Readonly<{
  /** The record each reference the document names means, by decision key. */
  references?: Readonly<Record<string, Reference>>
  /** A person's answer to each review, by decision key: a value, a record for a link, or null. */
  reviews?: Readonly<Record<string, Reference | null>>
}>

export type SaveOptions = Readonly<{
  /** Properties that receive the proposal's document revision. */ sourceRevision?: readonly string[]
  /** Each context's trail, by context key, with the blueprint its records belong to. */
  trails?: ReadonlyMap<string, Readonly<{ blueprint: string; trail: Trail }>>
  /** The imported file, and the relationship that links each object's records to it. */
  source?: Readonly<{
    record: RecordKey; objectId: string; actionId: string; values: Readonly<Record<string, StepValue>>
    links: ReadonlyMap<string, string>
    /** Optional per-record excerpt creation: evidence records link to their subject's excerpt instead of the parent file. */
    excerpt?: Readonly<{
      file: SourceFile
      actionId: string
      parent: string
      evidenceObjects: ReadonlySet<string>
      values(input: ExcerptInput): Readonly<Record<string, string | number>>
    }>
  }>
  /** Relationships whose chosen record the document must have been read beside. */ comparedWith?: readonly string[]
  /** Where a new party is created, and the relationships that may hold one. */
  parties?: Readonly<{
    object: string; objectId: string; actionId: string; name: string
    relationships: ReadonlySet<string>
  }>
}>

export type SavePlan = Readonly<{ steps: readonly SaveStep[]; records: Readonly<Record<string, RecordKey>> }>

/** One proposed record's term, such as `object:facilities.agreement agreement relationship:facilities.agreement.borrower`. */
export const decisionKey = (record: RecordKey, target: string) => record.object + ' ' + record.key + ' ' + target

/** The imported file's step. New parties are `p0`, `p1`… */
const SOURCE = 's0'

const sameRecord = (a: RecordKey, b: RecordKey) => a.object === b.object && a.key === b.key

/** `property:facilities.facility.currency` → `currency`. */
const memberName = (target: string) => target.slice(target.lastIndexOf('.') + 1)

/** `object:facilities.facility` → `action:facilities.facility.add_facility`. */
export const creatingAction = (object: string) => 'action:' + object.slice('object:'.length) + '.add_' + memberName(object)

export function planSave(proposal: Proposal, decisions: Decisions, ids: (qualified: string) => string | undefined,
    { sourceRevision = [], comparedWith = [], trails = new Map(), source, parties }: SaveOptions = {}): Result<SavePlan> {
  const references = decisions.references ?? {}, reviews = decisions.reviews ?? {}
  const used = new Set<string>()
  const refOf = (record: RecordKey) => {
    const index = proposal.records.findIndex(row => sameRecord(row.record, record))
    return index < 0 ? undefined : 'r' + index
  }
  type Draft = { ref: string; record: RecordKey; values: Record<string, StepValue>; after: Set<string>; ids?: { objectId: string; actionId: string } }
  const drafts: Draft[] = [], created: Draft[] = []
  const party = (name: string) => {
    const key = partyKey(name)
    const existing = created.find(row => row.record.key === key)
    if (existing) return existing.ref
    const ref = 'p' + created.length
    created.push({ ref, record: { object: parties!.object, key },
      values: { [parties!.name]: name }, after: new Set(), ids: { objectId: parties!.objectId, actionId: parties!.actionId } })
    return ref
  }
  /** Put the record a person chose, or a party with the name they confirmed, on a link. */
  const refer = (draft: Pick<Draft, 'values' | 'after'>, target: string, chosen: Reference | undefined) => {
    if (typeof chosen === 'string') { draft.values[memberName(target)] = { record: chosen }; return true }
    const name = typeof chosen?.create === 'string' ? chosen.create.trim() : ''
    if (partyKey(name) === 'party.' || !parties?.relationships.has(target)) return false
    const ref = party(name)
    draft.values[memberName(target)] = { ref }
    draft.after.add(ref)
    return true
  }
  for (const [index, proposed] of proposal.records.entries()) {
    const ref = 'r' + index, values: Record<string, StepValue> = {}, after = new Set<string>()
    for (const item of proposed.values) {
      if (item.target.startsWith('relationship:')) {
        if (typeof item.value !== 'string') return refused('unresolved_reference', decisionKey(proposed.record, item.target))
        // A value on a relationship is a name the document gives. A person picks the record it means.
        const key = decisionKey(proposed.record, item.target)
        if (!Object.hasOwn(references, key)) return refused('unresolved_reference', key)
        used.add('reference ' + key)
        if (comparedWith.includes(item.target) && references[key] !== proposal.beside) return refused('not_compared', key)
        if (!refer({ values, after }, item.target, references[key])) return refused('unknown_decision', key)
      } else values[memberName(item.target)] = item.value
    }
    for (const link of proposed.links) {
      const to = refOf(link.to)
      if (!to) return refused('unknown_record', decisionKey(proposed.record, link.target))
      values[memberName(link.target)] = { ref: to }
      after.add(to)
    }
    drafts.push({ ref, record: proposed.record, values, after })
  }
  const confirmed: SavedTerm[] = []
  for (const review of proposal.reviews) {
    const key = decisionKey(review.record, review.target)
    if (!Object.hasOwn(reviews, key)) return refused('undecided_review', key)
    used.add('review ' + key)
    const draft = drafts.find(row => sameRecord(row.record, review.record))
    if (!draft) return refused('unknown_record', key)
    const answer = reviews[key]
    if (typeof answer === 'string' && !answer.trim()) return refused('undecided_review', key)
    if (answer === null) {
      if (review.required) return refused('undecided_review', key)
      continue
    }
    if (comparedWith.includes(review.target) && answer !== proposal.beside) return refused('not_compared', key)
    if (review.target.startsWith('relationship:')) {
      if (!refer(draft, review.target, answer)) return refused('unknown_decision', key)
    } else {
      if (typeof answer !== 'string' || review.target.startsWith('object:')) return refused('unknown_decision', key)
      const name = memberName(review.target)
      const chosen = review.findings.find(({ value }) => typeof value === 'string' ? value === answer : value?.join(', ') === answer)
      if (chosen?.value !== undefined) {
        draft.values[name] = chosen.value
        confirmed.push({ record: review.record, name, value: chosen.value, evidence: chosen.evidence,
          confidence: chosen.confidence, ...(chosen.derived ? { derived: true } : {}) })
      } else {
        if (review.findings.some(({ value }) => Array.isArray(value))) return refused('unknown_decision', key)
        draft.values[name] = answer
      }
    }
  }
  for (const target of sourceRevision) {
    const object = 'object:' + target.slice('property:'.length, target.lastIndexOf('.'))
    for (const draft of drafts) {
      if (draft.record.object !== object) continue
      if (Object.hasOwn(draft.values, memberName(target))) return refused('undeclared_target', decisionKey(draft.record, target))
      draft.values[memberName(target)] = proposal.revision
    }
  }
  for (const key of Object.keys(references)) if (!used.has('reference ' + key)) return refused('unknown_decision', key)
  for (const key of Object.keys(reviews)) if (!used.has('review ' + key)) return refused('unknown_decision', key)

  let added = 0
  for (const [context, { blueprint, trail }] of trails) {
    const mine = proposal.records.filter(row => row.context === context)
    const owned = (record: RecordKey) => mine.some(row => sameRecord(row.record, record))
    const handles = new Map<string, Readonly<{ ref: string }> | Readonly<{ record: string }>>()
    const handle = (value: StepValue | undefined): TrailTarget | undefined => {
      if (value === null || typeof value !== 'object' || !('ref' in value || 'record' in value)) return
      const target = 'target:' + handles.size
      handles.set(target, value)
      return { target }
    }
    // A party's name is evidence too: the record it means was chosen by a person, the name was read.
    const saved: SavedTerm[] = mine.flatMap(row => row.values
      .map(item => ({ record: row.record, name: memberName(item.target), value: item.value,
        evidence: item.evidence, confidence: item.confidence,
        ...(item.derived ? { derived: item.derived } : {}) })))
    saved.push(...confirmed.filter(term => owned(term.record)))
    const open: OpenTerm[] = proposal.reviews.filter(row => owned(row.record) && reviews[decisionKey(row.record, row.target)] === null)
      .map(row => ({ record: row.record, name: memberName(row.target), asks: row.target.startsWith('object:') ? 'record' as const : 'field' as const,
        gap: row.gap, reasons: row.reasons,
        found: row.findings.flatMap(found => found.value === undefined ? [] : [typeof found.value === 'string' ? found.value : found.value.join(', ')]) }))
    const records = trail({
      revision: proposal.revision, saved, open,
      record: record => owned(record) ? handle({ ref: refOf(record)! }) : undefined,
      linkOf: (record, relationship) => owned(record)
        ? handle(drafts.find(row => sameRecord(row.record, record))?.values[relationship]) : undefined,
    })
    const keys = new Set<string>()
    for (const record of records) {
      const path = 'trail ' + record.object + ' ' + record.key
      if (!record.object.startsWith('object:' + blueprint + '.')) return refused('foreign_target', path)
      if (keys.has(record.key)) return refused('invalid_candidate', path)
      keys.add(record.key)
      const values: Record<string, StepValue> = { ...record.values }, after = new Set<string>()
      for (const [name, link] of Object.entries(record.links)) {
        const target = handles.get(link.target)
        if (!target) return refused('unknown_record', path + ' ' + name)
        values[name] = target
        if ('ref' in target) after.add(target.ref)
      }
      drafts.push({ ref: 't' + added++, record: { object: record.object, key: record.key }, values, after })
    }
  }

  if (source) {
    const excerpt = source.excerpt
    const excerptRefBySubject = new Map<string, string>()
    if (excerpt) {
      // Group evidence drafts by the populated record they cite so each populated record gets one Library excerpt.
      const pagesBySubject = new Map<string, { subject: Draft; pages: number[] }>()
      for (const draft of drafts) {
        if (!excerpt.evidenceObjects.has(draft.record.object) || !source.links.has(draft.record.object)) continue
        const subjectValue = draft.values.subject
        const page = draft.values.page
        if (!subjectValue || typeof subjectValue !== 'object' || !('ref' in subjectValue) || typeof page !== 'number') continue
        const subject = drafts.find(row => row.ref === subjectValue.ref)
        if (!subject) continue
        const entry = pagesBySubject.get(subject.ref) ?? { subject, pages: [] }
        entry.pages.push(page)
        pagesBySubject.set(subject.ref, entry)
      }
      const labelOf = (subject: Draft): string | undefined => {
        for (const key of ['facility_name', 'title', 'metric', 'security_type', 'role', 'benchmark']) {
          const val = subject.values[key]
          if (typeof val === 'string' && val.trim()) return val.trim()
        }
        return undefined
      }
      let excerptIndex = 0
      for (const [subjectRef, { subject, pages }] of pagesBySubject) {
        const ref = 'e' + excerptIndex++
        const startPage = Math.min(...pages)
        const endPage = Math.max(...pages)
        const values: Record<string, StepValue> = {
          ...excerpt.values({ file: excerpt.file, record: subject.record, label: labelOf(subject), startPage, endPage }),
          [excerpt.parent]: { ref: SOURCE },
        }
        drafts.push({
          ref,
          record: { object: source.record.object, key: `excerpt.${subject.record.object}.${subject.record.key}` },
          values,
          after: new Set([SOURCE]),
          ids: { objectId: source.objectId, actionId: excerpt.actionId },
        })
        excerptRefBySubject.set(subjectRef, ref)
      }
    }
    for (const draft of drafts) {
      const field = source.links.get(draft.record.object)
      if (!field) continue
      if (Object.hasOwn(draft.values, field)) return refused('undeclared_target', decisionKey(draft.record, field))
      const subjectValue = draft.values.subject
      const excerptRef = excerpt?.evidenceObjects.has(draft.record.object) &&
        subjectValue && typeof subjectValue === 'object' && 'ref' in subjectValue
        ? excerptRefBySubject.get(subjectValue.ref)
        : undefined
      const linkRef = excerptRef ?? SOURCE
      draft.values[field] = { ref: linkRef }
      draft.after.add(linkRef)
    }
    drafts.unshift({ ref: SOURCE, record: source.record, values: { ...source.values }, after: new Set(),
      ids: { objectId: source.objectId, actionId: source.actionId } })
  }
  drafts.unshift(...created)

  // Save each record after the proposed records it links to.
  const ordered: typeof drafts = [], placed = new Set<string>()
  while (ordered.length < drafts.length) {
    const next = drafts.find(row => !placed.has(row.ref) && [...row.after].every(ref => placed.has(ref)))
    if (!next) return refused('link_cycle', drafts.find(row => !placed.has(row.ref))!.record.object)
    ordered.push(next)
    placed.add(next.ref)
  }
  const steps: SaveStep[] = []
  for (const draft of ordered) {
    if (draft.ids) {
      steps.push({ ref: draft.ref, ...draft.ids, values: draft.values })
      continue
    }
    const objectId = ids(draft.record.object), actionId = ids(creatingAction(draft.record.object))
    if (!objectId || !actionId) return refused('unknown_action', creatingAction(draft.record.object))
    steps.push({ ref: draft.ref, objectId, actionId, values: draft.values })
  }
  return { ok: true, value: { steps, records: Object.fromEntries(drafts.map(row => [row.ref, row.record])) } }
}
