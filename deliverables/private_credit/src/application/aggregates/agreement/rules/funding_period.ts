/** A facility's funding period is two valid days, and never ends before it starts. A blank end is open. @module */
import type { Rule } from '@a27/ontology-sdk/rules'
import { validFundingPeriod } from '#domain/calculations'
import type { Facility } from '#domain/facilities'

export const fundingPeriod: Rule<Facility> = {
  key: 'funding_period',
  words: null,
  holds: facility => validFundingPeriod(facility.utilisation_date, facility.maturity_date),
}
