/** Require complete input grants. A visible subset is never a portfolio total. @module */
import type { ObjectView } from '@a27/ontology-sdk/rules'
import { lenderShares } from '#application/queries/share_report'
import { recordExposure } from '#policies/exposure'
import { changedTermReads } from '#policies/changed_terms'

function readsAllocations(view: ObjectView) {
  return view.suite === 'private_credit' &&
    view.complete('facilities.facility', ['currency', 'commitment_amount', 'facility_name']) &&
    view.complete('lender_commitments.lender_commitment', ['effective_date', 'amount', 'currency']) &&
    view.covers(changedTermReads) &&
    view.complete('directory.person', ['display_name']) && view.complete('directory.organization', ['display_name'])
}

export function allowsShares(view: ObjectView) {
  return view.module === lenderShares.module && readsAllocations(view) &&
    view.complete('lender_commitments.commitment_transfer', ['effective_date', 'amount', 'currency'])
}

/** A commitment is checked against the signed dates of its agreement and facility as well. */
export function allowsCommitments(view: ObjectView) {
  return allowsShares(view) && view.complete('facilities.agreement', ['agreement_date']) &&
    view.complete('facilities.facility', ['maturity_date'])
}

export function allowsMeasurement(view: ObjectView) {
  return view.module === 'portfolio_risk' && view.permits('credit_risk.exposure_check', 'measure_exposure') &&
    readsAllocations(view) && view.covers(recordExposure.reads) && view.complete('credit_risk.exposure_check')
}
