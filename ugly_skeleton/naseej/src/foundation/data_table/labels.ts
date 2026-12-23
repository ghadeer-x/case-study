/**
 * Every text the table shows or announces. The table never contains product text, so the host supplies a translator.
 *
 * Counts arrive as formatted text and stand apart from the noun. One message then suits every number in Arabic.
 * @module
 */
type Plain =
  // General
  | 'yes' | 'no' | 'none' | 'close' | 'back' | 'cancel' | 'apply' | 'save' | 'delete'
  // Toolbar
  | 'toolbar' | 'minimize' | 'expand' | 'filter' | 'sort' | 'search' | 'searchPlaceholder' | 'clearSearch'
  | 'maximize' | 'restore' | 'settings' | 'newRow' | 'newChoices' | 'addRow' | 'addColumn' | 'importCsv' | 'exportCsv'
  // Criteria and filter panel
  | 'activeCriteria' | 'clearFilters' | 'clearAll' | 'filters' | 'findColumn' | 'noColumns' | 'addRule' | 'removeRule'
  | 'duplicateRule' | 'where' | 'and' | 'column' | 'condition' | 'value' | 'from' | 'to' | 'ruleIncomplete'
  | 'opEquals' | 'opDiffers' | 'opContains' | 'opExcludes' | 'opStarts' | 'opEnds' | 'opLess' | 'opAtMost' | 'opGreater'
  | 'opAtLeast' | 'opBetween' | 'opIs' | 'opIsNot' | 'opIsTrue' | 'opIsFalse' | 'opEmpty' | 'opFilled'
  | 'opOn' | 'opBefore' | 'opUntil' | 'opAfter' | 'opFrom'
  // Sort panel
  | 'addSort' | 'direction' | 'ascending' | 'descending' | 'moveUp' | 'moveDown' | 'removeSort' | 'clearSorts' | 'noSorts'
  // Settings
  | 'display' | 'columns' | 'rowHeight' | 'compact' | 'comfortable' | 'wrapText' | 'dividers' | 'showAll' | 'resetLayout'
  | 'lockLayout' | 'layoutLocked' | 'hiddenColumns' | 'businessProperties' | 'systemProperties'
  // Columns
  | 'sortAscending' | 'sortDescending' | 'filterColumn' | 'editColumn' | 'insertBefore' | 'insertAfter' | 'duplicateColumn'
  | 'pinStart' | 'pinEnd' | 'unpin' | 'hideColumn' | 'moveBefore' | 'moveAfter' | 'resizeColumn' | 'fitColumn' | 'resetWidth'
  | 'deleteColumn' | 'kindText' | 'kindNumber' | 'kindBoolean' | 'kindDate' | 'kindTime' | 'kindChoice'
  | 'newColumn' | 'columnName' | 'columnType' | 'required' | 'choices' | 'choicesHint' | 'nameNeeded' | 'reservedName' | 'choicesNeeded'
  | 'before' | 'after' | 'untitled' | 'addChoice' | 'removeChoice' | 'choice'
  // Grid and editors
  | 'selectPage' | 'discardRow' | 'emptyValue' | 'dateHint' | 'openCalendar' | 'previousMonth' | 'nextMonth'
  | 'noChoices' | 'not_a_number' | 'too_precise' | 'not_a_date' | 'not_a_boolean' | 'not_a_choice' | 'ambiguous_choice'
  | 'required_value' | 'rowLeft' | 'newRowHidden' | 'pasteTooLarge' | 'unsorted'
  // Footer
  | 'sumNone' | 'sumCount' | 'sumDistinct' | 'sumEmpty' | 'sumFilled' | 'sumSum' | 'sumMean' | 'sumMedian' | 'sumMinimum'
  | 'sumMaximum' | 'sumRange' | 'sumEarliest' | 'sumLatest' | 'totalsAll' | 'totalsFiltered'
  | 'copy' | 'duplicateRows' | 'deleteRows' | 'deleteRowsTitle' | 'clearTable' | 'clearTableTitle' | 'clearSelection' | 'pagination' | 'previousPage' | 'nextPage' | 'rowsPerPage'
  // States
  | 'emptyTitle' | 'emptyHint' | 'noRows' | 'noMatches'
  // Import
  | 'chooseFile' | 'dropFile' | 'anotherFile' | 'separator' | 'comma' | 'semicolon' | 'tab' | 'firstRowHeaders'
  | 'fileColumn' | 'samples' | 'goesTo' | 'skipColumn' | 'useSuggestion' | 'repeatedHeader' | 'blankHeader'
  | 'fileUnreadable' | 'fileEmpty' | 'nothingMapped' | 'reading' | 'checking' | 'problems' | 'correctedValue'
  | 'downloadRejected' | 'operation' | 'append' | 'replace' | 'recordNumber' | 'reason'
  // Export
  | 'rows' | 'values' | 'exportFiltered' | 'exportAll' | 'exportSelected' | 'exportPage' | 'dataValues' | 'dataValuesHint'
  | 'displayedValues' | 'displayedHint' | 'fileName' | 'byteOrderMark' | 'protectFormulas' | 'protectHint' | 'headerPreview'
  | 'download' | 'emptyExport' | 'exportFailed'

/** Texts that name a value. Each value is already formatted for the active language. */
interface WithValues {
  rowCount: { count: string }
  countOf: { shown: string; total: string }
  resultCount: { shown: string; total: string }
  applied: { label: string; count: string }
  searchChip: { query: string }
  removeFilter: { rule: string }
  ruleText: { column: string; condition: string; value: string }
  betweenValues: { from: string; to: string }
  columnOptions: { column: string }
  showColumn: { column: string }
  sortPriority: { number: string }
  columnMoved: { column: string; position: string; total: string }
  columnWidth: { column: string; width: string }
  columnSorted: { column: string; direction: string }
  editColumnTitle: { column: string }
  conversionFits: { count: string }
  conversionFails: { count: string }
  convertAndClear: { count: string }
  requiredEmpty: { count: string }
  deleteColumnTitle: { column: string }
  deleteColumnBody: { count: string }
  deleteRowsBody: { count: string }
  selectRow: { number: string }
  rangeSize: { rows: string; columns: string }
  editCell: { column: string }
  copied: { count: string }
  changedCells: { count: string }
  pasteRefused: { column: string; row: string; value: string; reason: string }
  totalFor: { column: string }
  selectedCount: { count: string }
  selectedHidden: { count: string }
  selectResults: { count: string }
  pageBounds: { from: string; to: string; total: string }
  fileSummary: { name: string; size: string }
  previewTitle: { count: string }
  looksLike: { kind: string }
  unnamedColumn: { number: string }
  fileMalformed: { record: string }
  fileUneven: { record: string; expected: string; found: string }
  sameDestination: { column: string }
  requiredUnmapped: { column: string }
  validRows: { count: string }
  invalidRows: { count: string }
  issueAt: { record: string; column: string }
  moreIssues: { count: string }
  replaceHint: { count: string }
  importRows: { count: string }
  validOnly: { count: string }
  imported: { count: string }
  importedHidden: { count: string }
  skippedRows: { count: string }
  exported: { count: string }
}

export type DataTableTexts = { [Key in Plain]: Record<never, never> } & WithValues
export type TextKey = keyof DataTableTexts
/** Looks up one text in the active language. Read it inside a template or a derived value. */
export type Translate = <Key extends TextKey>(key: Key,
  ...values: Key extends keyof WithValues ? [WithValues[Key]] : []) => string
