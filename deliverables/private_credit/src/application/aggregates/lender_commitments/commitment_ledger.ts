/**
 * Syndication & lender commitment aggregate: initial financier share allocation and bilateral commitment transfers.
 * Holds no state; reads the caller's view per call.
 * @module
 */
import { evaluateRules, type RuleVersion } from '@a27/business-rules'
import type { ActionOutcome, ObjectView, Proposed, SuiteRecord } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { isCurrencyCode } from '@a27/ontology-sdk/values'
import { allocationStatus } from '#domain/calculations'
import { refuse } from '#domain/refusal'
import { amountWords } from '#domain/rules/amount_above_zero'
import { hiddenTerms } from '#policies/hidden_terms'
import { decide } from '#policies/policy'
import { allocateCommitment } from '#policies/servicing/allocate_commitment'
import { incompleteLedger } from '#policies/servicing/ledger_reads'
import { transferCommitment } from '#policies/servicing/transfer_commitment'
import { agreementState, hydrateTransferLedgers } from '#application/queries/ledgers'
import { agreementOf } from '#application/aggregates/agreement/rules/same_agreement'
import { facilityCurrency } from '#application/aggregates/agreement/rules/facility_currency'
import { transferRuleContract, type TransferRuleResolver } from '#application/aggregates/lender_commitments/transfer_rules'
import { allocationFits } from '#application/aggregates/lender_commitments/rules/allocation_fits'
import { allocationWhole } from '#application/aggregates/lender_commitments/rules/allocation_whole'
import { commitmentKnown } from '#application/aggregates/lender_commitments/rules/commitment_known'
import { notYetAllocated } from '#application/aggregates/lender_commitments/rules/not_yet_allocated'
import { sameStart } from '#application/aggregates/lender_commitments/rules/same_start'
import { transferCovered } from '#application/aggregates/lender_commitments/rules/transfer_covered'
import { twoLenders } from '#application/aggregates/lender_commitments/rules/two_lenders'
import { dated, withinTerm } from '#application/aggregates/lender_commitments/rules/within_term'

const invalid = { ok: false, error: 'invalid' } as const
const done = { ok: true, value: undefined } as const
const unchanged = { ok: true, value: {} } as const

/** Whether the financier party holds the financier role, not withdrawn, on the facility's own agreement. */
function namedFinancier(view: ObjectView, share: SuiteRecord<'facilities.agreement_party'>, agreement: string | null | undefined) {
  return !!agreement && agreementOf(view, share.id) === agreement && share.values.role === 'financier' && share.state !== 'withdrawn'
}

export class CommitmentLedgers {
  /**
   * The first allocation of a facility to its financiers. `batch` holds the facilities still awaiting the rest of their
   * first allocation in this change.
   */
  allocate(view: ObjectView, proposed: Proposed<'lender_commitments.lender_commitment'>, batch?: Set<string>):
    Result<ActionOutcome<'lender_commitments.lender_commitment'>> {
    if (!view.covers(allocateCommitment.reads)) return refuse(hiddenTerms)
    const ledgers = hydrateTransferLedgers(view)
    if (!ledgers.ok) return refuse(incompleteLedger)
    const line = ledgers.value.find(item => item.facility === proposed.links.commitment_facility)
    const share = view.one('facilities.agreement_party', proposed.links.commitment_lender)
    const lender = share?.links.party
    if (!line || !share || !lender) return invalid
    if (!notYetAllocated.holds({ line, batch })) return refuse(notYetAllocated)
    const released = decide(allocateCommitment, {
      agreement: agreementState(view, line.record),
      facility: line.record.state ?? undefined,
      namedLender: namedFinancier(view, share, line.record.links.agreement),
    })
    if (!released.ok) return released
    if (!facilityCurrency.holds({ entry: proposed.values.currency, facility: line.currency })) return refuse(facilityCurrency)
    const entry = dated(view, line, proposed)
    if (!entry) return refuse(withinTerm)
    const day = entry.effective_date
    if (!sameStart.holds({ line, day })) return refuse(sameStart)
    if (!commitmentKnown.holds({ line, day })) return refuse(commitmentKnown)
    const status = allocationStatus({
      ...line,
      capacity: line.capacityFrom(day)!,
      commitments: [...line.commitments, { ...entry, lender, commitment_facility: line.facility }],
    })
    if (!allocationFits.holds(status)) return refuse(allocationFits)
    if (status === 'invalid') return refuse({ key: 'invalid_amount', label: amountWords })
    if (!allocationWhole.holds({ status, batching: !!batch })) return refuse(allocationWhole)
    if (status === 'partial') batch?.add(line.facility)
    else batch?.delete(line.facility)
    return unchanged
  }

