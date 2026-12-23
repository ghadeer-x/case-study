/**
 * Releasing an agreement after its terms are read, evidenced and reviewed.
 * Rules:
 * Every margin must match a closed review and a passage quoted from the document that sets it: the signed agreement, or
 * the letter that changes it.
 * Each Murabaha facility needs a profit rate. A facility's own prices take precedence over agreement prices.
 * The caller supplies all records for one agreement. A record from another agreement never counts.
 * @module
 */
import { suite } from '@a27/ontology-sdk/suite'
import { compareDecimals, isDecimal } from '@a27/ontology-sdk/values'
import { demoMurabahaResolution } from '#policies/demo_shariah_committee'
import { definePolicy } from '#policies/policy'

export type AgreementFacts = Readonly<{
  agreement: { id: string, document_revision: string }
  parties: readonly { agreement: string, party?: string | null, role?: string | null }[]
  /** `subject` is the record the passage supports. */
  evidence: readonly { id: string, agreement: string, amendment?: string | null, subject?: string | null, document_revision: string,
    field: string, value: string,
    quote: string, page: number, start_offset: number, end_offset: number }[]
  reviews: readonly { agreement: string, subject?: string | null, evidence?: string | null, field: string, state: string,
    decision?: string | null, decided_value?: string | null, reviewer?: string | null, reason?: string | null }[]
  facilities: readonly { id: string, agreement: string, financing_form?: 'murabaha' | null, benchmark?: string | null }[]
  pricing: readonly { id: string, agreement: string, facility?: string | null, rate_type: 'interest' | 'profit_rate' | undefined,
    margin_bps: string, benchmark?: string | null }[]
  /** Margins set by a letter, with the letter's own document revision. `id` is the letter's change. */
  changedMargins: readonly { id: string, agreement: string, amendment: string, document_revision: string, margin_bps: string }[]
}>

function text(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim()
}

function decided(review: AgreementFacts['reviews'][number]) {
  return review.state === 'closed' && (review.decision === 'accept' || review.decision === 'correct') &&
    text(review.reviewer) && text(review.reason) && text(review.decided_value)
}

function sameDecimal(a: string, b: string) {
  return isDecimal(a) && isDecimal(b) && compareDecimals(a, b) === 0
}

function verified({ agreement, evidence, reviews, pricing, changedMargins }: AgreementFacts) {
  if (!text(agreement.document_revision) || !pricing.length) return false
  const margins = [...pricing.map(term => ({ ...term, amendment: null, document_revision: agreement.document_revision })), ...changedMargins]
  return margins.every(term => text(term.document_revision) && reviews.some(review => {
    if (term.agreement !== agreement.id || review.agreement !== agreement.id || !decided(review) ||
      review.subject !== term.id || review.field !== 'margin_bps' ||
      !sameDecimal(review.decided_value!, term.margin_bps) ||
      !text(review.evidence)) return false
    const matches = evidence.filter(item => item.id === review.evidence)
    const source = matches[0]
    return matches.length === 1 && source.agreement === agreement.id && source.subject === term.id &&
      source.document_revision === term.document_revision &&
      (source.amendment ?? null) === term.amendment &&
      source.field === review.field && sameDecimal(source.value, review.decided_value!) && text(source.quote) &&
      Number.isSafeInteger(source.page) && source.page >= 1 && Number.isSafeInteger(source.start_offset) &&
      Number.isSafeInteger(source.end_offset) && source.start_offset >= 0 && source.end_offset > source.start_offset
  }))
}

/** The facilities a price covers: the one it names, or every facility without a price of its own. */
function covered({ agreement, facilities, pricing }: AgreementFacts, term: AgreementFacts['pricing'][number]) {
  return facilities.filter(row => row.agreement === agreement.id &&
    (term.facility == null ? !pricing.some(other => other.facility === row.id) : row.id === term.facility))
}

/** The scope of the demo resolution on a mixed agreement. */
export function murabahaFacilities({ agreement, facilities }: AgreementFacts) {
  return facilities.filter(row => row.agreement === agreement.id && row.financing_form === demoMurabahaResolution.financing_form)
}

/** A profit rate needs an identified Murabaha facility. Every price applying to it must be a profit rate. */
function murabahaPricing(facts: AgreementFacts) {
  const unpriced = new Set(murabahaFacilities(facts).map(row => row.id))
  for (const term of facts.pricing) {
    if (term.agreement !== facts.agreement.id) return false
    const facilities = covered(facts, term)
    if (term.rate_type === 'interest') {
      if (facilities.some(row => row.financing_form != null)) return false
    } else {
      if (term.rate_type !== demoMurabahaResolution.rate_type || !facilities.length) return false
      for (const row of facilities) {
        if (row.financing_form !== demoMurabahaResolution.financing_form) return false
        unpriced.delete(row.id)
      }
    }
  }
  return unpriced.size === 0
}

/** A price has its own reference rate, or each facility it covers has one. */
function rated(facts: AgreementFacts, term: AgreementFacts['pricing'][number]) {
  if (text(term.benchmark)) return true
  const facilities = covered(facts, term)
  return facilities.length > 0 && facilities.every(row => text(row.benchmark))
}

