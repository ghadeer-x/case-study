/**
 * CMA (Feb 2026) and SAMA regulatory compliance checks for direct and indirect financing funds.
 * All rules are pure, portable, and use exact integer/Money arithmetic.
 * @module
 */
import { Money, validDay } from '@a27/ontology-sdk/values'

export type RegulatoryBasis = Readonly<{
  authority: 'SAMA' | 'CMA' | 'IFRS' | 'ShariahCommittee' | 'SignedAgreement'
  article_ref: string
  policy_version: string
  effective_date: string
  simulation: boolean
}>

export const CMA_DIRECT_FINANCING_BASIS: RegulatoryBasis = Object.freeze({
  authority: 'CMA',
  article_ref: 'CMA Feb 2026 Direct & Indirect Financing Funds Framework',
  policy_version: '2026.1',
  effective_date: '2026-02-01',
  simulation: true,
})

export const SAMA_FINANCING_BASIS: RegulatoryBasis = Object.freeze({
  authority: 'SAMA',
  article_ref: 'SAMA Finance Companies Implementing Regulation (Corporate/SME Scope)',
  policy_version: '2026.1',
  effective_date: '2026-02-01',
  simulation: true,
})

export const IFRS_SAUDI_BASIS: RegulatoryBasis = Object.freeze({
  authority: 'IFRS',
  article_ref: 'IFRS as Endorsed in Saudi Arabia — Murabaha Receivable & Deferred Profit',
  policy_version: '2026.1',
  effective_date: '2026-02-01',
  simulation: true,
})

/**
 * CMA < 25% same-group direct exposure limit against `fund.regulatory_fund_size`
 * (strictly less than 25%, never conflated with NAV, cash, or contributed capital).
 */
export function withinGroupConcentrationLimit(
  sameGroupExposure: Money,
  regulatoryFundSize: Money,
): boolean {
  if (!sameGroupExposure.sameCurrency(regulatoryFundSize) || !regulatoryFundSize.isPositive()) return false
  if (sameGroupExposure.isNegative()) return false
  return sameGroupExposure.minor * 100n < regulatoryFundSize.minor * 25n
}

/**
 * CMA fund-term maturity cap: direct financing contract maturity cannot exceed `fund.fund_end_date`.
 */
export function withinFundMaturity(
  contractMaturityDate: string | null | undefined,
  fundEndDate: string,
): boolean {
  if (!validDay(fundEndDate)) return false
  if (!contractMaturityDate) return true
  if (!validDay(contractMaturityDate)) return false
  return contractMaturityDate <= fundEndDate
}

/**
 * CMA direct financing eligibility: individuals are excluded from direct financing funds.
 */
export function eligibleDirectBeneficiary(beneficiaryType: string | null | undefined): boolean {
  return beneficiaryType !== 'individual'
}

export type ArrearsBucket = 'current' | '1_89' | '90_179' | '180_plus'

export function arrearsBucket(
  unpaidDueDates: readonly string[],
  asOf: string,
): Readonly<{ daysPastDue: number; bucket: ArrearsBucket }> {
  if (!validDay(asOf) || !unpaidDueDates.length) return { daysPastDue: 0, bucket: 'current' }
  const asOfMs = Date.parse(asOf + 'T00:00:00Z')
  let maxDays = 0
  for (const due of unpaidDueDates) {
    if (!validDay(due) || due >= asOf) continue
    const days = Math.floor((asOfMs - Date.parse(due + 'T00:00:00Z')) / 86_400_000)
    if (days > maxDays) maxDays = days
  }
  if (maxDays <= 0) return { daysPastDue: 0, bucket: 'current' }
  if (maxDays < 90) return { daysPastDue: maxDays, bucket: '1_89' }
  if (maxDays < 180) return { daysPastDue: maxDays, bucket: '90_179' }
  return { daysPastDue: maxDays, bucket: '180_plus' }
}
