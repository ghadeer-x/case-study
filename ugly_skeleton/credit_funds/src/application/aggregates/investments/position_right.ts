/**
 * Position right linking a fund's investment position to an underlying financing contract.
 * Enforces:
 * - Total active ownership share across overlapping dates on one financing contract <= 100%.
 * - For direct fund positions (CMA Feb 2026):
 *   1. Beneficiary cannot be an individual (`beneficiary_type !== 'individual'`).
 *   2. Contract `maturity_date <= fund.fund_end_date`.
 *   3. Same-group direct exposure `< 25%` of `fund.regulatory_fund_size` (expanding across `credit_risk.obligor_group` members!).
 * @module
 */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding, ObjectView } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { Money } from '@a27/ontology-sdk/values'
import { eligibleDirectBeneficiary, withinFundMaturity, withinGroupConcentrationLimit } from '#domain/cma_compliance'
import { ONE_HUNDRED_PCT, parseSharePct, PositionRight, totalOwnershipWithin100Pct } from '#domain/investments'
import { refuse } from '#domain/refusal'

type K = 'investments.position_right'
const { actions } = suite.investments.position_right
const invalid = { ok: false, error: 'invalid' } as const

function contractBeneficiaries(view: ObjectView, contractId: string) {
  const contract = view.one('financing_servicing.financing_contract', contractId)
  const facility = view.one('facilities.facility', contract?.links.contract_facility)
  const agreementId = facility?.links.agreement
  if (!agreementId) return []
  return view.all('facilities.agreement_party')
    .filter(row => row.state !== 'withdrawn' && row.links.agreement === agreementId && row.values.role === 'beneficiary')
}

/** Expand an organization ID to all active member organizations sharing any `credit_risk.obligor_group` with it. */
function connectedObligorOrgs(view: ObjectView, orgId: string): Set<string> {
  const connected = new Set<string>([orgId])
  const members = view.all('credit_risk.obligor_group_member').filter(m => m.state === 'active')
  const groupIds = new Set(
    members.filter(m => m.links.organization === orgId && m.links.obligor_group).map(m => m.links.obligor_group!),
  )
  for (const m of members) {
    if (m.links.obligor_group && groupIds.has(m.links.obligor_group) && m.links.organization) {
      connected.add(m.links.organization)
    }
  }
  return connected
}

function rightExposureMinor(purchaseCostMinor: bigint, pctScaled: bigint): bigint {
  return (purchaseCostMinor * pctScaled + ONE_HUNDRED_PCT - 1n) / ONE_HUNDRED_PCT
}

class AddPositionRight implements ActionCommand<K, 'add_position_right'> {
  readonly action = actions.add_position_right

  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const pos = view.one('investments.investment_position', proposed.links.position)
    const contract = view.one('financing_servicing.financing_contract', proposed.links.right_contract)
    if (!pos || !contract) return invalid
    const pct = proposed.values.ownership_share_pct
    const effective = proposed.values.effective_date
    if (!pct || !effective) return invalid

    // 1. Invariant: total ownership across active position_rights on this contract <= 100% on any date.
    const existingRights = view.all('investments.position_right')
      .filter(r => r.links.right_contract === contract.id && r.id !== proposed.id)
      .filter(r => view.one('investments.investment_position', r.links.position)?.state !== 'exited')
      .map(r => ({
        ownership_share_pct: r.values.ownership_share_pct ?? '0',
        effective_date: r.values.effective_date ?? '',
        end_date: r.values.end_date ?? null,
      }))
    const candidate = { ownership_share_pct: pct, effective_date: effective, end_date: proposed.values.end_date ?? null }
    if (!totalOwnershipWithin100Pct([...existingRights, candidate])) {
      return refuse({
        key: 'ownership_share_exceeds_100',
        label: {
          en: 'Total active ownership share across position rights for one financing contract cannot exceed 100%.',
          ar: 'لا يجوز أن يتجاوز مجموع نسب الملكية النشطة لعقد تمويل واحد 100%.',
        },
      })
    }

