/**
 * Facility lifecycle transitions: closing, maturing, and checking active status on a facility within the agreement context.
 * @module
 */
import type { ActionOutcome, ObjectView, SuiteRecord } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import type { RecordId } from '@a27/ontology-sdk/values'
import type { Ledger } from '#domain/financing_servicing'
import { refuse } from '#domain/refusal'
import { hiddenTerms } from '#policies/hidden_terms'
import { decide, type CreditPolicy } from '#policies/policy'
import { because } from '#policies/reasons'
import { matureFacility } from '#policies/servicing/mature_facility'
import { OPEN_DRAWDOWN_STATES, type FacilityCloseFacts } from '#policies/servicing/no_open_drawdowns'
import { agreementState, hydrateFacilityLedger, maturityFor } from '#application/queries/ledgers'
import { facilityActive } from '#application/aggregates/agreement/rules/facility_active'

const unchanged = { ok: true, value: {} } as const

/** The last day there is, so that the latest maturity date in force is the one asked about. */
const LAST_DAY = '9999-12-31'

/** One facility's lifecycle view, read from the caller's view. */
export class FacilityLifecycle {
  private readonly view: ObjectView
  readonly facility: SuiteRecord<'facilities.facility'>

  private constructor(view: ObjectView, facility: SuiteRecord<'facilities.facility'>) {
    this.view = view
    this.facility = facility
  }

  static of(view: ObjectView, id: RecordId<'facilities.facility'> | null | undefined): FacilityLifecycle | undefined {
    const facility = view.one('facilities.facility', id)
    return facility && new FacilityLifecycle(view, facility)
  }

  /** The financing contracts, receipts, allocations and commitments of this facility, whole. */
  servicing(): Ledger | undefined {
    const line = hydrateFacilityLedger(this.view, this.facility.id)
    return line.ok ? line.value : undefined
  }

  /** A request on a cancelled, matured or repaid facility could never be approved, so it is not recorded. */
  request(): Result<ActionOutcome<'financing_servicing.financing_contract'>> {
    return facilityActive.holds(this.facility) ? unchanged : refuse(facilityActive)
  }

  /** Cancelling or marking the facility repaid waits for released terms and no open financing contract. */
  close(policy: CreditPolicy<FacilityCloseFacts>): Result<void> {
    if (!this.view.covers(policy.reads)) return refuse(hiddenTerms)
    const openDrawdowns = this.view.all('financing_servicing.financing_contract')
      .filter(row => row.links.contract_facility === this.facility.id && (!row.state || OPEN_DRAWDOWN_STATES.has(row.state))).length
    return decide(policy, { agreement: agreementState(this.view, this.facility), openDrawdowns })
  }

  /** The facility matures on or after the maturity date in force on `day`, after any amendment. */
  mature(day: string | null | undefined): Result<void> {
    if (!this.view.covers(matureFacility.reads)) return refuse(hiddenTerms)
    const maturity = day ? maturityFor(this.view, this.facility, day) : null
    if (maturity === undefined) return because('incomplete_terms')
    return decide(matureFacility, { agreement: agreementState(this.view, this.facility), maturity, matured_on: day ?? undefined })
  }

  /** Before a day is given, ask only whether any maturity date can ever be reached: the latest one in force. */
  maturable(): Result<void> {
    return this.mature(LAST_DAY)
  }
}

export class FacilityLifecycles {
  facility(view: ObjectView, id: RecordId<'facilities.facility'> | null | undefined): FacilityLifecycle | undefined {
    return FacilityLifecycle.of(view, id)
  }
}

export const facilityLifecycles = new FacilityLifecycles()
