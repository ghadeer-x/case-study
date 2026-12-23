/** Verify irreversible one-way PII & secret scrubbing for logs and diagnostics (DEV-STD-004 §6). @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/approval'
import { PiiScrubber, scrubLogEntry, scrubText, scrubValue } from '@a27/pii'

test('scrubs structured PII, credentials, and bilingual entities irreversibly without keeping a reverse map', () => {
  // Given a one-way scrubber with known organizations registered
  const scrubber = new PiiScrubber()
  scrubber.register('org', 'Najd Logistics Holdings LLC', ['شركة نجد للخدمات اللوجستية'])

  // When scrubbing English and Arabic strings containing PII, Bearer tokens, JWTs, API keys, and inline secrets
  const english =
    'Failed sync for Najd Logistics (cfo@najd.example, +966 55 123 4567, SA0380000000608010167519, ID: 0123456789) on 2025-12-31 for SAR 75,000,000 with Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.sig123456789 and api_key=sk-proj-abcdef12345678901234 and password=hunter2pass'
  const arabic = 'تعذر تحديث ملف لشركة نجد للخدمات اللوجستية بالبريد cfo@najd.example'

  // Then every sensitive span becomes a one-way category placeholder while dates and amounts remain intact
  Approval.verify(import.meta.url, 'text_and_entities', {
    stateless: scrubText(english),
    withEntitiesEn: scrubber.scrubText(english),
    withEntitiesAr: scrubber.scrubText(arabic),
  })
})

test('scrubs nested values, sensitive keys, Errors, and circular references without mutating inputs', () => {
  // Given a nested payload containing sensitive property keys, an Error with PII, and a circular self-reference
  const originalError = new Error('Declined for cfo@najd.example with sk-live-secretkey1234567890')
  const payload: Record<string, unknown> = {
    facilityId: 'FAC-001',
    authorization: 'Bearer raw-secret-header-value',
    apiKey: 'opaque-non-prefixed-key',
    nested: {
      email: 'ops@najd.example',
      note: 'IBAN SA0380000000608010167519',
      err: originalError,
    },
  }
  payload.self = payload

  // When scrubbing the value
  const scrubbed = scrubValue(payload)

  // Then sensitive keys, PII, Errors, and cycles are scrubbed safely and the original objects remain untouched
  Approval.verify(import.meta.url, 'value_keys_errors_circular', {
    scrubbed,
    originalUnchanged: {
      authorization: payload.authorization,
      apiKey: payload.apiKey,
      errorMessage: originalError.message,
    },
  })
})

test('enforces DEV-STD-004 §6 log privacy policy in production and development modes', () => {
  // Given a diagnostic log entry containing approved fields, sensitive keys, nested DTOs, and a raw Error cause
  const rawCause = new Error('DB timeout at /Users/dev/app.ts for cfo@najd.example')
  const input = {
    message: 'Save failed: {code} for {cause} with email cfo@najd.example and payload {dto}',
    properties: {
      command: 'facilities.update',
      code: 'persistence__errors__conflict',
      facilityId: 'FAC-001',
      apiKey: 'sk-live-secret12345678901234',
      cause: rawCause,
      stack: 'Error: at line 1',
      dto: { borrower: 'Najd Logistics Holdings LLC', amount: 75000000 },
      note: 'Contact +966 55 123 4567',
    },
  }

  // When scrubbing for production (default) and for local development
  const production = scrubLogEntry(input)
  const development = scrubLogEntry(input, { development: true })

  // Then production strips exceptions and objects and replaces removed placeholders, while dev preserves Error shape with PII scrubbed without mutating the original
  Approval.verify(import.meta.url, 'log_entry_policy', {
    production,
    development: {
      message: development.message,
      properties: {
        ...development.properties,
        causeIsErrorInstance: development.properties.cause instanceof Error,
        causeIsSameErrorInstance: development.properties.cause === rawCause,
        cause: development.properties.cause instanceof Error ? development.properties.cause.message : development.properties.cause,
      },
    },
    originalCauseUntouched: rawCause.message,
  })
})
