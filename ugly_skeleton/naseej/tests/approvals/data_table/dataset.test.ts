/** A dataset keeps every value legal, applies a batch completely or not at all, and undoes by version. @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/approval'
import { Dataset, type CellValue, type Outcome } from '#foundation/data_table/base/dataset'
import { advance, redo, startTimeline, undo } from '#foundation/data_table/base/timeline'

function counter() {
  let next = 0
  return () => 'id' + ++next
}
function must<T>(outcome: Outcome<T>): T {
  if (!outcome.ok) throw new Error('Fixture failure: ' + JSON.stringify(outcome.issues))
  return outcome.value
}
const table = (dataset: Dataset) => dataset.rows.map(row => [row.id, ...dataset.columns.map(column => row.cells[column.id] ?? null)])
const inventory = () => must(Dataset.create('Inventory', [
  { label: 'SKU', required: true }, { label: 'Quantity', kind: 'number' }, { label: 'Counted', kind: 'date' },
], [['0007', 4, '2026-12-20'], ['0018', 2, null], ['0031', 8, null]] satisfies CellValue[][], counter()))

test('a batch with one illegal value changes nothing and names every problem', () => {
  // Given three rows
  const before = inventory(), [sku, quantity, counted] = before.columns
  // When a batch mixes one legal edit with five illegal ones
  const refused = before.change([
    { rowId: before.rows[0].id, columnId: quantity.id, value: 6 },
    { rowId: before.rows[0].id, columnId: sku.id, value: null },
    { rowId: before.rows[1].id, columnId: quantity.id, value: 'six' },
    { rowId: before.rows[1].id, columnId: counted.id, value: '2026-02-30' },
    { rowId: 'gone', columnId: sku.id, value: 'x' },
    { rowId: before.rows[1].id, columnId: 'gone', value: 'x' },
  ])
  const imported = before.append([{ [sku.id]: '0040' }, { [quantity.id]: 1 }, { [sku.id]: '0041', [quantity.id]: Number.NaN }])
  // Then the rows are the same and each refusal has an address
  Approval.verify(import.meta.url, 'refused', { refused, imported, rows: table(before) })
})

test('one step undoes a whole batch and returns the original version', () => {
  // Given a version with a column ID and a row ID
  const first = inventory(), [sku, quantity] = first.columns
  // When a paste, an import and a deletion each become one step
  const paste = must(first.change(first.rows.map(row => ({ rowId: row.id, columnId: quantity.id, value: 1 }))))
  const same = must(paste.change([{ rowId: paste.rows[0].id, columnId: quantity.id, value: 1 }]))
  const append = must(paste.append([{ [sku.id]: '0040' }]))
  const removed = must(append.remove([append.rows[0].id, 'gone']))
  let timeline = [paste, same, append, removed].reduce((line, next) => advance(line, next), startTimeline(first))
  const steps = timeline.past.length
  for (let i = 0; i < steps; i++) timeline = undo(timeline)!
  const restored = timeline.current === first
  const again = redo(timeline)!
  // Then undo reaches the first object, and a new change drops the undone steps
  Approval.verify(import.meta.url, 'undo', {
    steps, restored, exhausted: undo(timeline) ?? null, redone: again.current === paste,
    branch: redo(advance(again, removed)) ?? null, last: table(removed),
    untouched: append.rows[1] === paste.rows[1],
  })
})

test('column changes keep identities and refuse a value that does not fit', () => {
  // Given a text column with one value that is not a number
  const before = must(Dataset.create('Stock', [{ label: 'Size' }, { label: 'Note' }], [['10', 'a'], ['large', 'b']], counter()))
  const [size, note] = before.columns, [small, large] = before.rows
  const values = (second: CellValue) => new Map<string, CellValue>([[small.id, 10], [large.id, second]])
  const convert = (second: CellValue) => before.changeColumns({
    type: 'convert', columnId: size.id, kind: 'number', choices: [], required: false, values: values(second),
  })
  // When the column is converted, renamed, copied and removed
  const refused = convert('large'), converted = must(convert(null))
  const renamed = must(converted.changeColumns({ type: 'rename', columnId: size.id, label: ' Width ' }))
  const copied = must(renamed.changeColumns({ type: 'duplicate', columnId: size.id, label: 'Width 2' }))
  const added = must(copied.changeColumns({ type: 'add', column: { label: 'Ready', kind: 'boolean' }, before: note.id }))
  const removed = must(added.changeColumns({ type: 'remove', columnId: note.id }))
  const single = must(Dataset.create('One', [{ label: 'Only' }], []))
  const last = single.changeColumns({ type: 'remove', columnId: single.columns[0].id })
  // Then a rename keeps the ID and the last column stays
  Approval.verify(import.meta.url, 'columns', {
    refused, sameColumn: renamed.columns[0].id === size.id,
    columns: removed.columns.map(({ label, kind }) => [label, kind]), rows: table(removed),
    last: last.ok ? null : last.issues.map(issue => issue.code),
    blank: before.changeColumns({ type: 'rename', columnId: size.id, label: ' ' }),
  })
})
