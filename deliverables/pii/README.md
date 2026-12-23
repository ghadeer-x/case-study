# `@a27/pii`

Dynamic in-transit PII and secret scrubbing for AI payloads, logs, and telemetry.

**Terminology:** `@a27/pii` is a **PII Scrubber** — it masks or removes sensitive data dynamically in transit (AI requests/responses, diagnostic logs, telemetry). Permanent removal of data from static documents or storage belongs to a separate redaction service.

## Exports

- **`PiiVault`** — Ephemeral, in-memory **reversible** session tokenizer (`[ORG_1]`, `[IBAN_1]`, etc.) for AI/LLM transit. Supports English and Arabic entity normalization, legal-form stripping, Arabic proclitics, longest-match ordering, literal token spoof neutralization (`⟦...⟧`), leak detection, and explicit `clear()`.
- **`PiiScrubber`**, **`scrubText`**, **`scrubValue`**, **`scrubLogEntry`** — **Irreversible** one-way scrubbers for logs and diagnostics. Never keep a reverse lookup table in memory. Scrubs structured PII (IBAN, email, phone, CR/Iqama/NID), credentials/secrets (Bearer tokens, JWTs, API keys, inline `password=`/`token=`/`api_key=`), sensitive property keys, circular structures, and enforces log privacy rules (stripping exception fields and non-primitive objects outside local development).

## Rules

- Zero runtime dependencies; portable across browser, CLI, and server gateways.
- Never mutates caller-supplied objects or `Error` instances.
- Local browser execution simulates the server gateway and does not protect against someone who controls the device.
