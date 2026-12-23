/** A commitment change states only the new amount, its currency and the facility it changes. @module */
import { changeKind } from '#application/aggregates/agreement/rules/change_kind'

export const commitmentChange = changeKind('commitment', 'commitment_change', {
  en: 'A commitment change states only the new amount, its currency and the facility it changes',
  ar: 'يذكر تعديل الالتزام المبلغَ الجديد وعملته والتسهيل الذي يعدّله فقط',
}, ['commitment_amount', 'currency', 'facility'], ['margin_bps', 'maturity_date', 'pricing_term'])
