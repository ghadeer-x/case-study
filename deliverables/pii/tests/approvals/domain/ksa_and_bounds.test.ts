/**
 * Verify AUD-PDPL-04: Arabic tatweel/diacritic entity matching, KSA National ID/Iqama/CR patterns,
 * mixed-case IBANs, unformatted/Amex Luhn cards, and recursion depth / entity cap bounds.
 * @module
 */
import { test } from 'node:test'
import { Approval } from '#tests/harness/approval'
import { PiiScrubber, PiiVault, scrubText } from '@a27/pii'

test('matches Arabic tatweel/diacritics, KSA IDs, mixed-case IBANs, and unformatted/Amex cards without false positives', () => {
  // Given a vault holding Arabic organization names without diacritics or tatweel
  const vault = new PiiVault()
  vault.register('org', 'شركة نجد للخدمات اللوجستية')
  vault.register('org', 'بنك الواحة التجاري')

  // When masking Arabic text with tatweel/diacritics, bare & labeled KSA IDs, mixed-case IBAN, and Luhn/non-Luhn cards
  const arabicObfuscated = vault.maskText('لشَركـة نَجْـد للخدمات اللُّوجستيّة في بـنـك الـواحَـة التِّجاري').masked
  const ksaLabels = scrubText('الهوية الوطنية: 1098765432، رقم الإقامة 2045678912، السجل التجاري: 4030123456')
  const ksaBare = scrubText('NID 1023456789, Iqama 2098765432, Arabic digits ١٠٢٣٤٥٦٧٨٩, amount SAR 75,000,000 on 2025-12-31')
  const mixedIban = scrubText('Transfer to Sa0380000000608010167519 today')
  const cards = scrubText('Visa 4111111111111111, Amex 378282246310005, Amex2 3782-822463-10005, non-card ref 4111111111111112')

  // Then obfuscated Arabic entities, KSA IDs, mixed-case IBAN, and valid cards are masked while amounts, dates, and invalid Luhn refs stay intact
  Approval.verify(import.meta.url, 'ksa_patterns', {
    arabicObfuscated,
    ksaLabels,
    ksaBare,
    mixedIban,
    cards,
  })
})

test('enforces recursion depth cap in PiiVault and PiiScrubber and entity cap in PiiScrubber', () => {
  // Given a 50-level deeply nested payload and a PiiScrubber capped at 2 entities
  let deep: Record<string, unknown> = { leaf: 'cfo@najd.example' }
  for (let i = 0; i < 50; i++) deep = { child: deep }

  const vault = new PiiVault()
  const scrubber = new PiiScrubber({ maxEntities: 2 })
  scrubber.register('person', 'First Person')
  scrubber.register('person', 'Second Person')
  scrubber.register('person', 'Third Person Beyond Cap')

  // When masking/scrubbing deeply nested structures and testing the entity cap
  const vaultDeep = JSON.stringify(vault.maskValue(deep))
  const scrubberDeep = JSON.stringify(scrubber.scrubValue(deep))
  const cappedText = scrubber.scrubText('Met First Person, Second Person, and Third Person Beyond Cap')

  // Then recursion halts cleanly at [MaxDepth] without stack overflow and entity storage stays bounded
  Approval.verify(import.meta.url, 'safety_bounds', {
    vaultHitMaxDepth: vaultDeep.includes('[MaxDepth]'),
    vaultLeakedLeafEmail: vaultDeep.includes('cfo@najd.example'),
    scrubberHitMaxDepth: scrubberDeep.includes('[MaxDepth]'),
    scrubberLeakedLeafEmail: scrubberDeep.includes('cfo@najd.example'),
    cappedText,
  })
})
