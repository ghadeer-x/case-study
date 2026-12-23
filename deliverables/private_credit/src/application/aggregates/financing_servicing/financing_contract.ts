/**
 * A financing contract: direct execution (`requested -> approved -> funded -> repaid`) or
 * externally ingested (`new -> funded`) with mandatory provenance and exact `sale_price` derivation.
 * @module
 */
import type { ActionCommand, ActionOutcome, ActionQuery, ActionRequest, Change, GeneratedAction, ObjectBinding, ObjectView } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { Money } from '@a27/ontology-sdk/values'
import { FinancingContract, reconcileAgreedProfit, type FinancingContractState } from '#domain/financing_servicing'
import { refuse } from '#domain/refusal'
import { amountAboveZero } from '#domain/rules/amount_above_zero'
import { hiddenTerms } from '#policies/hidden_terms'
import type { CreditPolicy } from '#policies/policy'
import { approveContract } from '#policies/servicing/approve_contract'
import { ingestContract, requestContract } from '#policies/servicing/murabaha'
import { recordFunding } from '#policies/servicing/record_funding'
import type { ContractFacts } from '#policies/servicing/within_period'
import { servicingLedgers, type ContractOnLedger, type ServicingLedgers } from '#application/aggregates/financing_servicing/servicing_ledger'

type K = 'financing_servicing.financing_contract'
const { actions } = suite.financing_servicing.financing_contract
const invalid = { ok: false, error: 'invalid' } as const

/** Even if a form changes, derived governance facts can change only through their own action. */
function keepsGovernanceFields({ proposed, scope: { current, action } }: Change<K>): boolean {
  const same = (key: keyof typeof proposed.values) => (proposed.values[key] ?? null) === (current?.values[key] ?? null)
  return (action === 'request_contract' || action === 'ingest_contract' || same('requested_by')) &&
    (action === 'approve_contract' || same('approval_revision')) &&
    (action === 'request_contract' || action === 'ingest_contract' || same('sale_price'))
}

/** Find the applicable pricing term for a facility (facility-specific takes precedence over agreement-wide). */
function activePricingTerm(view: ObjectView, facilityId: string, agreementId: string | null | undefined) {
  if (!agreementId) return undefined
  const terms = view.all('facilities.pricing_term').filter(row => row.links.agreement === agreementId)
  const own = terms.find(row => row.links.facility === facilityId)
  const fallback = terms.find(row => row.links.facility == null)
  const chosen = own ?? fallback
  if (!chosen?.values.rate_type || !chosen.values.margin_bps) return undefined
  return {
    rate_type: chosen.values.rate_type,
    benchmark: chosen.values.benchmark,
    margin_bps: chosen.values.margin_bps,
  }
}

function checkMurabahaProfit(
  view: ObjectView,
  facilityId: string,
  agreementId: string | null | undefined,
  financingForm: string | null | undefined,
  cost: Money,
  agreedProfit: string | null | undefined,
  valueDate: string,
  maturityDate: string | null | undefined,
  overrideReason: string | null | undefined,
): Result<Money> {
  const profit = agreedProfit != null ? Money.of(agreedProfit, cost.currency) : Money.zero(cost.currency)
  if (!profit || profit.isNegative()) return invalid
  if (financingForm === 'murabaha') {
    if (!profit.isPositive()) {
      return refuse({
        key: 'murabaha_profit_required',
        label: {
          en: 'Murabaha financing contracts must state a positive agreed profit.',
          ar: 'يلزم تحديد ربح متفق عليه يزيد على الصفر في عقود المرابحة.',
        },
      })
    }
    const pricing = activePricingTerm(view, facilityId, agreementId)
    const check = reconcileAgreedProfit({
      purchase_cost: cost,
      agreed_profit: profit,
      value_date: valueDate,
      maturity_date: maturityDate,
      pricing,
      pricing_override_reason: overrideReason,
    })
    if (!check.ok) {
      return refuse(check.code === 'interest_on_murabaha'
        ? {
            key: 'interest_on_murabaha',
            label: {
              en: 'A Murabaha financing contract cannot use an interest pricing term.',
              ar: 'لا يجوز تسعير عقد المرابحة بشرط فائدة.',
            },
          }
        : {
            key: 'profit_pricing_mismatch',
            label: {
              en: 'Agreed profit does not reconcile with the facility pricing term. Provide a pricing override basis if approved separately.',
              ar: 'لا يتطابق الربح المتفق عليه مع شرط التسعير في التسهيل؛ يلزم ذكر مسوّغ تجاوز التسعير عند وجود اعتماد مستقل.',
            },
          })
    }
  }
  return { ok: true, value: cost.plus(profit) }
}

/** Direct POC path: records a financing request, derives `requested_by` and `sale_price`. */
class RequestContract implements ActionCommand<K, 'request_contract'> {
  readonly action = actions.request_contract
  readonly policy = requestContract
  readonly derives = true
  private readonly ledgers: ServicingLedgers

  constructor(ledgers: ServicingLedgers) {
    this.ledgers = ledgers
  }

