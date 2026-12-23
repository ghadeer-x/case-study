/** Approval and funding fall inside the facility's funding period on the financing contract's value date. @module */
import { withinFundingWindow } from '#domain/calculations'
import type { AssetTransaction, FinancingContract, Ledger } from '#domain/financing_servicing'
import type { AgreementState } from '#policies/servicing/terms_ready'
import { tradeReads } from '#policies/servicing/murabaha'
import { ledgerReads } from '#policies/servicing/ledger_reads'

export type ContractFacts = AgreementState & Readonly<{
  murabaha?: { revision: string | null; resolution?: string | null; person?: string }
  line: Ledger
  proposal: FinancingContract
  assetTransactions: readonly AssetTransaction[]
  beneficiaryTypes: readonly (string | null | undefined)[]
  /** Undefined when a facility date cannot be read. A blank date inside it leaves that end open. */
  period?: Readonly<{ utilisation_date?: string; maturity_date?: string }>
}>

export const withinPeriod = {
  key: 'within_funding_window',
  label: { en: 'The value date falls within the allowed funding period', ar: 'تاريخ القيمة ضمن فترة التمويل المسموح بها' },
  refusal: { en: "The value date is outside the facility's funding period", ar: 'تاريخ القيمة خارج فترة التمويل في التسهيل' },
  passes: ({ proposal, period }: ContractFacts) =>
    !!period && withinFundingWindow(proposal.value_date, period.utilisation_date, period.maturity_date),
}

/** What a contract decision reads: the whole ledger, asset transactions, agreement state, and facility dates. */
export const windowReads = {
  ...ledgerReads,
  ...tradeReads,
  'financing_servicing.financing_contract': [
    ...new Set([...ledgerReads['financing_servicing.financing_contract'], ...tradeReads['financing_servicing.financing_contract'], 'approval_revision']),
  ],
  'facilities.facility': [
    ...new Set([...ledgerReads['facilities.facility'], ...tradeReads['facilities.facility'], 'state', 'utilisation_date', 'maturity_date']),
  ],
}
