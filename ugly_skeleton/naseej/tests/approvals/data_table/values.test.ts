/** Text becomes a value the dataset accepts, and criteria never turn an empty value into zero. @module */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Approval } from '#tests/harness/approval'
import { accepts, Dataset, kinds, type Choice, type Column } from '#foundation/data_table/base/dataset'
import { compareValues, displayValue, readText, suggestKind, writeValue, type Language } from '#foundation/data_table/base/value_kinds'
import { findRows, isComplete, matchIn, noFilter, orderRows, pruneFilter, type Group, type Rule } from '#foundation/data_table/base/criteria'
import { summarize, type Summary } from '#foundation/data_table/base/summaries'

const en: Language = { locale: 'en', yes: 'Yes', no: 'No' }, ar: Language = { locale: 'ar', yes: 'نعم', no: 'لا' }
const choices: readonly Choice[] = [{ id: 'e', label: 'East' }, { id: 'w', label: 'غرب' }]
const column = (kind: Column['kind']): Column => ({ id: kind, label: kind, kind, required: false, choices: kind === 'choice' ? choices : [] })

const samples: Record<Column['kind'], string[]> = {
  text: ['0007', ' padded ', '', '   ', 'صناديق'],
  number: ['4', '٤', '1,234.5', '١٬٢٣٤٫٥', '-5', '−5', '0007', '.5', '1,5', '1.234,5', '12,34', '12abc', '1e5', '10%', '9007199254740993', '0.1', '12345678901234567890', '-0'],
  boolean: ['true', 'No', 'نعم', 'لا', '1', 'maybe'],
  date: ['2026-12-20', '2026/1/5', '٢٠٢٦-١٢-٢٠', '2026-02-30', '12/20/2026', '20 Dec 2026'],
  choice: ['East', 'east', 'غَرب', 'North'],
  // A moment comes from the host and nobody types one, so `kinds` leaves it out.
  time: [],
}

test('typed and imported text reads the same in both languages and every accepted value fits its column', () => {
  // Given text a person could type or a file could hold
  const read = Object.fromEntries(kinds.map(kind => [kind, Object.fromEntries(samples[kind].map(text => {
    const result = readText(column(kind), text, en)
    return [text, result.ok ? result.value : result.code]
  }))]))
  // When every kind reads every sample in both languages
  const disagreements: unknown[] = []
  for (const kind of kinds) for (const text of Object.values(samples).flat()) for (const language of [en, ar]) {
    const result = readText(column(kind), text, language)
    if (!result.ok) continue
    if (!accepts(column(kind), result.value)) disagreements.push({ kind, text, value: result.value })
    const back = readText(column(kind), writeValue(column(kind), result.value), language)
    if (!back.ok || back.value !== result.value) disagreements.push({ kind, text, back })
  }
  // Then the dataset accepts each value and its plain text reads back unchanged
  Approval.verify(import.meta.url, 'read', { read, disagreements })
})

test('a suggestion never drops leading zeros and display never changes a stored value', () => {
  const suggestions = [['0007', '0018'], ['4', '', '-2'], ['0', '1'], ['0.5', '2'], ['yes', 'no'], ['2026-12-20'], ['', ''], ['4', 'four']]
    .map(texts => [texts, suggestKind(texts, en) ?? null])
  const order = [...['b', 'a10', 'a2']].sort((a, b) => compareValues(column('text'), a, b, 'en'))
  Approval.verify(import.meta.url, 'display', {
    suggestions, order,
    english: [displayValue(column('number'), 1234.5, en), displayValue(column('date'), '2026-12-20', en), displayValue(column('boolean'), false, en), displayValue(column('choice'), 'w', en)],
    arabic: [displayValue(column('boolean'), false, ar)],
    choiceOrder: compareValues(column('choice'), 'w', 'e', 'en'),
  })
})