  /** The commitments a transfer may name: those of a released, active facility with at least two financiers. */
  transferable(view: ObjectView): Map<string, string> | undefined {
    const lines = hydrateTransferLedgers(view)
    if (!lines.ok) return
    const choices = new Map<string, string>()
    for (const line of lines.value) {
      if (agreementState(view, line.record) !== 'ready' || line.record.state !== 'active') continue
      if (new Set(line.commitments.map(row => row.lender)).size < 2) continue
      for (const row of line.commitments) {
        const lender = view.title(row.lender)
        if (lender) choices.set(row.id, lender + ' · ' + line.record.title)
      }
    }
    return choices
  }

  /** Whether any share can move now. */
  transfers(view: ObjectView): Result<void> {
    const choices = this.transferable(view)
    if (!choices) return refuse(incompleteLedger)
    return twoLenders.holds(choices) ? done : refuse(twoLenders)
  }

  /** A transfer of part of a share, covered on its day, which leaves every later transfer funded. */
  transfer(
    view: ObjectView,
    proposed: Proposed<'lender_commitments.commitment_transfer'>,
    rules?: Readonly<{ enabled: boolean; canRead: boolean; resolver: TransferRuleResolver }>,
  ): Result<ActionOutcome<'lender_commitments.commitment_transfer'>> {
    const source = view.one('lender_commitments.lender_commitment', proposed.links.source_commitment)
    const facility = view.one('facilities.facility', source?.links.commitment_facility)
    const released = decide(transferCommitment, { agreement: agreementState(view, facility), facility: facility?.state ?? undefined })
    if (!released.ok) return released
    const ledgers = hydrateTransferLedgers(view)
    const { source_commitment, target_commitment } = proposed.links
    if (!ledgers.ok) return refuse(incompleteLedger)
    if (!source_commitment || !target_commitment) return invalid
    const line = ledgers.value.find(item => item.commitments.some(row => row.id === source_commitment))
    if (!line) return invalid
    const entry = dated(view, line, proposed)
    if (!entry) return refuse(withinTerm)
    const transfers = [...line.transfers, { ...entry, source_commitment, target_commitment }]
    const as_of = transfers.reduce((last, row) => row.effective_date > last ? row.effective_date : last, entry.effective_date)
    if (!transferCovered.holds({ ...line, transfers, as_of })) return refuse(transferCovered)
    if (!rules?.enabled) return unchanged
    const assigned = rules.resolver.resolve(line.facility, entry.effective_date)
    if (!assigned) {
      return refuse({
        key: 'rule_assignment_required',
        label: {
          en: 'Assign a published credit product version to this facility before transferring commitments',
          ar: 'عيّن إصدار منتج ائتماني منشوراً لهذا التسهيل قبل نقل الالتزامات',
        },
      })
    }
    if (!isCurrencyCode(line.currency)) return refuse(facilityCurrency)
    const contract = transferRuleContract(line.currency)
    const facts: Record<string, unknown> = {
      transferred: { amount: entry.amount, currency: entry.currency },
    }
    if (view.complete('facilities.facility', ['draw_structure']) && typeof facility?.values.draw_structure === 'string') {
      facts.draw_structure = facility.values.draw_structure
    }
    const decision = evaluateRules(contract, assigned.published as RuleVersion, facts)
    if (decision.status === 'indeterminate') {
      return refuse({
        key: 'business_rule_indeterminate',
        label: {
          en: 'Transfer cannot be checked because a required rule input is unavailable',
          ar: 'تعذّر التحقق من النقل لعدم توافر مدخل لازم للقاعدة',
        },
      })
    }
    if (decision.status === 'failed') {
      const ruleId = decision.ruleId ?? 'rule'
      return refuse(rules.canRead
        ? {
            key: `business_rule_refused:${assigned.id}@${assigned.version}:${ruleId}`,
            label: {
              en: `Transfer does not meet product rule ${ruleId} (${assigned.id} v${assigned.version})`,
              ar: `لا يستوفي النقل قاعدة المنتج ${ruleId} (${assigned.id} الإصدار ${assigned.version})`,
            },
          }
        : {
            key: 'business_rule_refused',
            label: {
              en: 'Transfer does not meet the product rules assigned to this facility',
              ar: 'لا يستوفي النقل قواعد المنتج المعينة لهذا التسهيل',
            },
          })
    }
    return {
      ok: true,
      value: {
        evidence: {
          businessRule: {
            assignment: { id: assigned.id, version: assigned.version, from: assigned.from },
            semantics: decision.semantics,
            results: decision.results,
          },
        },
      },
    }
  }
}

export const commitmentLedgers = new CommitmentLedgers()
