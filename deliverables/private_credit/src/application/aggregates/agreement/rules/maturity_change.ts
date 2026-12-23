/** A maturity change states only the new date and the facility it changes. @module */
import { changeKind } from '#application/aggregates/agreement/rules/change_kind'

export const maturityChange = changeKind('maturity', 'maturity_change', {
  en: 'A maturity change states only the new date and the facility it changes',
  ar: 'يذكر تعديل الاستحقاق التاريخَ الجديد والتسهيل الذي يعدّله فقط',
}, ['maturity_date', 'facility'], ['margin_bps', 'commitment_amount', 'currency', 'pricing_term'])
