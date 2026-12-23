/** Formatting and group identity come from the host. Dates are ISO days and intervals include the lower bound. @module */
export type PlotDatum = Readonly<{
  id: string
  label: string
  value: number
  display: string
  series?: string
  date?: string
  end?: string
  x?: number
  xDisplay?: string
  comparison?: number
  comparisonDisplay?: string
  lower?: number
  upper?: number
  status?: 'missing' | 'conflict' | 'verified' | 'unknown'
  detail?: string
}>
