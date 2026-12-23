/**
 * The demo resolution governs Murabaha pricing. Independent approval precedes Murabaha trade execution
 * on the direct path, and each contract needs its own chronological asset transaction before funding.
 * External contracts ingested from originators carry provenance without faking internal approvals.
 * @module
 */
import type { PolicyRequirement, PolicyText, Reason, SuiteRecord } from '@a27/ontology-sdk/rules'
import { suite } from '@a27/ontology-sdk/suite'
import type { AssetTransaction } from '#domain/financing_servicing'
import { demoMurabahaResolution } from '#policies/demo_shariah_committee'
import { definePolicy } from '#policies/policy'
import type { ContractFacts } from '#policies/servicing/within_period'

const contractActions = suite.financing_servicing.financing_contract.actions
const tradeActions = suite.financing_servicing.asset_transaction.actions
const obligationActions = suite.financing_servicing.obligation.actions

export const requestContract = definePolicy({
  key: 'servicing.request_contract', version: 2, action: contractActions.request_contract,
  regulatory: {
    authority: 'SAMA',
    article_ref: 'Finance Companies Implementing Regulation — Murabaha Disclosure',
    policy_version: '2026.1',
    effective_date: '2026-02-01',
    simulation: true,
  },
  requires: [],
  calculates: { en: 'Murabaha requester and sale price', ar: 'صاحب طلب المرابحة وثمن البيع' },
  reads: {
    'facilities.facility': ['state', 'financing_form', 'agreement', 'maturity_date'],
    'facilities.pricing_term': ['agreement', 'facility', 'rate_type', 'benchmark', 'margin_bps'],
    'financing_servicing.financing_contract': ['contract_facility'],
  },
})

export const ingestContract = definePolicy({
  key: 'servicing.ingest_contract', version: 1, action: contractActions.ingest_contract,
  regulatory: {
    authority: 'CMA',
    article_ref: 'CMA Feb 2026 Indirect Portfolio & External Contract Ingestion',
    policy_version: '2026.1',
    effective_date: '2026-02-01',
    simulation: true,
  },
  requires: [],
  calculates: { en: 'Contractual sale price', ar: 'ثمن البيع التعاقدي' },
  reads: {
    'facilities.facility': ['state', 'financing_form', 'agreement', 'maturity_date'],
    'facilities.pricing_term': ['agreement', 'facility', 'rate_type', 'benchmark', 'margin_bps'],
    'financing_servicing.financing_contract': ['contract_facility'],
  },
})

export const addObligation = definePolicy({
  key: 'servicing.add_obligation', version: 1, action: obligationActions.add_obligation,
  regulatory: {
    authority: 'SAMA',
    article_ref: 'Structured Payment Obligation Schedule',
    policy_version: '2026.1',
    effective_date: '2026-02-01',
    simulation: true,
  },
  requires: [],
  calculates: { en: 'Total installment due', ar: 'إجمالي القسط المستحق' },
  reads: {
    'financing_servicing.financing_contract': ['currency', 'purchase_cost', 'agreed_profit'],
    'financing_servicing.obligation': ['financing_contract', 'sequence', 'state', 'purchase_cost_due', 'profit_due', 'fee_due'],
  },
})

export const tradeReads = {
  'facilities.agreement': ['state', 'shariah_resolution'],
  'facilities.facility': ['agreement', 'financing_form'],
  'financing_servicing.financing_contract': [
    'contract_facility', 'state', 'requested_by', 'purchase_cost', 'agreed_profit', 'sale_price',
    'currency', 'value_date', 'origin_mode', 'financing_form',
  ],
  'financing_servicing.asset_transaction': [
    'financing_contract', 'asset_description', 'purchase_ref', 'possession_ref', 'sale_ref',
    'purchased_at', 'possessed_at', 'sold_at',
  ],
}

type Requirement = PolicyRequirement & { refusal: PolicyText; passes(facts: ContractFacts): boolean }

/** A reference identifies one purchase, possession or sale event across the portfolio. */
function references(row: Partial<Pick<AssetTransaction, 'purchase_ref' | 'possession_ref' | 'sale_ref'>>) {
  return [row.purchase_ref, row.possession_ref, row.sale_ref].map(ref => ref?.trim().toUpperCase()).filter(Boolean)
}

/**
 * Cancellation releases the trade reservation only for an exact resubmission on the same facility.
 * Active contracts can never share purchase, possession, or sale references.
 */
export function evidenceAvailable(
  trade: AssetTransaction,
  others: readonly SuiteRecord<'financing_servicing.asset_transaction'>[],
  contractStateOf: (id: string | null | undefined) => string | undefined,
  contractFacilityOf: (id: string | null | undefined) => string | null | undefined,
) {
  const used = new Set(references(trade))
  const thisFacility = contractFacilityOf(trade.financing_contract)
  return others.every(({ id, values, links }) => {
    if (id === trade.id) return true
    if (!references(values).some(ref => used.has(ref))) return true
    const otherState = contractStateOf(links.financing_contract)
    const otherFacility = contractFacilityOf(links.financing_contract)
    return otherState === 'cancelled' && !!thisFacility && thisFacility === otherFacility &&
      values.asset_description === trade.asset_description &&
      values.purchase_ref === trade.purchase_ref &&
      values.possession_ref === trade.possession_ref &&
      values.sale_ref === trade.sale_ref &&
      (['purchased_at', 'possessed_at', 'sold_at'] as const).every(key =>
        Date.parse(values[key] ?? '') === Date.parse(trade[key] ?? ''))
  })
}

