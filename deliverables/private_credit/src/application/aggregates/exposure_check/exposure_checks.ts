/**
 * Exposure checks: the receiver of the command that measures a borrower against its limit. A check records one
 * measurement from many facility ledgers and changes none of them, and keeps its inputs in the receipt.
 * Rules:
 * - It holds no state: each call reads the caller's view, so one is built once and shared.
 * @module
 */
import type { ActionOutcome, ObjectView, Proposed, Reason } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { measureExposure } from '#domain/calculations'
import { refuse } from '#domain/refusal'
import { incompleteLedger } from '#policies/servicing/ledger_reads'
import { hydrateExposureInput } from '#application/queries/ledgers'
import type { Measurement } from '#application/queries/reports'
import { ledgerRefusal } from '#application/aggregates/financing_servicing/servicing_ledger'

const incompleteLimit = {
  key: 'incomplete_limit',
  label: {
    en: 'The borrower limit is missing its amount, currency, start date, or target borrower or obligor group',
    ar: 'ينقص حدَّ المقترض المبلغُ أو العملة أو تاريخ البدء أو المقترض أو مجموعة المقترضين',
  },
} as const satisfies Reason
const limitNotInForce = {
  key: 'limit_not_in_force',
  label: { en: 'The borrower limit does not apply on that date', ar: 'حدّ المقترض لا يسري في ذلك التاريخ' },
} as const satisfies Reason
/** A borrower with nothing in the limit's currency has nothing to measure, which is not an inconsistency. */
const noFacilities = {
  key: 'no_facilities',
  label: { en: "The borrower has no facility in the limit's currency", ar: 'ليس لدى المقترض تسهيل بعملة الحدّ' },
} as const satisfies Reason

export class ExposureChecks {
  measure(view: ObjectView, { values, links }: Proposed<'credit_risk.exposure_check'>): Result<ActionOutcome<'credit_risk.exposure_check'>> {
    const hydrated = hydrateExposureInput(view, links.borrower_limit, values.as_of)
    if (!hydrated.ok) return refuse(hydrated.error === 'incomplete_limit' ? incompleteLimit : incompleteLedger)
    const result = measureExposure(hydrated.value.input)
    if (!result.ok) {
      if (result.error.code === 'invalid_facility' && !hydrated.value.input.facilities.length) return refuse(noFacilities)
      return result.error.code === 'inactive_mandate' ? refuse(limitNotInForce) : ledgerRefusal(result.error.code)
    }
    const { assessed_facilities, outstanding_amount, headroom, outcome } = result.value
    const evidence: Measurement = { snapshot: result.value, borrower_name: hydrated.value.borrowerName }
    return {
      ok: true,
      value: { values: { assessed_facilities: [...assessed_facilities], outstanding_amount, headroom, outcome }, evidence },
    }
  }
}

export const exposureChecks = new ExposureChecks()
