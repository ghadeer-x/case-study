/** Scale the host's ordered groups. Keep each point ID through stacking and line gaps. @module */
import type { PlotDatum } from '../plot'

export type SeriesKind = 'step' | 'multi_line' | 'stacked_bar' | 'sparkline' | 'stacked_area'
type Column = { label: string; time: number; points: Map<string, PlotDatum> }
type Mark = { point: PlotDatum; index: number; series: number; start: number; end: number }
type Scale = (value: number) => number

/** A blank slot in a series breaks its path. An observed zero is still a plotted mark. */
export function seriesLayout(data: readonly PlotDatum[], kind: SeriesKind) {
  const stacked = kind === 'stacked_bar' || kind === 'stacked_area'
  const names = [...new Set(data.map(point => point.series ?? ''))]
  const grouped = new Map<string, Column>()
  for (const point of data) {
    const key = point.date ?? point.label
    let column = grouped.get(key)
    if (!column) {
      column = { label: point.label, time: Date.parse(point.date ?? ''), points: new Map() }
      grouped.set(key, column)
    }
    if (point.status === 'unknown' || point.status === 'missing' || !Number.isFinite(point.value)) continue
    column.points.set(point.series ?? '', point)
  }
  const columns = [...grouped.values()]
  const dated = kind !== 'stacked_bar' && columns.length > 1 && columns.every(c => Number.isFinite(c.time))
    && new Set(columns.map(c => c.time)).size === columns.length
  if (dated) columns.sort((a, b) => a.time - b.time)
  const marks: Mark[] = []
  const lines = names.map((): Mark[] => [])
  let min = Infinity, max = -Infinity
  for (const [index, column] of columns.entries()) {
    let positive = 0, negative = 0
    for (const [series, name] of names.entries()) {
      const point = column.points.get(name)
      if (!point) continue
      const start = !stacked ? 0 : point.value >= 0 ? positive : negative
      const end = start + point.value
      if (point.value >= 0) positive = end
      else negative = end
      const mark = { point, index, series, start, end }
      marks.push(mark)
      lines[series].push(mark)
      min = Math.min(min, end)
      max = Math.max(max, end)
    }
  }
  const pad = ((max - min) || Math.abs(max) || 1) / 6
  const domain = !marks.length || (!max && !min) ? [0, 1]
    : stacked ? [Math.min(0, min), Math.max(0, max)] : [min - pad, max + pad]
  function position(index: number, width: number, rtl: boolean) {
    const inset = Math.min(kind === 'sparkline' ? 14 : 44, width / (2 * columns.length))
    const x = dated
      ? inset + (width - 2 * inset) * (columns[index].time - columns[0].time) / (columns[columns.length - 1].time - columns[0].time)
      : width * (index + 0.5) / columns.length
    return rtl ? width - x : x
  }
  function spacing(index: number, width: number) {
    const x = position(index, width, false)
    return Math.min(
      index > 0 ? x - position(index - 1, width, false) : 2 * x,
      index < columns.length - 1 ? position(index + 1, width, false) - x : 2 * (width - x),
    )
  }
  return { columns, marks, lines, names, domain, position, spacing }
}

/** For an effective change, hold the old value up to the next date, then jump at that date. */
export function stroke(line: readonly Mark[], x: Scale, y: Scale, stepped: boolean) {
  return line.map((mark, i) => {
    const left = x(mark.index), top = y(mark.end)
    if (!i || line[i - 1].index !== mark.index - 1) return 'M' + left + ',' + top
    return stepped ? 'H' + left + 'V' + top : 'L' + left + ',' + top
  }).join(' ')
}

/** Close each continuous part of a band along its own baseline. Do not bridge gaps. */
export function area(line: readonly Mark[], x: Scale, y: Scale) {
  const runs: Mark[][] = []
  for (const [i, mark] of line.entries()) {
    if (!i || line[i - 1].index !== mark.index - 1) runs.push([])
    runs[runs.length - 1].push(mark)
  }
  return runs.map(run => {
    const baseline = run.map(m => 'L' + x(m.index) + ',' + y(m.start)).reverse()
    return stroke(run, x, y, false) + baseline.join(' ') + 'Z'
  }).join(' ')
}
