/** Choose the rows and text of an export. Row keys, controls and totals never reach the file. @module */
import type { Column, Row } from '../base/dataset'
import type { Field } from '../base/csv'
import { displayValue, writeValue, type Language } from '../base/value_kinds'

export type RowScope = 'filtered' | 'all' | 'selected' | 'page'
/** `data` reads back with the same values. `displayed` is localized for a reader. */
export type ValueStyle = 'data' | 'displayed'

export function exportRecords(columns: readonly Column[], rows: readonly Row[], style: ValueStyle, language: Language): Field[][] {
  return [
    columns.map(column => ({ text: column.label })),
    ...rows.map(row => columns.map(column => {
      const cell = row.cells[column.id] ?? null
      return {
        text: style === 'data' ? writeValue(column, cell) : displayValue(column, cell, language),
        safe: typeof cell === 'number' || typeof cell === 'boolean' || column.kind === 'date',
      }
    })),
  ]
}

/** A file name that every system accepts. */
export function fileName(name: string) {
  const clean = name.replace(/[\u0000-\u001f<>:"/\\|?*]/g, '-').replace(/\.csv$/i, '').replace(/[. ]+$/, '').trim()
  return (clean || 'data') + '.csv'
}