test('an empty quantity stays out of comparisons and is found only when asked for', () => {
  // Given quantities of zero, four, twelve and one that is missing
  const made = Dataset.create('Stock', [{ label: 'Item' }, { label: 'Quantity', kind: 'number' }, { label: 'Place', kind: 'choice', choices }],
    [['Zero', 0, 'e'], ['Four', 4, 'e'], ['Twelve', 12, 'w'], ['Missing', null, 'e'], ['Unplaced', 3, null]])
  if (!made.ok) throw new Error('Fixture failure')
  const { columns, rows } = made.value, [item, quantity, place] = columns
  const rule = (columnId: string, operator: Rule['operator'], operand: Rule['operand'] = null): Rule => ({ type: 'rule', id: columnId + operator, columnId, operator, operand })
  const group = (join: Group['join'], ...items: Group['items']): Group => ({ type: 'group', id: join, join, items })
  const found = (filter: Group, query = '') => findRows(rows, filter, query, columns, en).map(row => row.cells[item.id])
  // When rules compare, combine and search
  const nested = group('and', rule(place.id, 'is', ['e']), group('or', rule(quantity.id, 'less', 5), rule(quantity.id, 'empty')))
  Approval.verify(import.meta.url, 'criteria', {
    less: found(group('and', rule(quantity.id, 'less', 5))),
    between: found(group('and', rule(quantity.id, 'between', [4, 12]))),
    differs: found(group('and', rule(quantity.id, 'differs', 4))),
    notEast: found(group('and', rule(place.id, 'is_not', ['e']))),
    nested: found(nested), narrowed: found(nested, 'MISS'), unfiltered: found(noFilter).length,
    incomplete: [isComplete(rule('q', 'less')), isComplete(rule('q', 'between', [5, 1])), isComplete(rule('q', 'is', [])), isComplete(rule('q', 'empty'))],
    pruned: [pruneFilter(nested, [item, quantity]).items.length, pruneFilter(nested, columns) === nested],
    highlight: [matchIn('Labels, small', 'SMALL'), matchIn('صَناديق', 'صناد'), matchIn('٤٢ boxes', '42'), matchIn('none', 'x') ?? null],
  })
})

test('exported rows follow every sort key, and an empty value is last in both directions', () => {
  // Given two ties on quantity and one row without a quantity
  const made = Dataset.create('Inventory', [{ label: 'SKU' }, { label: 'Quantity', kind: 'number' }],
    [['0007', 4], ['0052', null], ['0018', 10], ['0031', 4], ['0044', 9]])
  if (!made.ok) throw new Error('Fixture failure')
  const { rows, columns: [sku, quantity] } = made.value
  const order = (...keys: [Column, boolean][]) =>
    orderRows(rows, keys.map(([key, descending]) => ({ column: key, descending })), 'en').map(row => row.cells[sku.id])
  Approval.verify(import.meta.url, 'order', {
    unsorted: order(), ascending: order([quantity, false]), descending: order([quantity, true]),
    then_sku: order([quantity, false], [sku, true]), input_kept: rows.map(row => row.cells[sku.id]),
  })
})

test('a filter that names a day keeps every moment of that day in the local time zone', () => {
  // Given the first and last minute of one day, and a minute on either side
  const moments = { before: [2026, 11, 19, 23, 59], first: [2026, 11, 20, 0, 0], last: [2026, 11, 20, 23, 59], after: [2026, 11, 21, 0, 0] } as const
  const rows = Object.entries(moments).map(([id, [year, month, day, hour, minute]]) => ({ id, cells: { at: new Date(year, month, day, hour, minute).getTime() } }))
  const { columns } = Dataset.hosted({ name: 'Changes', columns: [{ id: 'at', label: 'at', kind: 'time' }], rows })
  // When a rule compares with 20 December
  const found = (operator: Rule['operator'], operand: Rule['operand'] = '2026-12-20') =>
    findRows(rows, { ...noFilter, items: [{ type: 'rule', id: 'r', columnId: 'at', operator, operand }] }, '', columns, en).map(row => row.id)
  // Then the whole day counts as one value
  assert.deepEqual(found('equals'), ['first', 'last'])
  assert.deepEqual(found('less'), ['before'])
  assert.deepEqual(found('at_most'), ['before', 'first', 'last'])
  assert.deepEqual(found('greater'), ['after'])
  assert.deepEqual(found('between', ['2026-12-19', '2026-12-20']), ['before', 'first', 'last'])
})

test('each total uses filled values once', () => {
  const names: Summary[] = ['count', 'distinct', 'empty', 'filled', 'sum', 'mean', 'median', 'minimum', 'maximum', 'range']
  Approval.verify(import.meta.url, 'totals', {
    numbers: names.map(name => [name, summarize(name, [0.1, 0.2, null, 4, 4])?.value]),
    nothing: names.map(name => [name, summarize(name, [null])?.value]),
  })
})
