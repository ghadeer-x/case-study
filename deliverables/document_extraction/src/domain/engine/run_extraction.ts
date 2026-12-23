/**
 * Run the usable contexts over one document and produce a proposal: extractors clause by clause, then each
 * context's resolvers in order, then what the blueprint still needs, then the review policy.
 *
 * Rules:
 * - The engine stamps every candidate with its context, rule key and version. A rule cannot claim to be another.
 * - A candidate is rejected, visibly, when its target is not declared by its rule, its record is not the target's
 *   object, a link points outside the context's blueprint, its reason is not one the context declares, or its quote does not match
 *   the page. A resolver's new
 *   candidates face the same checks, so it cannot invent a quote. (contracts/resolver.ts)
 * - A resolver returns only what it adds or withdraws, so a candidate it does not mention cannot be lost.
 * - A rule that throws loses only its own output. The failure is reported and the other rules still run.
 * - A context runs only for the document kinds it reads, and only with a lexicon in the document's language.
 * - Extractors read leaf clauses only. A parent's text repeats its parts, so reading it too would find every
 *   term twice. A rule reaches the parent through `input.clause`. (clauses/clause_tree.ts)
 * @module
 */
import { extractionError as failure } from '#domain/extraction_errors'
import type { ReadBeside } from '#domain/contracts/known_record'
import type { BoundContext } from '#domain/contracts/bind_context'
import type { Candidate } from '#domain/contracts/candidate'
import type { Clause } from '#domain/contracts/clause'
import type { ExtractorInput } from '#domain/contracts/extractor'
import type { Resolution } from '#domain/contracts/resolver'
import { parseTarget } from '#domain/contracts/validate_context'
import type { Proposal, Provenance, Rejection, Stamped } from '#domain/engine/proposal'
import { applyReviewPolicy } from '#domain/engine/review_policy'
import { unmetRequirements } from '#domain/engine/requirements'
import type { DocumentText } from '#domain/text/document_text'
import { attachments, includes } from '#domain/text/attachments'
import { verifySpan } from '#domain/text/span'
import type { AppError } from '@a27/core/primitives'

export type ExtractionRequest = Readonly<{
  document: DocumentText
  documentKind: string
  clauses: readonly Clause[]
  contexts: readonly BoundContext[]
  /** The saved record the document refers to, with its related records. */ beside?: ReadBeside
  /** Contexts that read this kind but are unavailable to the person, with the reason. */
  unavailable?: readonly Readonly<{ context: string; error: AppError }>[]
}>

/** Why a candidate breaks its rule's contract, or nothing when it keeps it. */
function breach(candidate: Candidate, targets: readonly string[], bound: BoundContext, document: DocumentText) {
  if (!targets.includes(candidate.target)) return 'undeclared_target'
  const parts = parseTarget(candidate.target)
  // A gap may ask for a whole record, such as a covenant no rule could read. It hangs on the record that needs it.
  const owner = parts?.kind === 'object' && candidate.kind === 'gap' ? bound.ids.has(candidate.record.object)
    : !!parts && candidate.record.object === `object:${parts.blueprint}.${parts.object}`
  if (!parts || !owner || !candidate.record.key.trim()) {
    return 'wrong_record'
  }
  if (candidate.kind === 'value') {
    const empty = typeof candidate.value === 'string' ? !candidate.value.trim() : !candidate.value.length
    if (parts.kind === 'object' || empty) return 'invalid_candidate'
  }
  if (candidate.kind === 'link') {
    if (parts.kind !== 'relationship') return 'invalid_candidate'
    if (!bound.ids.has(candidate.to.object) || !candidate.to.key.trim()) return 'wrong_record'
  }
  if (candidate.kind !== 'gap' && !(candidate.confidence >= 0 && candidate.confidence <= 1)) return 'invalid_candidate'
  if (candidate.kind === 'gap' && candidate.reason && !Object.hasOwn(bound.context.reading.reasons ?? {}, candidate.reason)) return 'invalid_candidate'
  const { evidence } = candidate
  if (evidence ? !verifySpan(document, evidence).ok : candidate.kind !== 'gap') return 'invalid_span'
}

export function runExtraction(request: ExtractionRequest): Proposal {
  const { document, documentKind, clauses } = request
  const byId = new Map(clauses.map(clause => [clause.id, clause]))
  const parents = new Set(clauses.flatMap(clause => clause.parent ? [clause.parent] : []))
  const leaves = clauses.filter(clause => !parents.has(clause.id))
  const stamped: Stamped[] = [], rejected: Rejection[] = [], withdrawn: Proposal['withdrawn'][number][] = []
  const skipped = [...(request.unavailable ?? [])]
  const attached = attachments(document)

  for (const bound of request.contexts) {
    const { context } = bound, { reading } = context
    if (!reading.documents.some(kind => kind.key === documentKind)) continue
    const lexicon = reading.lexicon[document.language]
    if (!lexicon) { skipped.push({ context: context.key, error: failure('unsupported_language') }); continue }
    const input: ExtractorInput = { lexicon, clause: id => byId.get(id), attached: reference => includes(attached, reference) }
    const own: Stamped[] = []

    const accept = (candidate: Candidate, targets: readonly string[], provenance: Provenance, clause?: string) => {
      const code = breach(candidate, targets, bound, document)
      if (code) rejected.push({ provenance, error: failure(code), target: candidate.target, ...(clause ? { clause } : {}) })
      else own.push({ candidate, provenance, ...(clause ? { clause } : {}) })
    }

    for (const extractor of reading.extractors) {
      if (extractor.documents && !extractor.documents.includes(documentKind)) continue
      const provenance: Provenance = { context: context.key, rule: `${extractor.key}@${extractor.version}`, stage: 'extractor' }
      for (const clause of leaves) {
        let output: readonly Candidate[]
        try { output = extractor.run(clause, input) } catch (cause) {
          rejected.push({ provenance, error: failure('rule_failed', undefined, cause), clause: clause.id })
          continue
        }
        for (const candidate of output) accept(candidate, extractor.targets, provenance, clause.id)
      }
    }

    for (const resolver of reading.resolvers) {
      const provenance: Provenance = { context: context.key, rule: `${resolver.key}@${resolver.version}`, stage: 'resolver' }
      let output: Resolution
      try { output = resolver.run(own.map(row => row.candidate), request.beside?.known ?? [], { document, documentKind }) } catch (cause) {
        rejected.push({ provenance, error: failure('rule_failed', undefined, cause) })
        continue
      }
      for (const candidate of output.withdraw ?? []) {
        const at = own.findIndex(row => row.candidate === candidate)
        if (at < 0) { rejected.push({ provenance, error: failure('invalid_candidate'), target: candidate.target }); continue }
        const [row] = own.splice(at, 1)
        withdrawn.push({ provenance: row.provenance, by: provenance, target: row.candidate.target })
      }
      for (const candidate of output.add ?? []) accept(candidate, resolver.targets, provenance)
    }
    stamped.push(...own, ...unmetRequirements(own, bound))
  }

  const required = new Set(request.contexts.flatMap(bound => Object.values(bound.required).flat()))
  const { records, reviews } = applyReviewPolicy(stamped, required)
  return { revision: document.revision, documentKind, ...(request.beside ? { beside: request.beside.record } : {}), records, reviews, rejected, withdrawn, skipped }
}
