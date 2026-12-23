/** Expose grouped data and selection by ID. Scales, SVG layers and shadcn styling stay inside Chart. */
import type { ComponentProps } from 'svelte'
import Chart from './chart.svelte'

export { Chart }
export type ChartKind = ComponentProps<typeof Chart>['kind']
export type { PlotDatum as ChartDatum } from './plot'
