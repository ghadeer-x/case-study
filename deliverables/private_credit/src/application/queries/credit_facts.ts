/** Questions about credit records that the business rules answer, with the records behind each answer. @module */
import type { ObjectFact, ObjectFacts } from '@a27/ontology-sdk/rules'
import { servicingPosition } from '#domain/calculations'
import { commitmentOnDate, marginOnDate, maturityOnDate } from '#application/queries/changed_term_facts'
import { limitInForce, limitPassage, type Unsettled } from '#application/queries/covenant_limits'
import { hydrateFacilityLedger } from '#application/queries/ledgers'
import { finalizeTest } from '#policies/covenant_test'
import { ledgerReasons, limitReasons } from '#policies/reasons'
import { ledgerReads } from '#policies/servicing/ledger_reads'

const limitFields = {
  metric: 'facilities.covenant.metric', operator: 'facilities.covenant.operator',
  threshold: 'facilities.covenant_limit.threshold', currency: 'facilities.covenant_limit.currency',
} as const

const limitOnDate: ObjectFact<'facilities.covenant', typeof limitFields, Unsettled> = {
  name: 'limit_on_date',
  label: { en: 'Limit in force on a date', ar: 'الحدّ الساري في تاريخ محدد' },
  meaning: {
    en: 'The limit the beneficiary has to meet on that day, after every signed amendment. The evidence quotes the document when exactly one recorded passage states the limit.',
    ar: 'الحدّ الذي يلتزم به المستفيد في ذلك اليوم بعد احتساب كل التعديلات الموقّعة. يتضمن الدليل نصّ المستند عندما يَرِد الحدّ في نصّ مسجّل واحد فقط.',
  },
  inputs: { on: { type: 'date', label: { en: 'Date', ar: 'التاريخ' },
    meaning: { en: 'The day to check, such as a covenant test date.', ar: 'اليوم المطلوب التحقق منه، مثل تاريخ اختبار التعهّد.' } } },
  returns: limitFields,
  reasons: limitReasons,
  reads: finalizeTest.reads,
  answer(view, covenant, { on }) {
    const found = limitInForce(view, covenant, on)
    if (!found.ok) return { answered: false, reason: found.error }
    const { agreement } = found
    const limit = view.one('facilities.covenant_limit', found.limit.id)
    const { metric, operator } = covenant.values
    if (!limit?.values.threshold || !metric || !operator) return { answered: false, reason: 'incomplete_terms' }
    const { letter, passage } = limitPassage(view, covenant, agreement, limit)
    return { answered: true, values: { metric, operator, threshold: limit.values.threshold, currency: limit.values.currency ?? null },
      evidence: [limit, letter, passage, covenant, agreement].flatMap(row => row ? [row.id] : []) }
  },
}

const balanceFields = {
  amount: 'financing_servicing.financing_contract.purchase_cost',
  currency: 'financing_servicing.financing_contract.currency',
} as const

const balanceOnDate: ObjectFact<'financing_servicing.financing_contract', typeof balanceFields, 'incomplete_ledger'> = {
  name: 'balance_on_date',
  label: { en: 'Outstanding balance on a date', ar: 'الرصيد القائم في تاريخ محدد' },
  meaning: {
    en: 'The funded contractual balance still owed after receipts settled through their value dates.',
    ar: 'الرصيد التعاقدي القائم بعد خصم المقبوضات المسوّاة حتى ذلك التاريخ.',
  },
  inputs: { on: { type: 'date', label: { en: 'Date', ar: 'التاريخ' },
    meaning: { en: 'Include movements with a value date on or before this day.', ar: 'تُحتسب الحركات التي يحلّ تاريخ قيمتها في هذا اليوم أو قبله.' } } },
  returns: balanceFields,
  reads: ledgerReads,
  reasons: ledgerReasons,
  answer(view, contract, { on }) {
    const facility = contract.links.contract_facility
    const ledger = facility ? hydrateFacilityLedger(view, facility, on) : undefined
    const position = ledger?.ok ? servicingPosition(ledger.value, on) : undefined
    const balance = position?.ok ? position.value.balance(contract.id) : undefined
    if (!ledger?.ok || !balance) return { answered: false, reason: 'incomplete_ledger' }
    return { answered: true, values: { amount: balance.amount, currency: ledger.value.currency },
      evidence: [contract.id, ...balance.settlements] }
  },
}

export const creditFacts: ObjectFacts = {
  'facilities.covenant': [limitOnDate],
  'facilities.pricing_term': [marginOnDate],
  'facilities.facility': [commitmentOnDate, maturityOnDate],
  'financing_servicing.financing_contract': [balanceOnDate],
}