    // 2. CMA Feb 2026 checks for direct financing fund positions.
    if (pos.values.acquisition_mode === 'direct') {
      const port = view.one('investments.portfolio', pos.links.portfolio)
      const fund = view.one('investments.fund', port?.links.fund)
      if (!port || !fund || !fund.values.fund_end_date || !fund.values.regulatory_fund_size || !fund.values.currency) {
        return invalid
      }

      const beneficiaries = contractBeneficiaries(view, contract.id)
      if (beneficiaries.some(b => !eligibleDirectBeneficiary(b.values.beneficiary_type))) {
        return refuse({
          key: 'cma_individual_beneficiary_prohibited',
          label: {
            en: 'CMA direct financing funds cannot hold direct positions financing an individual beneficiary.',
            ar: 'لا يجوز لصناديق التمويل المباشر حيازة مراكز تمويل مباشر لمستفيد فرد.',
          },
        })
      }

      if (!withinFundMaturity(contract.values.maturity_date, fund.values.fund_end_date)) {
        return refuse({
          key: 'cma_exceeds_fund_maturity',
          label: {
            en: 'A direct financing contract maturity date cannot exceed the fund maturity date.',
            ar: 'لا يجوز أن يتجاوز تاريخ استحقاق عقد التمويل المباشر تاريخ انتهاء الصندوق.',
          },
        })
      }

      const fundSize = Money.of(fund.values.regulatory_fund_size, fund.values.currency)
      const contractCost = Money.of(contract.values.purchase_cost, contract.values.currency)
      const pctScaled = parseSharePct(pct)
      if (!fundSize || !contractCost || !pctScaled) return invalid
      if (contractCost.sameCurrency(fundSize)) {
        const targetParties = new Set(beneficiaries.map(b => b.links.party).filter((id): id is string => Boolean(id)))
        const fundPortfolios = new Set(view.all('investments.portfolio').filter(p => p.links.fund === fund.id).map(p => p.id))
        const directPositions = new Set(
          view.all('investments.investment_position')
            .filter(p => p.state !== 'exited' && p.values.acquisition_mode === 'direct' && p.links.portfolio && fundPortfolios.has(p.links.portfolio))
            .map(p => p.id),
        )
        const proposedMinor = rightExposureMinor(contractCost.minor, pctScaled)
        if (!targetParties.size) {
          if (!withinGroupConcentrationLimit(Money.ofMinor(proposedMinor, fundSize.currency), fundSize)) {
            return refuse({
              key: 'cma_group_concentration_exceeded',
              label: {
                en: 'Direct financing exposure to one beneficiary group must remain strictly below 25% of regulatory fund size.',
                ar: 'يلزم أن يبقى تعرّض التمويل المباشر للمجموعة الواحدة أقل من 25% من حجم الصندوق التنظيمي.',
              },
            })
          }
        } else {
          for (const partyId of targetParties) {
            const groupOrgs = connectedObligorOrgs(view, partyId)
            let groupMinor = proposedMinor
            for (const existing of view.all('investments.position_right')) {
              if (existing.id === proposed.id || !existing.links.position || !directPositions.has(existing.links.position)) continue
              if (!existing.links.right_contract) continue
              const otherBeneficiaries = contractBeneficiaries(view, existing.links.right_contract)
              if (!otherBeneficiaries.some(b => b.links.party && groupOrgs.has(b.links.party))) continue
              const otherContract = view.one('financing_servicing.financing_contract', existing.links.right_contract)
              if (!otherContract || otherContract.state === 'repaid' || otherContract.state === 'cancelled' || otherContract.state === 'rejected') continue
              const otherCost = Money.of(otherContract.values.purchase_cost, otherContract.values.currency)
              const otherPct = parseSharePct(existing.values.ownership_share_pct)
              if (otherCost?.sameCurrency(fundSize) && otherPct) {
                groupMinor += rightExposureMinor(otherCost.minor, otherPct)
              }
            }
            if (!withinGroupConcentrationLimit(Money.ofMinor(groupMinor, fundSize.currency), fundSize)) {
              return refuse({
                key: 'cma_group_concentration_exceeded',
                label: {
                  en: 'Direct financing exposure to one beneficiary group must remain strictly below 25% of regulatory fund size.',
                  ar: 'يلزم أن يبقى تعرّض التمويل المباشر للمجموعة الواحدة أقل من 25% من حجم الصندوق التنظيمي.',
                },
              })
            }
          }
        }
      }
    }

    return { ok: true, value: {} }
  }
}

export const positionRight = {
  object: suite.investments.position_right,
  read: ({ id, values, links }) => PositionRight.of({ ...values, ...links, id }),
  commands: {
    add_position_right: new AddPositionRight(),
  },
} satisfies ObjectBinding<K, PositionRight>
