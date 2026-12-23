/**
 * Covenant tests: the receiver of every command on a test. A test binds the released terms, a certificate and an
 * observation, and moves from provisional to final, then cleared or reviewed.
 * Rules:
 * - It reads the agreement's released terms and the limit in force, and changes neither.
 * - A partial set of limits could hide the governing letter, so it needs the complete authorized input.
 * - It holds no state: each call reads the caller's view, so one is built once and shared by every command.
 * @module
 */
import type { ObjectView, Proposed, RuleScope } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { validDay } from '@a27/ontology-sdk/values'
import { assessRatio } from '#domain/covenants'
import { refuse } from '#domain/refusal'
import { finalizeTest, reviewTest, type AssessedTest } from '#policies/covenant_test'
import { hiddenTerms, unreadable } from '#policies/hidden_terms'
import { decide, type CreditPolicy } from '#policies/policy'
import { because } from '#policies/reasons'
import { limitInForce } from '#application/queries/covenant_limits'
import { ratioOnly } from '#application/aggregates/covenant_test/rules/ratio_only'
import { readableRatio } from '#application/aggregates/covenant_test/rules/readable_ratio'
import { restsOnCertificate } from '#application/aggregates/covenant_test/rules/rests_on_certificate'
import { termsUnchanged } from '#application/aggregates/covenant_test/rules/terms_unchanged'

type Test = Proposed<'covenant_monitoring.covenant_test'>

const invalid = { ok: false, error: 'invalid' } as const
const done = { ok: true, value: undefined } as const
const certificateReads = { 'covenant_monitoring.compliance_certificate': ['period_end', 'document_revision'] }

export type ReleasedTerms = Readonly<{
  /** Signed certificates the test may rest on, with their period and revision. */ certificates: ReadonlyMap<string, string>
  assess(test: Test): Result<Readonly<{ outcome: 'compliant' | 'exception'; provisional: false; applied_limit: string }>>
}>

/** The covenant a test measures. */
const testedCovenant = (view: ObjectView, { links }: Pick<Test, 'links'>) => view.one('facilities.covenant', links.tested_covenant)

export class CovenantTests {
  /** Only a ratio covenant can be tested today. */
  ratio(view: ObjectView, test: Pick<Test, 'links'>): Result<void> {
    const covenant = testedCovenant(view, test)
    if (!covenant?.values.metric) return because('incomplete_terms')
    return ratioOnly.holds(covenant.values.metric) ? done : refuse(ratioOnly)
  }

  /** The released terms a test is measured against, and the certificates it may rest on. */
  released(view: ObjectView, test: Test): Result<ReleasedTerms> {
    if (!view.covers(finalizeTest.reads)) return refuse(hiddenTerms)
    const day = test.values.test_date
    if (!day || !validDay(day)) return invalid
    const ratio = this.ratio(view, test)
    if (!ratio.ok) return ratio
    const covenant = testedCovenant(view, test)
    if (!covenant) return because('incomplete_terms')
    const { operator } = covenant.values
    const found = limitInForce(view, covenant, day)
    if (!found.ok) return because(found.error)
    const { agreement, limit } = found
    if (!operator || !assessRatio(limit.threshold, operator, limit.threshold)) return because('incomplete_terms')
    const certificates = new Map<string, string>()
    for (const { id, values, links } of view.all('covenant_monitoring.compliance_certificate')) {
      const { period_end: end, document_revision } = values
      if (links.certificate_agreement === agreement.id && document_revision && end && validDay(end) && end <= day) {
        certificates.set(id, end + ' · ' + document_revision)
      }
    }
    // "None recorded" is only known to someone who can see them all.
    if (!restsOnCertificate.holds({ certificates })) return unreadable(view, certificateReads, restsOnCertificate)
    return { ok: true, value: {
      certificates,
      assess({ values, links }) {
        if (!restsOnCertificate.holds({ certificates, named: links.certificate })) return refuse(restsOnCertificate)
        if (!values.locator || !values.assessment_reason) return invalid
        const outcome = assessRatio(values.observed_ratio ?? '', operator, limit.threshold)
        return outcome ? { ok: true, value: { outcome, provisional: false, applied_limit: limit.id } } : refuse(readableRatio)
      },
    } }
  }

  /**
   * The terms in force for a final result that no longer matches them: its limit, its outcome or its certificate changed.
   * Anything else has nothing to finalize again.
   */
  outdated(view: ObjectView, current: Test): Result<ReleasedTerms> {
    if (current.values.provisional !== false) return invalid
    const terms = this.released(view, current)
    if (!terms.ok) return terms
    const measured = terms.value.assess(current)
    if (measured.ok && measured.value.outcome === current.values.outcome &&
      measured.value.applied_limit === current.links.applied_limit) return invalid
    return terms
  }

  /** The recorded measurement still matches the released terms, before it is cleared or reviewed. */
  confirmed(policy: CreditPolicy<AssessedTest>,
    { view, current }: RuleScope<'covenant_monitoring.covenant_test'>): Result<void> {
    if (!current) return invalid
    // Until somebody finalizes it there is no result, so its limit has nothing to say yet.
    if (current.values.provisional !== false) return decide(reviewTest, current.values)
    const terms = this.released(view, current)
    if (!terms.ok) return terms
    const measured = terms.value.assess(current)
    const matches = measured.ok && measured.value.outcome === current.values.outcome &&
      measured.value.applied_limit === current.links.applied_limit
    if (!termsUnchanged.holds(matches)) return refuse(termsUnchanged)
    return decide(policy, current.values)
  }
}

export const covenantTests = new CovenantTests()
