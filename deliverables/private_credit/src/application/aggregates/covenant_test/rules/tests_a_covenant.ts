/** A test measures one covenant. Its metric and basis are the covenant's own: the test keeps no copy. Only code could break it. @module */
import type { Change, Rule } from '@a27/ontology-sdk/rules'

export const testsACovenant: Rule<Change<'covenant_monitoring.covenant_test'>> = {
  key: 'tests_a_covenant',
  words: null,
  holds: ({ proposed: { links }, scope: { view } }) => !!view.one('facilities.covenant', links.tested_covenant),
}
