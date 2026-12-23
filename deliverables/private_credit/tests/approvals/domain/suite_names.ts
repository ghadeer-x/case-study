/**
 * A reading rule can only name what the Suite declares. Compiled with the tests and never run: each marked line below
 * must stay a type error, or the type check fails.
 * @module
 */
import { fields, link, record, refer, value } from '#extraction/records'
import type { Span } from '@a27/document-extraction'

export function mustNotCompile(evidence: Span) {
  const covenant = record('covenant', 'leverage'), agreement = record('agreement', 'agreement')
  value(covenant, 'metric', 'leverage', evidence)
  link(covenant, 'agreement', agreement, evidence)
  // @ts-expect-error A property the Suite does not have.
  value(covenant, 'metrics', 'leverage', evidence)
  // @ts-expect-error A property of another object.
  value(covenant, 'threshold', '3.50', evidence)
  // @ts-expect-error A link is not a value the document states.
  value(covenant, 'agreement', 'clause 5(a)', evidence)
  // @ts-expect-error A property is not a link.
  refer(covenant, 'metric', 'Leverage', evidence)
  // @ts-expect-error A rule cannot declare a target the Suite does not have.
  fields('facility', ['maturity'])
}