/** A rate is stated once: on the price, or on each facility it covers, never on both. */
function oneRate(facts: AgreementFacts) {
  return facts.pricing.every(term => !text(term.benchmark) || !covered(facts, term).some(row => text(row.benchmark)))
}

/** An agreement needs at least one beneficiary and one financier, and no organization on both sides. */
function validParties({ agreement, parties }: AgreementFacts) {
  const beneficiaries = new Set<string>(), financiers = new Set<string>()
  for (const row of parties) {
    if (row.agreement !== agreement.id || !text(row.party)) continue
    if (row.role === 'beneficiary') beneficiaries.add(row.party)
    if (row.role === 'financier') financiers.add(row.party)
  }
  return beneficiaries.size > 0 && financiers.size > 0 && ![...beneficiaries].some(id => financiers.has(id))
}

export const releaseAgreement = definePolicy<AgreementFacts>({
  key: 'terms.release_agreement', version: 8,
  action: suite.facilities.agreement.actions.mark_ready,
  regulatory: {
    authority: 'SignedAgreement',
    article_ref: 'Facility Agreement Release & Shariah Standing Resolution',
    policy_version: '2026.1',
    effective_date: '2026-02-01',
    simulation: true,
  },
  calculates: { en: 'Demo Shariah resolution for Murabaha', ar: 'القرار الشرعي التجريبي للمرابحة' },
  requires: [
    { key: 'parties_named', label: { en: 'Beneficiary and financier recorded', ar: 'تسجيل المستفيد والمموّل' },
      passes: validParties,
      refusal: {
        en: 'Record at least one beneficiary and one financier, and never the same organization in both roles',
        ar: 'يلزم تسجيل مستفيد واحد ومموّل واحد على الأقل، وألا تكون الجهة نفسها في الدورين معاً',
      } },
    { key: 'evidence_verified', label: { en: 'Evidence verified', ar: 'التحقّق من الأدلة' },
      after: suite.facilities.term_evidence.actions.add_term_evidence, passes: verified,
      refusal: { en: 'Every margin needs a closed review that quotes the document that sets it',
        ar: 'يحتاج كل هامش إلى مراجعة مغلقة تقتبس المستند الذي يحدده' } },
    { key: 'no_outstanding_reviews', label: { en: 'No outstanding reviews', ar: 'انتهاء جميع المراجعات' },
      after: suite.facilities.review_item.actions.resolve_review,
      refusal: { en: 'Close every review of this agreement. It needs at least one', ar: 'أغلق كل مراجعات هذه الاتفاقية. يلزم وجود مراجعة واحدة على الأقل' },
      passes: ({ agreement, reviews }) => reviews.length > 0 &&
        reviews.every(review => review.agreement === agreement.id && decided(review)) },
    { key: 'required_terms_complete', label: { en: 'Required terms complete', ar: 'اكتمال الشروط المطلوبة' },
      refusal: { en: 'Every price needs a margin and a reference rate', ar: 'يحتاج كل سعر إلى هامش وسعر مرجعي' },
      passes: facts => facts.pricing.length > 0 && facts.pricing.every(term =>
        term.agreement === facts.agreement.id && rated(facts, term) && text(term.margin_bps) && isDecimal(term.margin_bps) && compareDecimals(term.margin_bps, '0') >= 0) },
    { key: 'one_reference_rate', label: { en: 'One reference rate for each price', ar: 'سعر مرجعي واحد لكل سعر' },
      refusal: {
        en: 'A reference rate is stated on the price or on each facility it covers, never on both',
        ar: 'يُذكر السعر المرجعي في السعر نفسه أو في كل تسهيل يشمله، لا في الاثنين معاً',
      },
      passes: oneRate },
    { key: 'murabaha_pricing', label: { en: 'Murabaha pricing', ar: 'تسعير المرابحة' },
      refusal: {
        en: 'Each Murabaha facility needs a profit rate and cannot bear interest. This demo supports profit rates only for Murabaha.',
        ar: 'يلزم لكل تسهيل مرابحة معدّل ربح دون فائدة. ويقتصر معدّل الربح في هذا العرض التجريبي على المرابحة.',
      },
      passes: murabahaPricing },
  ],
  reads: {
    'facilities.agreement': ['document_revision', 'state'],
    'facilities.agreement_party': ['agreement', 'party', 'role', 'state'],
    'facilities.facility': ['agreement', 'benchmark', 'financing_form'],
    'facilities.pricing_term': ['agreement', 'facility', 'margin_bps', 'benchmark', 'rate_type'],
    'facilities.amendment': ['agreement', 'document_revision'],
    'facilities.term_change': ['amendment', 'pricing_term', 'changed_term', 'margin_bps'],
    'facilities.term_evidence': ['agreement', 'amendment', 'subject', 'document_revision', 'field', 'value', 'quote', 'page', 'start_offset', 'end_offset'],
    'facilities.review_item': ['agreement', 'subject', 'facility', 'evidence', 'field', 'state', 'decision', 'decided_value', 'reviewer', 'reason'],
  },
})
