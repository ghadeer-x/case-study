/**
 * The agreement's terms: its parties, prices, covenants and their limits, securities, letters and their changes,
 * evidence and reviews. It is the root of their aggregate, and the receiver of every command on them.
 * Rules:
 * - Release reads every term, so the caller must be able to read every object they come from.
 * - A reviewed margin corrects exactly one price, or one change of it by a letter, in the same change as the decision.
 * - A letter that contradicts its agreement is kept, and opens a review in the same change. An imported letter and a
 *   typed one meet the same rule. Release waits for that review.
 * - It holds no state: each call reads the caller's view, so one is built once and shared by every command.
 * @module
 */
import type { ActionOutcome, LinkedChange, LinkedRecord, ObjectView, Proposed, Reason, RuleScope, SuiteRecord } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import type { RecordId } from '@a27/ontology-sdk/values'
import { citesAnotherCovenant, contradictions, letterPredates, type Contradiction } from '#domain/contract'
import { refuse } from '#domain/refusal'
import { marginCorrection } from '#domain/terms'
import { murabahaFacilities, releaseAgreement, type AgreementFacts } from '#policies/agreement_release'
import { demoMurabahaResolution } from '#policies/demo_shariah_committee'
import { hiddenTerms } from '#policies/hidden_terms'
import { decide } from '#policies/policy'
import { borrowerNotLender } from '#application/aggregates/agreement/rules/borrower_not_lender'
import { partiesInReview } from '#application/aggregates/agreement/rules/parties_in_review'

const denied = { ok: false, error: 'denied' } as const
const invalid = { ok: false, error: 'invalid' } as const
const done = { ok: true, value: undefined } as const
const unchanged = { ok: true, value: {} } as const

type Links = { agreement?: RecordId<'facilities.agreement'> | null }

/** Why release refuses when a price or a review is linked to two facilities: it belongs to neither. */
const unclearFacility = {
  key: 'unclear_facility',
  label: { en: 'A price or a review does not point to one clear facility', ar: 'سعر أو مراجعة لا يشيران إلى تسهيل واحد واضح' },
} as const satisfies Reason

/** Hydrate complete release facts for one exact agreement. */
function releaseFacts(view: ObjectView, { id, values }: SuiteRecord<'facilities.agreement'>): Result<AgreementFacts> {
  if (!view.covers(releaseAgreement.reads)) return refuse(hiddenTerms)
  const own = (row: { links: Links }) => row.links.agreement === id
  const parties = view.all('facilities.agreement_party').filter(row => own(row) && row.state !== 'withdrawn').map(row => ({
    agreement: id, party: row.links.party, role: row.values.role,
  }))
  const reviews = view.all('facilities.review_item').filter(own)
  const pricing = view.all('facilities.pricing_term').filter(own)
  const changedMargins = view.all('facilities.term_change').filter(row => row.values.changed_term === 'margin').flatMap(row => {
    const letter = view.one('facilities.amendment', row.links.amendment)
    return letter && own(letter) ? [{ id: row.id, agreement: id, amendment: letter.id, document_revision: letter.values.document_revision ?? '',
      margin_bps: row.values.margin_bps ?? '' }] : []
  })
  // A term or review linked to two facilities belongs to neither, so nothing about it can be confirmed.
  if ([...reviews, ...pricing].some(row => row.links.facility === undefined)) {
    return refuse(view.complete('facilities.facility') ? unclearFacility : hiddenTerms)
  }
  return { ok: true, value: {
    agreement: { id, document_revision: values.document_revision ?? '' },
    parties,
    reviews: reviews.map(row => ({ ...row.values, agreement: id, state: row.state ?? '', field: row.values.field ?? '',
      subject: row.links.subject, evidence: row.links.evidence })),
    evidence: view.all('facilities.term_evidence').filter(own).map(({ id: evidence, links: { amendment, subject }, values: { document_revision = '',
      field = '', value = '', quote = '', page = NaN, start_offset = NaN, end_offset = NaN } }) =>
      ({ id: evidence, agreement: id, amendment, subject, document_revision, field, value, quote, page, start_offset, end_offset })),
    facilities: view.all('facilities.facility').filter(own).map(row =>
      ({ id: row.id, agreement: id, benchmark: row.values.benchmark, financing_form: row.values.financing_form })),
    pricing: pricing.map(({ id: term, values: { margin_bps = '', benchmark, rate_type }, links }) =>
      ({ id: term, agreement: id, facility: links.facility, margin_bps, benchmark, rate_type })),
    changedMargins,
  } }
}

/** A decision on a letter's margin corrects the letter's change: the one the review is about. The agreement's own price stays as signed. */
function changedMargin(view: ObjectView, amendment: RecordId<'facilities.amendment'>, { links }: SuiteRecord<'facilities.review_item'>,
  decision: Pick<Proposed<'facilities.review_item'>, 'values' | 'links'>): Result<ActionOutcome<'facilities.review_item'>> {
  const change = view.one('facilities.term_change', links.subject as RecordId<'facilities.term_change'> | null | undefined)
  if (!change || change.links.amendment !== amendment || change.values.changed_term !== 'margin') return invalid
  const proposal = marginCorrection(change.values.margin_bps, links.evidence, { ...decision.values, ...decision.links })
  if (!proposal.ok) return invalid
  if (!proposal.value) return unchanged
  const { after, evidence } = proposal.value
  const effect: LinkedChange = { object: 'facilities.term_change', id: change.id, action: 'correct_changed_margin',
    values: { margin_bps: after }, evidence }
  return { ok: true, value: { effect } }
}

