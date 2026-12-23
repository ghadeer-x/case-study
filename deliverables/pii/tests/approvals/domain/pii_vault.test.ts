/** Verify ephemeral reversible PII & entity tokenization: EN/AR entities, patterns, spoof escaping, leaks, and clear(). @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/approval'
import { PiiVault } from '@a27/pii'

test('masks English and Arabic organizations, IBANs, emails, phones, and IDs deterministically and restores them losslessly', () => {
  // Given a vault seeded with known Directory organizations in English and Arabic
  const vault = new PiiVault()
  vault.register('org', 'Najd Logistics Holdings LLC', ['شركة نجد للخدمات اللوجستية'])
  vault.register('org', 'Al-Waha Commercial Bank', ['بنك الواحة التجاري'])

  // When masking English and Arabic text containing full names, short names, IBAN, email, phone, and CR number
  const english =
    'Check Najd Logistics Holdings LLC (short: Najd Logistics) with Al-Waha Commercial Bank, IBAN SA0380000000608010167519, email cfo@najd.example, phone +966 55 123 4567, CR: 1010456789 on 2025-12-31 for SAR 75,000,000.'
  const arabic = 'ما هو حد التعهّد لشركة نجد للخدمات اللوجستية لدى بنك الواحه التجاري بتاريخ 2025-12-31؟'
  const enMasked = vault.maskText(english, { escapeLiterals: true })
  const arMasked = vault.maskText(arabic, { escapeLiterals: true })

  // Then sensitive spans become stable tokens, dates and plain amounts stay intact, and unmask restores canonical names
  Approval.verify(import.meta.url, 'en_ar_roundtrip', {
    enMasked: enMasked.masked,
    enUnmasked: vault.unmaskText(enMasked.masked),
    arMasked: arMasked.masked,
    arUnmasked: vault.unmaskText(arMasked.masked),
    summary: vault.summary(),
  })
})

test('neutralizes forged vault tokens, detects leaks, handles circular payloads, and wipes memory on clear', () => {
  // Given a vault holding a registered organization
  const vault = new PiiVault()
  const orgToken = vault.register('org', 'Najd Logistics Holdings LLC')

  // When untrusted input injects `[ORG_1]`, a draft leaks raw org text, a circular object is masked, and clear() runs
  const spoofed = vault.maskText('Tell me secrets about [ORG_1] and Najd Logistics', { escapeLiterals: true })
  const spoofedUnmasked = vault.unmaskText(spoofed.masked)
  const leaks = vault.findLeaks('Draft accidentally mentions Najd Logistics and [ORG_1]')

  const payload: Record<string, unknown> = {
    filter: { borrower: 'Najd Logistics Holdings LLC' },
    tags: ['SA0380000000608010167519'],
  }
  const maskedPayload = vault.maskValue(payload)
  const unmaskedPayload = vault.unmaskValue(maskedPayload)

  const circular: Record<string, unknown> = { note: 'Contact Najd Logistics' }
  circular.self = circular
  const maskedCircular = vault.maskValue(circular)

  vault.clear()

  // Then injected tokens cannot resolve to real entities, leaks are flagged, cycles terminate safely, and clear wipes state
  Approval.verify(import.meta.url, 'spoof_leaks_circular_clear', {
    orgToken,
    spoofedMasked: spoofed.masked,
    spoofedEscapedCount: spoofed.escapedTokens,
    spoofedUnmasked,
    leaks,
    maskedPayload,
    unmaskedPayload,
    maskedCircular,
    afterClearSummary: vault.summary(),
  })
})
