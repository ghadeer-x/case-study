/** A limit on an amount has no more decimal places than its currency. A ratio has no currency. @module */
import type { Rule } from '@a27/ontology-sdk/rules'
import type { CovenantLimit } from '#domain/facilities'

export const thresholdPlaces: Rule<CovenantLimit> = {
  key: 'threshold_places',
  words: {
    en: 'A limit on an amount cannot have more decimal places than its currency',
    ar: 'لا يمكن أن تزيد الخانات العشرية لحدٍّ على مبلغ عن خانات عملته',
  },
  holds: limit => limit.currency == null || !!limit.amount,
}
