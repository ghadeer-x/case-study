/**
 * The adapter for TanStack Table. Naseej imports it only from this module.
 *
 * Only the features that the data table registers are exported. Cell selection and column resizing stay out, because
 * the UI SDK primitive owns those two behaviors.
 * @module
 */
export {
  columnOrderingFeature, columnPinningFeature, columnSizingFeature, columnVisibilityFeature,
  createPaginatedRowModel, createSortedRowModel, createTable, rowPaginationFeature, rowSortingFeature, tableFeatures,
  type AccessorFnColumnDef, type Updater,
} from '@tanstack/svelte-table'
