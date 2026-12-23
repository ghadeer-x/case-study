/** A CSV file reads by position, refuses damage without changing rows, and an export reads back unchanged. @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/approval'
import { decode, readCsv, writeCsv } from '#foundation/data_table/base/csv'
import { Dataset, type Column } from '#foundation/data_table/base/dataset'
import type { Language } from '#foundation/data_table/base/value_kinds'
import { exportRecords, fileName } from '#foundation/data_table/csv_export/export_batch'
import { checkRecords, correctionKey, describeColumns, mappingProblems, newColumns } from '#foundation/data_table/csv_import/import_batch'

const en: Language = { locale: 'en', yes: 'Yes', no: 'No' }
const open = () => new AbortController().signal
const sample = 'SKU,Item,Quantity,Warehouse\n0007,"Labels, small",4,East\n0018,"Tape ""wide""",2,East\n0031,صناديق,8,East\n'
const numbered = (position: number) => 'Column ' + position

async function load(text: string, kinds: Record<string, Column['kind']> = {}) {
  const file = await readCsv(text, '', open())
  if (!file.ok) throw new Error('Fixture failure: ' + JSON.stringify(file.problem))
  const body = file.records.slice(1)
  const sources = describeColumns(file.records, true, en, numbered).map(source =>
    kinds[source.header] ? { ...source, destination: { type: 'new' as const, kind: kinds[source.header] } } : source)
  const made = newColumns(sources, body)
  const checked = await checkRecords(body, {
    fields: made.map(({ source, column }) => ({ position: source.position, label: source.label, column: { kind: column.kind, choices: column.choices ?? [], required: false } })),
    build: values => values, corrections: new Map(), offset: 1, language: en, signal: open(),
  })
  const dataset = Dataset.create('Inventory', made.map(({ column }) => column), checked.valid)
  if (!dataset.ok) throw new Error('Fixture failure')
  return { dataset: dataset.value, checked, sources }
}
const cells = (dataset: Dataset) => dataset.rows.map(row => dataset.columns.map(column => row.cells[column.id]))

test('the sample file keeps its zeros, comma, quotation marks and Arabic text through a round trip', async () => {
  // Given the file with SKU as text and Quantity as a number
  const first = await load(sample, { Quantity: 'number' })
  // When it is exported as data values and opened again
  const text = writeCsv(exportRecords(first.dataset.columns, first.dataset.rows, 'data', en), { delimiter: ',', protect: true, byteOrderMark: true })
  const second = await load(decode(new TextEncoder().encode(text))!, { Quantity: 'number' })
  Approval.verify(import.meta.url, 'round_trip', {
    cells: cells(first.dataset), text, same: JSON.stringify(cells(first.dataset)) === JSON.stringify(cells(second.dataset)),
    suggestions: first.sources.map(source => [source.label, source.suggestion ?? null]),
  })
})

test('damaged files are refused with the record that explains them', async () => {
  const read = async (text: string) => {
    const file = await readCsv(text, '', open())
    return file.ok ? { records: file.records, delimiter: file.delimiter } : file.problem
  }
  const controller = new AbortController()
  controller.abort(new Error('cancelled'))
  Approval.verify(import.meta.url, 'damaged', {
    blank: await read(' \n'), quote: await read('a,b\n1,"2\n3,4\n'), uneven: await read('a,b\n1,2\n3\n'),
    trailing: await read('a,b\n1,\n'), newline: await read('a;b\n"one\ntwo";2'), tabs: await read('a\tb\r\n1\t2\r\n'),
    single: await read('name\nx\ny\n'), mark: await read(decode(new Uint8Array([0xef, 0xbb, 0xbf, 0x61, 0x2c, 0x62]))!),
    encoding: decode(new Uint8Array([0x61, 0xff])) ?? null,
    cancelled: await readCsv(sample, '', controller.signal).catch((error: Error) => error.message),
  })
})

test('a second file maps by unique label and one bad value refuses its own row', async () => {
  // Given a table with a required SKU and a numeric Quantity
  const { dataset } = await load(sample, { Quantity: 'number' })
  const [sku, , quantity] = dataset.columns
  const required = dataset.changeColumns({ type: 'convert', columnId: sku.id, kind: 'text', choices: [], required: true,
    values: new Map(dataset.rows.map(row => [row.id, row.cells[sku.id]])) })
  if (!required.ok) throw new Error('Fixture failure')
  // When a file repeats one header, leaves one blank and holds two bad values
  const file = await readCsv('sku,Quantity,Quantity,\n0040,3,9,x\n,five,1,y\n', '', open())
  if (!file.ok) throw new Error('Fixture failure')
  const sources = describeColumns(file.records, true, en, numbered, required.value.columns)
  const to = (columnId: string) => ({ type: 'column' as const, columnId })
  const twice = sources.map(source => ({ ...source, destination: to(quantity.id) }))
  const mapped = sources.map(source => source.position === 1 ? { ...source, destination: to(quantity.id) } : source)
  const check = (corrections: Map<string, string>) => checkRecords(file.records.slice(1), {
    fields: mapped.flatMap(({ destination, position, label }) => {
      const column = destination.type === 'column' && required.value.column(destination.columnId)
      return column ? [{ position, label, column }] : []
    }),
    build: values => values, corrections, offset: 1, language: en, signal: open(),
  })
  Approval.verify(import.meta.url, 'mapping', {
    columns: sources.map(({ label, duplicate, destination }) => [label, duplicate, destination.type]),
    problems: mappingProblems(twice, required.value).map(problem => problem.code),
    none: mappingProblems(sources.map(source => ({ ...source, destination: { type: 'skip' as const } })), required.value),
    checked: await check(new Map()),
    corrected: (await check(new Map([[correctionKey(3, 0), '0041'], [correctionKey(3, 1), '5']]))).valid,
  })
})

test('exported text cannot run as a formula and real negative numbers stay numbers', async () => {
  const { dataset } = await load('Note,Change\n=1+1,-5\n-5,2\n"+cmd|x",\n@sum,0.5\n', { Change: 'number' })
  const records = exportRecords(dataset.columns, dataset.rows, 'data', en)
  const options = { delimiter: ';' as const, byteOrderMark: false }
  Approval.verify(import.meta.url, 'formula', {
    protected: writeCsv(records, { ...options, protect: true }), raw: writeCsv(records, { ...options, protect: false }),
    names: ['Inventory', 'a/b:c.csv', ' ', 'جرد'].map(fileName),
  })
})
