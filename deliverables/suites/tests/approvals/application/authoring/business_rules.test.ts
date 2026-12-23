/** A Suite describes records, states, permissions and screens. A decision about them has no place in its language. @module */
import { test } from 'node:test'
import { compileSuite } from '@a27/suites'
import { sources } from '#sources'
import { Approval } from '#tests/harness/index'

function issues(filename: string, before: string, after: string) {
  const files = sources()
  const source = files.find(file => file.path.endsWith('/' + filename + '.yaml'))
  if (!source?.text.includes(before)) throw Error('Fixture failure missing ' + before + ' in ' + filename)
  const result = compileSuite(files.map(file => file === source ? { ...file, text: file.text.replace(before, after) } : file))
  return result.ok ? 'accepted' : result.errors.map(({ code, pointer }) => code + ' ' + pointer)
}

test('an author cannot write a business decision into a Suite', () => {
  // Given a module, an object, a state, an action and an application from the release
  const inModule = (text: string) => issues('credit_operations', 'profiles:', text + '\nprofiles:')
  const onObject = (text: string) => issues('calendar', '    states:\n      scheduled:', '    ' + text + '\n    states:\n      scheduled:')
  const onAction = (text: string) => issues('facilities', 'mark_ready: {from: in_review,',
    'mark_ready: {from: in_review, ' + text + ',')
  // When each is given a rule, a condition, a comparison, a policy, a function or a calculation
  // Then the source is refused at that word, because the owning area decides it in code
  Approval.verify(import.meta.url, 'refused', {
    policies: inModule('policies: []'), conditions: inModule('conditions: {}'),
    functions: inModule('functions: {}'), imports: inModule('imports: []'),
    moduleRules: inModule('rules: [{name: one_share, object: lender_commitments.lender_commitment, unique_when_present: [amount]}]'),
    objectRules: onObject('rules: [{name: one_title, unique_when_present: [title]}]'),
    dateOrder: onObject('conditions: {valid_time: {property: scheduled_start, before: scheduled_end}}'),
    stateCondition: issues('calendar', 'scheduled:\n        state_group: open', 'scheduled:\n        state_group: open\n        must: [valid_time]'),
    requirement: onAction('must: [reviewed]'), calculation: onAction('calculation: {key: risk.measure, version: 1}'),
    application: issues('servicing_desk', 'root: credit_operations', 'root: credit_operations\ncalculation: {key: servicing.effective_shares, version: 1}'),
  })
})

test('Suite authors cannot publish a retirement flag that the record writer ignores', () => {
  // Given a real contact edit
  const edit = 'edit_contact:'
  // When an author adds an unsupported flag
  // Then the declaration fails before it reaches an installed catalog
  Approval.verify(import.meta.url, 'unsupported', { retirement: issues('contacts', edit, edit + '\n        retire: true') })
})

test('nobody can type a calculated field', () => {
  // Given a measurement whose results are declared as calculated
  // When the same action, or another one, also accepts a result as input
  // Then the compiler locates the field. Activation checks that code calculates it.
  Approval.verify(import.meta.url, 'derived', {
    same: issues('credit_risk', 'writes: [borrower_limit, as_of]', 'writes: [borrower_limit, as_of, outcome]'),
    other: issues('credit_risk', 'measure_exposure:', 'replace_result: {writes: [headroom]}\n      measure_exposure:'),
    unknown: issues('credit_risk', 'derives: [outstanding_amount,', 'derives: [missing_amount,'),
  })
})

test('a Suite compiles without the others when it depends on none of them', () => {
  // Given only the Core sources
  const core = compileSuite(sources().filter(file => file.path.startsWith('core/')))
  // When they are compiled on their own
  // Then no other Suite is required
  Approval.verify(import.meta.url, 'standalone', core.ok && core.value.definitions.every(doc => doc.path.startsWith('core/')))
})

test('an object can expect only records of its own Blueprint that link to it once', () => {
  // Given an agreement that expects parties, facilities, pricing, covenants and security
  const expects = (names: string) => issues('facilities', 'expects: [agreement_party, facility, pricing_term, covenant, security]', 'expects: [' + names + ']')
  // When it expects a misspelled object, one that has no link to it, or one of another Blueprint
  // Then the compiler locates that name, because nobody could tell which records belong to the agreement
  Approval.verify(import.meta.url, 'expects', {
    declared: expects('facility'), unknown: expects('facility, covenent'), unlinked: expects('covenant_limit'), foreign: expects('drawdown'),
  })
})
