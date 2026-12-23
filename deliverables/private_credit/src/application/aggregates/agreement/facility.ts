/** The facility: terms within the agreement aggregate and the commands that move it through its lifecycle. @module */
import type { ActionCommand, ActionOutcome, ActionQuery, ActionRequest, GeneratedAction, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { Facility } from '#domain/facilities'
import { amountAboveZero } from '#domain/rules/amount_above_zero'
import type { CreditPolicy } from '#policies/policy'
import { cancelFacility } from '#policies/servicing/cancel_facility'
import { matureFacility } from '#policies/servicing/mature_facility'
import type { FacilityCloseFacts } from '#policies/servicing/no_open_drawdowns'
import { repayFacility } from '#policies/servicing/repay_facility'
import { facilityLifecycles, type FacilityLifecycles } from '#application/aggregates/agreement/facility_lifecycle'
import { fundingPeriod } from '#application/aggregates/agreement/rules/funding_period'
import { termsInReview } from '#application/aggregates/agreement/rules/terms_in_review'

type K = 'facilities.facility'
const { actions } = suite.facilities.facility
const invalid = { ok: false, error: 'invalid' } as const
const unchanged = { ok: true, value: {} } as const

/** Cancels the facility, or marks it repaid, once its terms are released and no drawdown on it is open. */
class CloseFacility<A extends 'cancel_facility' | 'mark_facility_repaid'> implements ActionCommand<K, A> {
  readonly action: GeneratedAction<K, A>
  readonly policy: CreditPolicy<FacilityCloseFacts>
  private readonly lifecycles: FacilityLifecycles

  constructor(action: GeneratedAction<K, A>, policy: CreditPolicy<FacilityCloseFacts>, lifecycles: FacilityLifecycles) {
    this.action = action
    this.policy = policy
    this.lifecycles = lifecycles
  }

  canExecute({ scope: { view, current } }: ActionQuery<K>): Result<void> {
    return this.lifecycles.facility(view, current?.id)?.close(this.policy) ?? invalid
  }

  execute(): Result<ActionOutcome<K>> {
    return unchanged
  }
}

/** Marks the facility matured on or after the maturity date in force that day. */
class MatureFacility implements ActionCommand<K, 'mature_facility'> {
  readonly action = actions.mature_facility
  readonly policy = matureFacility
  private readonly lifecycles: FacilityLifecycles

  constructor(lifecycles: FacilityLifecycles) {
    this.lifecycles = lifecycles
  }

  canExecute({ scope: { view, current } }: ActionQuery<K>): Result<void> {
    return this.lifecycles.facility(view, current?.id)?.maturable() ?? invalid
  }

  execute({ proposed, scope: { view, current } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const reached = this.lifecycles.facility(view, current?.id)?.mature(proposed.values.matured_on) ?? invalid
    return reached.ok ? unchanged : reached
  }
}

export const facility = {
  object: suite.facilities.facility,
  read: (proposed, state) => Facility.from(proposed, state),
  rules: [amountAboveZero<Facility>(record => record.commitment), fundingPeriod],
  across: [termsInReview],
  commands: {
    add_facility: new StateChange(actions.add_facility),
    cancel_facility: new CloseFacility(actions.cancel_facility, cancelFacility, facilityLifecycles),
    mature_facility: new MatureFacility(facilityLifecycles),
    mark_facility_repaid: new CloseFacility(actions.mark_facility_repaid, repayFacility, facilityLifecycles),
  },
} satisfies ObjectBinding<K, Facility>
