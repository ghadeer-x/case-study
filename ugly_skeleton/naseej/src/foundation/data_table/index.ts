/** A data table that imports, edits, finds and exports rows in memory. The host supplies every text. @module */
export { createDataTable, type DataTableController } from './data_table.controller.svelte'
export { default as DataTable } from './data_table.svelte'
export { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../vendor/shadcn/components/ui/table/index.js'
export type { CellId } from './base/data_table.primitive'
export type { HostTable } from './base/dataset'
export type { DataTableTexts, TextKey, Translate } from './labels'
