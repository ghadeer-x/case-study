/** Compile changes to the published interfaces and their real implementations. @module */
import { test } from 'node:test'
import { sources } from '#sources'
import { compileSuite } from '@a27/suites'
import { Approval, catalogs } from '#tests/harness/index'

function change(file: string, before: string, after: string) {
  const files = sources()
  const source = files.find(s => s.path.endsWith('/' + file))
  if (!source?.text.includes(before)) throw Error('Fixture failure ' + file + ' missing ' + before)
  const result = compileSuite(files.map(item => item === source
    ? { ...item, text: item.text.replace(before, after) } : item))
  return result.ok ? 'compiled' : result.errors.map(issue => issue.code + ' ' + issue.pointer)
}

test('a work item can take its dates and assignee only from declared fields of the right type', () => {
  // Given the task, calendar event and dated covenant tests
  const task = (before: string, after: string) => change('tasks.yaml', before, after)
  // When a Suite author changes the source of a date or an assignee
  const outcomes = {
    unknown: task('due: due_at', 'due: does_not_exist'),
    dateAsDueTime: task('due_at: {type: date_time', 'due_at: {type: date'),
    multiple: task('assignee: {type: text', 'assignee: {type: text, many: true'),
    titleAsAssignee: task('assignee: assignee', 'assignee: title'),
    amountAsDate: change('covenant_monitoring.yaml', 'date: test_date', 'date: observed_ratio'),
    shadowedDate: change('calendar.yaml', 'implements: [work_item, schedule]',
      'implements: [work_item, schedule]\n    work: {due: scheduled_start}'),
    unrelated: change('directory.yaml', 'implements: [party]', 'implements: [party]\n    work: {assignee: display_name}'),
    valid: task('due_at: {type: date_time', 'due_at: {type: date_time, many: false'),
  }
  // Then each is rejected at the declaration that introduced it
  Approval.verify(import.meta.url, 'work', outcomes)
})

test('each implementation supplies the required single value of the declared type', () => {
  // Given the real Party, Work Item and Schedule contracts
  const party = (shape: string) => change('directory.yaml', 'display_name: {type: text, pii: person}', 'display_name: ' + shape)
  // When an author changes the type, number or presence of one supplied value
  const results = {
    boolean: party('{type: boolean}'),
    multiple: party('{type: text, many: true}'),
    optional: party('{type: text, optional: true}'),
    title: change('tasks.yaml', 'title: {type: text}', 'title: {type: integer}'),
    start: change('calendar.yaml', 'scheduled_start: {type: date_time}', 'scheduled_start: {type: date}'),
    valid: party('{type: text, many: false, optional: false}'),
  }
  // Then all three contracts reject incompatible implementations and explicit scalar defaults remain valid
  Approval.verify(import.meta.url, 'implementations', results)
})

test('engine-owned fields are required scalars even before an implementation exists', () => {
  // Given a new shared interface with no implementers
  const check = (field: string) => {
    const result = compileSuite([{ path: 'core/shared.yaml',
      text: 'format: 1\ninterfaces:\n  sample:\n    properties:\n      ' + field + '\n' },
    ...catalogs('core', { 'core.shared.interfaces.sample': 'Sample', 'core.shared.interfaces.sample.meaning': 'A shared concept' })])
    return result.ok ? 'compiled' : result.errors.map(issue => issue.code + ' ' + issue.pointer)
  }
  // When its author changes engine types, weakens presence or declares a business UUID
  const outcomes = {
    id: check('id: {type: text}'),
    state: check('state: {type: uuid, many: true}'),
    group: check('state_group: {type: text, optional: true}'),
    owner: check('user: {type: text}'),
    objectType: check('object_type: {type: boolean}'),
    ordinary: check('display_name: {type: uuid}'),
    valid: check('id: {type: uuid}'),
    stored: change('directory.yaml', 'display_name: {type: text, pii: person}', 'display_name: {type: uuid}'),
  }
  // Then only built-in identifiers take UUID types and their shape cannot be redefined
  Approval.verify(import.meta.url, 'engine', outcomes)
})

test('a lifecycle contract requires real states and all interfaces must declare types', () => {
  // Given one object with an ordinary state_group and one with a lifecycle
  function compile(format: number, properties: string, body: string) {
    const result = compileSuite([
      { path:'core/shared.yaml', text:'format: ' + format + '\nstate_groups: {open: {}}\ninterfaces:\n  sample:\n    properties: ' + properties },
      { path:'core/blueprints/batch.yaml', text:'format: 1\nblueprint: batch\nobjects:\n  entry:\n    implements: [sample]\n    ' + body },
      ...catalogs('core', { 'core.shared.state_groups.open': 'Open', 'core.shared.interfaces.sample': 'Sample',
        'core.shared.interfaces.sample.meaning': 'A shared concept', 'core.batch': 'Batch', 'core.batch.entry': 'Entry',
        'core.batch.entry.meaning': 'One line of a batch', 'core.batch.entry.states.active': 'Active' }),
    ])
    return result.ok ? 'compiled' : result.errors.map(issue => issue.code + ' ' + issue.pointer)
  }
  // When an author supplies a lifecycle, a same-named text property or an untyped property list
  const group = '{state_group: {type: text}}'
  const title = 'properties: {title: {type: text}}'
  // Then only a lifecycle supplies the promised group and untyped lists cannot be published
  Approval.verify(import.meta.url, 'lifecycle', {
    impersonated: compile(1, group, 'properties: {state_group: {type: text}}'),
    lifecycle: compile(1, group, 'states: {active: {state_group: open}}'),
    retiredFormat: compile(2, '[id, title]', title),
    shorthand: compile(1, '[id, title]', title),
  })
})