  execute({ proposed, scope: { view, human, actor } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const ledger = this.ledgers.facility(view, proposed.links.contract_facility)
    if (!ledger) return invalid
    const allowed = ledger.request()
    if (!allowed.ok) return allowed
    const facilityForm = ledger.facility.values.financing_form
    if (facilityForm === undefined) return refuse(hiddenTerms)
    if (proposed.values.origin_mode === 'ingested') return invalid
    const cost = Money.of(proposed.values.purchase_cost, proposed.values.currency)
    if (!cost?.isPositive() || !proposed.values.value_date) return invalid
    const effectiveForm = proposed.values.financing_form ?? facilityForm
    const saleCheck = checkMurabahaProfit(
      view,
      ledger.facility.id,
      ledger.facility.links.agreement,
      effectiveForm,
      cost,
      proposed.values.agreed_profit,
      proposed.values.value_date,
      proposed.values.maturity_date ?? ledger.facility.values.maturity_date,
      proposed.values.pricing_override_reason,
    )
    if (!saleCheck.ok) return saleCheck
    if (facilityForm === null) {
      return { ok: true, value: { values: { requested_by: null, sale_price: saleCheck.value.amount } } }
    }
    if (!human || !actor) return { ok: false, error: 'denied' }
    return { ok: true, value: { values: { requested_by: actor, sale_price: saleCheck.value.amount } } }
  }
}

/**
 * Aggregator external ingestion path: records an already-originated financing contract directly in `funded` state
 * with mandatory provenance (`origin_mode='ingested'`, `external_ref`, `source_system`) without faking internal approvals.
 */
class IngestContract implements ActionCommand<K, 'ingest_contract'> {
  readonly action = actions.ingest_contract
  readonly policy = ingestContract
  readonly derives = true
  private readonly ledgers: ServicingLedgers

  constructor(ledgers: ServicingLedgers) {
    this.ledgers = ledgers
  }

  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const ledger = this.ledgers.facility(view, proposed.links.contract_facility)
    if (!ledger) return invalid
    const allowed = ledger.request()
    if (!allowed.ok) return allowed
    if (proposed.values.origin_mode !== 'ingested' ||
        !proposed.values.external_ref?.trim() ||
        !proposed.values.source_system?.trim()) {
      return refuse({
        key: 'ingestion_provenance_required',
        label: {
          en: 'Ingested contracts must specify origin_mode as ingested along with external_ref and source_system.',
          ar: 'يلزم في العقود المدرجة خارجياً تحديد مسار النشأة والمرجع الخارجي والنظام المصدر.',
        },
      })
    }
    const cost = Money.of(proposed.values.purchase_cost, proposed.values.currency)
    if (!cost?.isPositive() || !proposed.values.value_date) return invalid
    const effectiveForm = proposed.values.financing_form ?? ledger.facility.values.financing_form
    const saleCheck = checkMurabahaProfit(
      view,
      ledger.facility.id,
      ledger.facility.links.agreement,
      effectiveForm,
      cost,
      proposed.values.agreed_profit,
      proposed.values.value_date,
      proposed.values.maturity_date ?? ledger.facility.values.maturity_date,
      proposed.values.pricing_override_reason,
    )
    if (!saleCheck.ok) return saleCheck
    return {
      ok: true,
      value: {
        values: { sale_price: saleCheck.value.amount },
        evidence: {
          origin_mode: 'ingested',
          external_ref: proposed.values.external_ref,
          source_system: proposed.values.source_system,
          sale_price: saleCheck.value.amount,
        },
      },
    }
  }
}

/** Approves or funds a financing contract when its policy is met on the facility's whole ledger. */
class DecideContract<A extends 'approve_contract' | 'record_funding'> implements ActionCommand<K, A> {
  readonly action: GeneratedAction<K, A>
  readonly policy: CreditPolicy<ContractFacts>
  private readonly ledgers: ServicingLedgers

  constructor(action: GeneratedAction<K, A>, policy: CreditPolicy<ContractFacts>, ledgers: ServicingLedgers) {
    this.action = action
    this.policy = policy
    this.ledgers = ledgers
  }

  canExecute({ scope, state }: ActionQuery<K>): Result<void> {
    return this.ledgers.decideContract(this.policy, scope, state)
  }

  execute({ scope: { current, view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const facility = view.one('facilities.facility', current?.links.contract_facility)
    if (facility?.values.financing_form !== 'murabaha') return { ok: true, value: { values: {} } }
    const agreement = view.one('facilities.agreement', facility.links.agreement)
    if (!current || !agreement?.revision) return invalid
    const tx = view.all('financing_servicing.asset_transaction')
      .find(row => row.links.financing_contract === current.id)
    return {
      ok: true,
      value: {
        values: this.action.action === 'approve_contract' ? { approval_revision: agreement.revision } : {},
        evidence: {
          resolution: agreement.values.shariah_resolution,
          agreement_revision: agreement.revision,
          ...(tx?.values.sale_ref && { sale_ref: tx.values.sale_ref }),
        },
      },
    }
  }
}

class ApproveContract extends DecideContract<'approve_contract'> {
  readonly derives = true
}

export const financingContract = {
  object: suite.financing_servicing.financing_contract,
  read: ({ id, values, links }, state) =>
    FinancingContract.of({ ...values, ...links, id, state: state as FinancingContractState }),
  rules: [amountAboveZero<FinancingContract>(record => record.purchase_cost_money)],
  aggregate: servicingLedgers.contracts,
  across: [{ key: 'preserve_governance', words: null, holds: keepsGovernanceFields }],
  commands: {
    request_contract: new RequestContract(servicingLedgers),
    ingest_contract: new IngestContract(servicingLedgers),
    approve_contract: new ApproveContract(actions.approve_contract, approveContract, servicingLedgers),
    reject_contract: new StateChange(actions.reject_contract),
    cancel_contract: new StateChange(actions.cancel_contract),
    record_funding: new DecideContract(actions.record_funding, recordFunding, servicingLedgers),
  },
} satisfies ObjectBinding<K, FinancingContract, ContractOnLedger>
