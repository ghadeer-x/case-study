/** A margin change states only the new margin and the price it changes. @module */
import { changeKind } from '#application/aggregates/agreement/rules/change_kind'

export const marginChange = changeKind('margin', 'margin_change', {
  en: 'A margin change states only the new margin and the pricing it changes',
  ar: 'يذكر تعديل الهامش الهامشَ الجديد والتسعير الذي يعدّله فقط',
}, ['margin_bps', 'pricing_term'], ['commitment_amount', 'currency', 'maturity_date', 'facility'])
