/** Eligible Private Credit narratives for local search. @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/approval'
import { describesRepayment } from '#domain/repayment_profile'

test('only a narrative repayment profile qualifies for indexing a facility', () => {
  // Given an approved field and a mix of descriptions, identifiers and empty values
  const cases = ['quarterly instalments as set out in Schedule 2', 'دفعات ربع سنوية', undefined, '  ', 'TERM-001', '2026-01-20',
    ' Facility A ', 'USD 100,000', '123', '5(a)', 'A-123-C', '٣٠٠ ر.س']
  // When preparing inputs for the model
  const result = cases.filter(text => text && describesRepayment(text,'Facility A'))
  // Then only the two narrative statements remain, in the original language
  Approval.verify(import.meta.url, 'profile', result)
})
