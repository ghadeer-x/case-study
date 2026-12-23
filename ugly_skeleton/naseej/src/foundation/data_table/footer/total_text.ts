/** Names of the totals. A date has an earliest and a latest value where a number has a minimum and a maximum. @module */
import type { Column } from '../base/dataset'
import type { Summary } from '../base/summaries'
import type { TextKey, Translate } from '../labels'

const names = {
  none: 'sumNone', count: 'sumCount', distinct: 'sumDistinct', empty: 'sumEmpty', filled: 'sumFilled', sum: 'sumSum', mean: 'sumMean',
  median: 'sumMedian', minimum: 'sumMinimum', maximum: 'sumMaximum', range: 'sumRange',
} as const satisfies Record<Summary, TextKey>

export function totalText({ t }: { t: Translate }, { column, summary }: { column: Column; summary: Summary }) {
  const dated = column.kind === 'date' || column.kind === 'time'
  if (dated && summary === 'minimum') return t('sumEarliest')
  if (dated && summary === 'maximum') return t('sumLatest')
  return t(names[summary])
}