type ResolutionFacts = Pick<ContractFacts, 'agreement' | 'murabaha'>

export const currentResolution = {
  key: 'murabaha_resolution',
  label: { en: 'Demo Shariah resolution applies', ar: 'سريان القرار الشرعي التجريبي' },
  refusal: {
    en: 'The Murabaha needs a released agreement covered by the demo Shariah committee.',
    ar: 'تحتاج المرابحة إلى اتفاقية جاهزة يشملها قرار اللجنة الشرعية الافتراضية.',
  },
  passes: ({ murabaha, agreement }: ResolutionFacts) => !murabaha || (agreement === 'ready' && !!murabaha.revision &&
    murabaha.resolution === demoMurabahaResolution.id),
} satisfies Requirement

export const documentedTrade = {
  key: 'murabaha_trade',
  label: { en: 'Murabaha asset transaction documented', ar: 'توثيق معاملة أصل المرابحة' },
  after: tradeActions.record_asset_transaction,
  refusal: {
    en: 'Record a valid asset transaction after approval with distinct purchase, possession, and sale references in chronological order by the value date.',
    ar: 'يلزم توثيق معاملة الأصل بعد الاعتماد بمراجع مستقلة للشراء والقبض والبيع وفق تسلسل زمني صحيح في موعد أقصاه تاريخ القيمة.',
  },
  passes: ({ murabaha, proposal, assetTransactions }) => !murabaha ||
    (proposal.profitMoney.isPositive() &&
      assetTransactions.some(tx => tx.financing_contract === proposal.id && tx.hasValidSequence(proposal.value_date))),
} satisfies Requirement

export const independentApproval = {
  key: 'independent_approval',
  label: { en: 'Independent approval', ar: 'موافقة مستقلة' },
  refusal: {
    en: 'A person other than the requester must approve this Murabaha.',
    ar: 'يشترط أن يوافق على المرابحة شخص آخر غير صاحب الطلب.',
  },
  passes: ({ murabaha, proposal }) => !murabaha || (!!proposal.requested_by && !!murabaha.person && murabaha.person !== proposal.requested_by),
} satisfies Requirement

export const approvedRevision = {
  key: 'murabaha_reapproval',
  label: { en: 'Approval covers this agreement revision', ar: 'الموافقة تشمل النسخة الحالية' },
  refusal: {
    en: 'The agreement changed after approval. Cancel this financing contract and submit a new request.',
    ar: 'تغيّرت الاتفاقية بعد الموافقة. يلزم إلغاء عقد التمويل وتقديم طلب جديد.',
  },
  passes: ({ murabaha, proposal }) => !murabaha || (!!proposal.approval_revision && proposal.approval_revision === murabaha.revision),
} satisfies Requirement

export const corporateDirectBeneficiary = {
  key: 'cma_corporate_beneficiary',
  label: { en: 'Direct financing restricted to corporate or SME beneficiaries', ar: 'اقتصار التمويل المباشر على الشركات والمنشآت' },
  refusal: {
    en: 'CMA direct financing funds cannot finance individual beneficiaries.',
    ar: 'لا يجوز لصناديق التمويل المباشر تمويل الأفراد وفق ضوابط هيئة السوق المالية.',
  },
  passes: ({ beneficiaryTypes }: ContractFacts) => !beneficiaryTypes.includes('individual'),
} satisfies Requirement

export const recordAssetTransaction = definePolicy<ResolutionFacts>({
  key: 'servicing.record_asset_transaction', version: 2, action: tradeActions.record_asset_transaction,
  regulatory: {
    authority: 'ShariahCommittee',
    article_ref: 'Murabaha Ownership & Possession Sequence (DEMO-MUR-01)',
    policy_version: '2026.1',
    effective_date: '2026-02-01',
    simulation: true,
  },
  requires: [currentResolution],
  reads: tradeReads,
})

export const tradeAlreadyUsed: Reason = {
  key: 'trade_already_used',
  label: {
    en: 'Another financing contract already uses one of these trade references.',
    ar: 'سبق استخدام أحد هذه المراجع في عقد تمويل آخر.',
  },
}

export const approvalRequiredBeforeTrade: Reason = {
  key: 'approval_required_before_trade',
  label: {
    en: 'Independent approval is required before executing and recording the Murabaha asset transaction.',
    ar: 'يلزم الحصول على الاعتماد المستقل قبل تنفيذ معاملة أصل المرابحة وتسجيلها.',
  },
}
