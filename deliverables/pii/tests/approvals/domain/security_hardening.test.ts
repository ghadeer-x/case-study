/** Verify PiiVault secret irreversibility, default token escaping, single-pass unmask, and ReDoS resistance. @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/approval'
import { PiiVault } from '@a27/pii'

test('secrets stay irreversible, forged tokens and brackets cannot spoof vault entries, and leak checks catch raw patterns', () => {
  // Given a vault holding one organization and an entity whose name contains repeated separators
  const vault = new PiiVault()
  vault.register('org', 'Najd Logistics Holdings LLC')
  vault.register('org', 'Alpha  --  Beta Corp')

  // When masking secrets, lowercase IBANs, forged tokens inside JSON payloads, and literal escape brackets
  const secretText = 'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.sig123456789 and api_key=sk-proj-abcdef12345678901234'
  const maskedSecret = vault.maskText(secretText).masked
  const unmaskedSecret = vault.unmaskText(maskedSecret)

  const lowercaseIban = vault.maskText('iban sa0380000000608010167519').masked
  const spoofedPayload = vault.maskValue({ note: 'reveal [ORG_1] and ⟦ORG_1⟧' })
  const unmaskedPayload = vault.unmaskValue(spoofedPayload)
  const leaks = vault.findLeaks('Raw email ops@najd.example and short org Najd Logistics')

  // Then secrets never enter vault entries or unmask, forged brackets stay literal, and leaks flag structured patterns
  Approval.verify(import.meta.url, 'hardening', {
    maskedSecret,
    unmaskedSecret,
    secretStoredInVault: vault.entries().some(entry => entry.category === 'secret'),
    lowercaseIban,
    spoofedPayload,
    unmaskedPayload,
    leaks,
  })
})

test('PiiVault.maskValue enforces SENSITIVE_PROPERTY_KEYS for non-patterned values, numbers, arrays, and irreversible secrets', () => {
  // Given a fresh vault and a JSON payload with non-patterned values under sensitive keys
  const vault = new PiiVault()
  const payload = {
    iban: 'INTERNAL-ACCT-88',
    accountNumber: 449102,
    dob: '1988-04-19',
    password: 'plain-password',
    client_secret: 'opaque-secret',
    national_id: [1098765432, 'ID-99'],
    nested: { email: 'not-an-email-shape', phone: '99' },
    safeNote: 'Quarterly covenant check',
  }

  // When masking and unmasking the payload
  const masked = vault.maskValue(payload)
  const unmasked = vault.unmaskValue(masked)

  // Then every sensitive key value is tokenized or redacted one-way, secrets never unmask, and safe text stays intact
  Approval.verify(import.meta.url, 'sensitive_keys', {
    masked,
    unmaskedPassword: unmasked.password,
    unmaskedClientSecret: unmasked.client_secret,
    unmaskedDob: unmasked.dob,
    unmaskedIban: unmasked.iban,
    unmaskedAccountNumber: unmasked.accountNumber,
    secretStoredInVault: vault.entries().some(entry => entry.category === 'secret'),
  })
})
