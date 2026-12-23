/**
 * A limit belongs to a covenant, and replaces only a limit of the same covenant. An amount limit names its currency and
 * a ratio limit names none, because neither could be compared with anything otherwise. Only code could break it.
 * @module
 */
import type { Change, Rule } from '@a27/ontology-sdk/rules'
import { isAmountMetric } from '#domain/contract'

export const limitFitsCovenant: Rule<Change<'facilities.covenant_limit'>> = {
  key: 'limit_fits_covenant',
  words: null,
  holds: ({ proposed: { values, links }, scope: { view } }) => {
    const covenant = view.one('facilities.covenant', links.covenant)
    return !!covenant && isAmountMetric(covenant.values.metric) === (values.currency != null) &&
      (links.overrides == null || view.one('facilities.covenant_limit', links.overrides)?.links.covenant === covenant.id)
  },
}