/** Keep the letter and ask a person. The agreement cannot be released while the question is open. */
function flagged<K extends 'facilities.covenant_limit' | 'facilities.amendment'>(
  reason: Contradiction | undefined, agreement: string | null | undefined, value: string | undefined,
  facility?: string | null,
): Result<ActionOutcome<K>> {
  if (!reason) return unchanged
  if (!agreement) return invalid
  const issue = contradictions[reason].en
  // The record in question is being saved in this change, so the review names no subject or field. Its issue says what it is.
  const effect: LinkedRecord = { object: 'facilities.review_item', creates: true, action: 'flag_contradiction',
    values: { title: issue, issue, agreement, ...(facility && { facility }), ...(value && { found_value: value }) } }
  return { ok: true, value: { effect } }
}

export class AgreementTerms {
  /** Keep the demo resolution with the signed revision and only the facilities it covers. */
  release(view: ObjectView, current: SuiteRecord<'facilities.agreement'> | undefined): Result<ActionOutcome<'facilities.agreement'>> {
    const facts = current ? releaseFacts(view, current) : invalid
    if (!facts.ok) return facts
    const decision = decide(releaseAgreement, facts.value)
    if (!decision.ok) return decision
    const facilities = murabahaFacilities(facts.value).map(row => row.id)
    if (!facilities.length) return { ok: true, value: { values: { shariah_resolution: null } } }
    return { ok: true, value: {
      values: { shariah_resolution: demoMurabahaResolution.id },
      evidence: { shariah_resolution: demoMurabahaResolution, document_revision: facts.value.agreement.document_revision, facilities },
    } }
  }

  /** A party already named changes only while its agreement is in review. */
  partiesOpen({ view, current }: RuleScope<'facilities.agreement_party'>): Result<void> {
    if (!current) return invalid
    const state = view.one('facilities.agreement', current.links.agreement)?.state ?? undefined
    const open = partiesInReview.holds(state)
    return open === undefined ? invalid : open ? done : refuse(partiesInReview)
  }

  /** Names or corrects a party, never as the borrower and a lender of the same agreement at once. */
  name({ view, current }: RuleScope<'facilities.agreement_party'>,
    { values, links }: Proposed<'facilities.agreement_party'>): Result<ActionOutcome<'facilities.agreement_party'>> {
    if (!view.complete('facilities.agreement_party', ['role'])) return denied
    const agreement = links.agreement ?? current?.links.agreement
    const party = links.party ?? current?.links.party
    const role = values.role ?? current?.values.role
    const side = role === 'beneficiary' ? 'financier' : role === 'financier' ? 'beneficiary' : undefined
    const opposite = !!side && !!agreement && !!party && view.all('facilities.agreement_party').some(row => row.id !== current?.id &&
      row.state !== 'withdrawn' && row.links.agreement === agreement && row.links.party === party && row.values.role === side)
    return borrowerNotLender.holds({ opposite }) ? unchanged : refuse(borrowerNotLender)
  }

  /** A limit whose clause cites another covenant is kept, and opens a review. */
  limit(view: ObjectView, { values, links }: Proposed<'facilities.covenant_limit'>): Result<ActionOutcome<'facilities.covenant_limit'>> {
    if (!links.amendment) return unchanged
    const covenant = view.one('facilities.covenant', links.covenant)
    const letter = view.one('facilities.amendment', links.amendment)
    if (!covenant || !letter) return denied
    // Without every covenant the clause could look unused. The rule never passes over what it cannot see.
    if (!view.complete('facilities.covenant', ['clause', 'metric'])) return denied
    const { agreement, facility } = covenant.links
    const covenants = view.all('facilities.covenant').filter(row => row.links.agreement === agreement)
      .map(({ values: { metric = '', clause } }) => ({ metric, clause }))
    const cited = values.clause ? [values.clause] : letter.values.clauses ?? []
    return flagged(citesAnotherCovenant(cited, { metric: covenant.values.metric ?? '', clause: covenant.values.clause }, covenants),
      agreement, values.threshold, facility)
  }

  /** A letter dated before its agreement is kept, and opens a review. */
  letter(view: ObjectView, { values, links }: Proposed<'facilities.amendment'>): Result<ActionOutcome<'facilities.amendment'>> {
    const agreement = view.one('facilities.agreement', links.agreement)
    if (!agreement || agreement.values.agreement_date === undefined) return denied
    return flagged(letterPredates(values.letter_date, agreement.values.agreement_date),
      links.agreement, values.letter_date)
  }

  /** The decision has passed the evidence and lifecycle checks in the same change. It corrects the price the review links to. */
  resolve({ view, current }: RuleScope<'facilities.review_item'>,
    { values, links }: Proposed<'facilities.review_item'>): Result<ActionOutcome<'facilities.review_item'>> {
    if (current?.values.field !== 'margin_bps') return unchanged
    const amendment = view.one('facilities.term_evidence', links.evidence)?.links.amendment
    if (amendment) return changedMargin(view, amendment, current, { values, links })
    const term = view.one('facilities.pricing_term', current.links.subject as RecordId<'facilities.pricing_term'> | null | undefined)
    if (!term || term.links.agreement !== current.links.agreement) return invalid
    const proposal = marginCorrection(term.values.margin_bps, current.links.evidence, { ...values, ...links })
    if (!proposal.ok) return invalid
    if (!proposal.value) return unchanged
    const { after, evidence } = proposal.value
    const effect: LinkedChange = { object: 'facilities.pricing_term', id: term.id, action: 'apply_reviewed_margin',
      values: { margin_bps: after }, evidence }
    return { ok: true, value: { effect } }
  }
}

export const agreementTerms = new AgreementTerms()
