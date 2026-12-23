/** The days a term applies: from its first day to its last, or only on listed test dates. @module */
import { validDay } from '@a27/ontology-sdk/values'

export type Period = {
  effective_date: string
  end_date?: string | null
  test_dates: readonly string[]
}

/** Whether the term applies on the day. Undefined when its own dates cannot be read. */
export function covers(period: Period, day: string) {
  const { effective_date, end_date, test_dates } = period
  if (!validDay(effective_date) || (end_date != null && (!validDay(end_date) || end_date < effective_date)) ||
      !Array.isArray(test_dates) || !test_dates.every(validDay)) return
  return effective_date <= day && (!end_date || day <= end_date) &&
    (!test_dates.length || test_dates.includes(day))
}
