/** The primitive's slots as Svelte parts. Only the grid and its editors use them. @module */
import { dataTable } from './data_table.primitive'
import { createParts } from '../../../vendor/ui_sdk/index'

export const {
  Header: GridHeader, Resize: GridResize, Cell: GridCell, Input: GridInput,
} = createParts(dataTable, { header: 'th', resize: 'span', cell: 'td', input: 'textarea' })
