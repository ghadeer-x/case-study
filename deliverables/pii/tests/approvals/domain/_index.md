# PII Scrubber domain scenarios

| Scenario | File | Verifies |
| --- | --- | --- |
| Reversible PII & entity session vault | [pii_vault.test.ts](pii_vault.test.ts) | EN/AR entities, IBAN/email/phone/ID/secret patterns, longest-match, spoof neutralization, leak detection, circular-safe payloads, and `clear()` |
| Irreversible one-way scrubber & log privacy policy | [pii_scrubber.test.ts](pii_scrubber.test.ts) | One-way PII/secret scrubbing, registered entity masking without reverse map, circular & `Error` value scrubbing, sensitive keys, and DEV-STD-004 §6 production vs development log rules |
| IBAN checksum | [iban_checksum.test.ts](iban_checksum.test.ts) | Only a candidate passing the ISO 13616 mod-97 check is masked as an IBAN, so a UUID tail never takes an IBAN token and a reply naming `[IBAN_1]` restores the real IBAN, and a spaced lowercase IBAN is masked without the word after it |
| Security hardening & sensitive keys | [security_hardening.test.ts](security_hardening.test.ts) | Irreversible secrets, spoofed tokens/brackets, leak checks, and `SENSITIVE_PROPERTY_KEYS` enforcement in `PiiVault.maskValue` for non-patterned strings, numbers, arrays, and nested objects |
| KSA patterns & safety bounds | [ksa_and_bounds.test.ts](ksa_and_bounds.test.ts) | Arabic tatweel/diacritic entity matching, bare & Arabic-labeled KSA National ID/Iqama/CR detection, mixed-case IBANs, Luhn-validated unformatted 16-digit & Amex cards, recursion depth cap, and `PiiScrubber` entity cap |
