/** Size weighted rectangles and two-column ribbons in the measured SVG viewport. @module */
import type { PlotDatum } from '../plot'

interface Box { x: number; y: number; width: number; height: number }

/** Split the longer side at the nearest half of the weight. Each area retains the record's exact share. */
export function tiles(data: readonly PlotDatum[], width: number, height: number, rtl: boolean) {
  const cells: (Box & { point: PlotDatum })[] = []
  function split(items: readonly PlotDatum[], box: Box) {
    if (!items.length) return
    if (items.length === 1) {
      cells.push({ ...box, x: rtl ? width - box.x - box.width : box.x, point:items[0] })
      return
    }
    const total = items.reduce((sum, d) => sum + d.value, 0)
    let n = 1, weight = items[0].value
    while (n < items.length - 1 && Math.abs(weight + items[n].value - total / 2) < Math.abs(weight - total / 2)) {
      weight += items[n++].value
    }
    if (box.width >= box.height) {
      const cut = box.width * (weight / total)
      split(items.slice(0,n), { ...box, width: cut })
      split(items.slice(n), { ...box, x: box.x + cut, width: box.width - cut })
    } else {
      const cut = box.height * (weight / total)
      split(items.slice(0,n), { ...box, height: cut })
      split(items.slice(n), { ...box, y: box.y + cut, height: box.height - cut })
    }
  }
  split(data.filter(d => d.value > 0), { x: 0, y: 0, width, height })
  return cells
}

/** Each link gets the same thickness at its two ends. Offsets advance independently at each node. */
export function flows(data: readonly PlotDatum[], width: number, rtl: boolean) {
  const links = data.flatMap(d => d.series && d.value > 0 ? [{...d, series:d.series}] : [])
  const sources = [...new Set(links.map(d => d.label))]
  const destinations = [...new Set(links.map(d => d.series))]
  const count = Math.max(sources.length, destinations.length)
  const height = Math.max(208, count * 48)
  const total = links.reduce((sum, d) => sum + d.value, 0)
  const gap = 20
  // Reserve half a text line at each edge, even when the first or last amount is tiny.
  const scale = (height - count * gap) / (total || 1)
  const margin = Math.min(width * 0.24, 112)

  function nodes(labels:string[], side:'label'|'series') {
    const offsets = new Map<string,number>()
    let top = (count - labels.length + 1) * gap / 2
    const nodes = labels.map(label => {
      const y = top
      const height = links.filter(d => d[side] === label).reduce((sum, d) => sum + d.value, 0) * scale
      offsets.set(label, top)
      top += height + gap
      return { label, y, height }
    })
    return { nodes, take(label:string, amount:number) {
      const top = offsets.get(label)!
      offsets.set(label, top + amount)
      return top
    } }
  }

  const start = nodes(sources, 'label'), end = nodes(destinations, 'series')
  const x = rtl ? width - margin : margin, x2 = width - x, mid = width / 2
  const ribbons = links.map(point => {
    const size = point.value * scale
    const y = start.take(point.label, size), y2 = end.take(point.series, size)
    return { point, path: `M${x},${y} C${mid},${y} ${mid},${y2} ${x2},${y2} V${y2 + size} C${mid},${y2 + size} ${mid},${y + size} ${x},${y + size} Z` }
  })
  const columns = [
    { nodes:start.nodes, left:!rtl, x },
    { nodes:end.nodes, left:rtl, x:x2 },
  ]
  return { height, margin, columns, ribbons }
}
