/** Lender shares on a date, and exposure results as they were when somebody measured them. @module */
import type { Frozen, ObjectDisplay, ObjectReport } from '@a27/ontology-sdk/rules'
import { validDay } from '@a27/ontology-sdk/values'
import { effectiveShares, type ExposureSnapshot } from '#domain/calculations'
import { allowsMeasurement, allowsShares } from '#application/queries/credit_access'
import { hydrateTransferLedgers } from '#application/queries/ledgers'
import { lenderShares } from '#application/queries/share_report'
import { creditAffordances } from '#application/presentation/credit_affordances'

/** The inputs and results of one measurement, kept in its receipt. */
export type Measurement = Readonly<{ snapshot: ExposureSnapshot; borrower_name: string }>

function isMeasurement(evidence: unknown): evidence is Measurement {
  const { snapshot, borrower_name } = (evidence ?? {}) as Partial<Measurement>
  return typeof borrower_name === 'string' && snapshot?.provenance?.version === 1
}

function measured(evidence: unknown, id: string): Frozen | undefined {
  if (!isMeasurement(evidence)) return
  const { as_of, outstanding_amount, headroom, outcome, provenance: { borrowerLimit } } = evidence.snapshot
  const { currency, limit_amount, borrower } = borrowerLimit
  return {
    id, values: { as_of, outstanding_amount, headroom, outcome },
    links: { borrower_limit: {
      id: borrowerLimit.id, values: { currency, limit_amount },
      links: { borrower: { id: borrower, values: { display_name: evidence.borrower_name } } },
    } },
  }
}

const { facility, lender, amount, currency } = lenderShares.columns

const sharesReport: ObjectReport = {
  contract: lenderShares,
  adds: [{ id: 'percentage', label: 'share', kind: 'text' }, { id: 'as_of', label: 'asOf', kind: 'date' }],
  available: allowsShares,
  rows(view, as_of) {
    if (!validDay(as_of)) return { ok: false, error: 'invalid' }
    const ledgers = hydrateTransferLedgers(view, as_of)
    if (!ledgers.ok) return { ok: false, error: 'invalid' }
    const rows: { id: string; cells: Record<string, string> }[] = []
    for (const { record, ...line } of ledgers.value) {
      if (!line.commitments.length) continue
      const result = effectiveShares({ ...line, as_of })
      if (!result.ok) {
        if (result.error.code === 'inactive_facility') continue
        return { ok: false, error: 'invalid' }
      }
      const facilityName = record.values.facility_name
      if (!facilityName) return { ok: false, error: 'invalid' }
      for (const share of result.value.shares) {
        const lenderName = view.title(share.lender)
        if (!lenderName) return { ok: false, error: 'invalid' }
        rows.push({
          id: JSON.stringify([line.facility, share.lender]),
          cells: {
            [facility]: facilityName, [lender]: lenderName,
            [amount]: share.amount, [currency]: line.currency, percentage: share.percentage + '%', as_of,
          },
        })
      }
    }
    return { ok: true, value: rows }
  },
}

export const creditDisplay: ObjectDisplay = {
  suite: 'private_credit',
  titles: {
    'facilities.agreement_party': ['party', 'role', 'agreement'],
    'facilities.facility': ['facility_name'],
    // A letter changes one covenant of one agreement, so a person choosing it must tell the covenants apart.
    'facilities.covenant': ['metric', 'clause', 'agreement'],
    'facilities.covenant_limit': ['threshold', 'effective_date', 'covenant'],
    // A letter that changes a margin names the price it changes.
    'facilities.pricing_term': ['benchmark', 'margin_bps', 'facility', 'agreement'],
    'facilities.margin_step': ['margin_bps', 'condition'],
    'facilities.term_change': ['changed_term', 'effective_date'],
    'financing_servicing.financing_contract': ['title'],
    'financing_servicing.asset_transaction': ['sale_ref', 'asset_description'],
    'financing_servicing.obligation': ['sequence', 'due_date', 'total_due'],
    'financing_servicing.receipt': ['amount', 'currency', 'value_date'],
    'financing_servicing.allocation': ['purchase_cost_amount', 'profit_amount', 'currency'],
    'investments.fund': ['fund_name'],
    'investments.portfolio': ['portfolio_name'],
    'investments.portfolio_acquisition': ['acquisition_date', 'purchase_consideration', 'currency'],
    'investments.investment_position': ['position_label'],
    'investments.position_right': ['ownership_share_pct', 'effective_date'],
    'accounting.accounting_book': ['book_name'],
    'accounting.account': ['account_code', 'account_name'],
    'accounting.journal_entry': ['accounting_date', 'description'],
    'accounting.journal_line': ['side', 'amount', 'currency'],
  },
  frozen: { 'credit_risk.exposure_check': { action: 'measure_exposure', read: measured } },
  reports: [sharesReport],
  captures: {
    'credit_risk.borrower_limit': { action: 'credit_risk.exposure_check.measure_exposure', available: allowsMeasurement },
  },
  affordances: creditAffordances,
}
