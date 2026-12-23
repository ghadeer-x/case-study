/** An exposure check: one measurement of a borrower against its limit, from every facility ledger it reads. @module */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding, ObjectView } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { ExposureCheck } from '#domain/credit_risk'
import { outstandingNotNegative } from '#domain/rules/outstanding_not_negative'
import { recordExposure } from '#policies/exposure'
import { allowsMeasurement } from '#application/queries/credit_access'
import { exposureChecks, type ExposureChecks } from '#application/aggregates/exposure_check/exposure_checks'

type K = 'credit_risk.exposure_check'
const { actions } = suite.credit_risk.exposure_check

/** Measures the borrower on the day asked, and keeps the inputs in the receipt. */
class MeasureExposure implements ActionCommand<K, 'measure_exposure'> {
  readonly action = actions.measure_exposure
  readonly policy = recordExposure
  readonly derives = true
  private readonly checks: ExposureChecks

  constructor(checks: ExposureChecks) {
    this.checks = checks
  }

  authorized(view: ObjectView): boolean {
    return allowsMeasurement(view)
  }

  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    return this.checks.measure(view, proposed)
  }
}

export const exposureCheck = {
  object: suite.credit_risk.exposure_check,
  read: proposed => ExposureCheck.from(proposed),
  rules: [outstandingNotNegative],
  borrows: [
    { module: 'credit_operations', object: 'lender_commitments.lender_commitment', link: 'commitment_facility' },
    { module: 'credit_operations', object: 'lender_commitments.lender_commitment', link: 'commitment_lender' },
    { module: 'credit_operations', object: 'financing_servicing.financing_contract', link: 'contract_facility' },
  ],
  commands: { measure_exposure: new MeasureExposure(exposureChecks) },
} satisfies ObjectBinding<K, ExposureCheck>
