/** Verify that only a candidate passing the IBAN checksum is masked as an IBAN, so a record id never takes an IBAN's token. @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/approval'
import { PiiVault, scrubText } from '@a27/pii'

test('a real IBAN keeps the first IBAN token and is masked without the word after it, while a UUID tail and a broken checksum stay as written', () => {
  // Given a message that names a record id whose tail looks like a lowercase IBAN before it names a real IBAN
  const vault = new PiiVault()
  const message = 'Task 019b4a3e-5d3f-7a12-af52-c97bbead6f18 pays sa0380000000608010167519, not SA0380000000608010167518'

  // When masking the message and unmasking a reply that names the first IBAN token
  const masked = vault.maskText(message).masked
  const reply = vault.unmaskText('Confirmed [IBAN_1].')

  // And when a lowercase IBAN is followed by a word, in a log line and in a message to a model
  const followed = 'pay sa03 8000 0000 6080 1016 7519 today'
  const logLine = scrubText(followed)
  const modelText = new PiiVault().maskText(followed).masked

  // Then only the real IBAN is masked, the reply names it rather than the record id, and the word after an IBAN stays
  Approval.verify(import.meta.url, 'checksum', { masked, reply, logLine, modelText })
})
