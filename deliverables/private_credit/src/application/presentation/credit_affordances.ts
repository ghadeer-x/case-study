/**
 * The forms of Private Credit: which records and fields an Action offers.
 *
 * Rules:
 * - The engine checks the same form on submission, except where a rule narrows it for `discovering` only.
 * @module
 */
import type { ActionField } from '@a27/ontology-sdk'
import type { ObjectAffordances, ObjectView } from '@a27/ontology-sdk/rules'
import { allocationStatus } from '#domain/calculations'
import { finalizeTest, refinalizeTest } from '#policies/covenant_test'
import { agreementState, hydrateTransferLedgers } from '#application/queries/ledgers'
import { repayableContracts } from '#application/queries/repayable'
import { commitmentLedgers } from '#application/aggregates/lender_commitments/commitment_ledger'
import { covenantTests } from '#application/aggregates/covenant_test/covenant_tests'

/** Offer the listed choices with their labels. Undefined when too few remain for the Action to make sense. */
function narrowed(fields: ActionField[], names: readonly string[], choices: ReadonlyMap<string, string> | undefined, least = 1) {
  if (!choices || !names.every(name => fields.some(field => field.name === name && field.options))) return
  const form = fields.map(field => names.includes(field.name) ? { ...field, options: field.options?.flatMap(({ id }) =>
    choices.has(id) ? [{ id, label: choices.get(id)! }] : []) } : field)
  return form.every(field => !names.includes(field.name) || field.options!.length >= least) ? form : undefined
}

/** Never offer an outcome or a choice of thresholds. The observed value belongs to the signed certificate. */
function observationForm(fields: ActionField[], certificates: ReadonlyMap<string, string>) {
  if (!fields.some(field => field.name === 'applied_limit')) return
  const form = []
  for (const name of ['certificate', 'observed_ratio', 'locator', 'assessment_reason']) {
    const field = fields.find(item => item.name === name)
    if (!field) return
    form.push({ ...field, required: true, ...(name === 'certificate' && {
      options: field.options?.flatMap(({ id }) => certificates.has(id) ? [{ id, label: certificates.get(id)! }] : []),
    }) })
  }
  if (form[0].options?.length) return form
}

function reassessmentForm(fields: ActionField[], certificates: ReadonlyMap<string, string>, certificate: string | null | undefined) {
  const reason = fields.find(item => item.name === 'assessment_reason')
  if (reason && certificate && certificates.has(certificate) && fields.some(field => field.name === 'applied_limit')) {
    return [{ ...reason, required: true }]
  }
}

/** Active facilities with a released agreement and no initial commitments yet. */
function allocatableFacilities(view: ObjectView): Map<string, string> | undefined {
  const lines = hydrateTransferLedgers(view)
  if (!lines.ok) return
  return new Map(
    lines.value
      .filter(line => agreementState(view, line.record) === 'ready' && line.record.state === 'active' && !line.commitments.length)
      .map(line => [line.facility, line.record.title]),
  )
}

/** The financier parties of the agreements whose facilities can still take their first commitments. */
function allocatableFinanciers(view: ObjectView, facilities: ReadonlyMap<string, string> | undefined): Map<string, string> | undefined {
  if (!facilities) return
  const agreements = new Set([...facilities.keys()].flatMap(id => view.one('facilities.facility', id)?.links.agreement ?? []))
  const choices = new Map<string, string>()
  for (const row of view.all('facilities.agreement_party')) {
    if (row.values.role !== 'financier' || row.state === 'withdrawn' || !row.links.agreement || !agreements.has(row.links.agreement)) continue
    const party = row.links.party && view.title(row.links.party), agreement = view.title(row.links.agreement)
    if (party) choices.set(row.id, agreement ? party + ' · ' + agreement : party)
  }
  return choices
}

/** Active facilities with balanced allocations that can accept a new financing contract request. */
function drawableFacilities(view: ObjectView): Map<string, string> | undefined {
  const lines = hydrateTransferLedgers(view)
  if (!lines.ok) return
  return new Map(
    lines.value
      .filter(line => line.record.state === 'active' && allocationStatus(line) === 'balanced')
      .map(line => [line.facility, line.record.title]),
  )
}

export const creditAffordances: ObjectAffordances = {
  'facilities.facility': {
    offers: { agreement: target => target.state === 'in_review' },
  },
  'covenant_monitoring.covenant_test': {
    form({ view, action, current }, fields) {
      if (!current) return fields
      if (action === finalizeTest.action.action) {
        const released = covenantTests.released(view, current)
        return released.ok ? observationForm(fields, released.value.certificates) : undefined
      }
      if (action === refinalizeTest.action.action) {
        const terms = covenantTests.outdated(view, current)
        return terms.ok ? reassessmentForm(fields, terms.value.certificates, current.links.certificate) : undefined
      }
      return fields
    },
  },
  'lender_commitments.lender_commitment': {
    form({ view }, fields, discovering) {
      if (!discovering) return fields
      const facilities = allocatableFacilities(view)
      const offered = narrowed(fields, ['commitment_facility'], facilities)
      return offered && narrowed(offered, ['commitment_lender'], allocatableFinanciers(view, facilities))
    },
  },
  'lender_commitments.commitment_transfer': {
    form: ({ view }, fields, discovering) =>
      discovering ? narrowed(fields, ['source_commitment', 'target_commitment'], commitmentLedgers.transferable(view), 2) : fields,
  },
  'financing_servicing.financing_contract': {
    form: ({ view, action }, fields, discovering) =>
      discovering && action === 'request_contract' ? narrowed(fields, ['contract_facility'], drawableFacilities(view)) : fields,
  },
  'financing_servicing.receipt': {
    form({ view, action }, fields) {
      if (action === 'settle_receipt' || action === 'reverse_receipt') return fields.length ? undefined : fields
      if (action === 'ingest_settled_receipt') return fields
      return narrowed(fields, ['financing_contract'], repayableContracts(view))
    },
  },
  'credit_risk.exposure_check': {
    form: (_, fields) => fields.filter(field => field.name !== 'assessed_facilities'),
  },
}
