# @a27/document-extraction

Reads a credit document and proposes structured records, with the exact passage behind every value. A person confirms the proposal, and the host saves it through its own record Actions, all or nothing.

The package knows no business. Private Credit's Facilities rules plug in as a **context** (`../private_credit/src/extraction/`). The host plugs in its PDF reader, installed blueprints, record batch and file store through four ports.

The design is described in [DESIGN.md](DESIGN.md).

## What it guarantees

- Every value cites a span (`page`, `start`, `end`, `quote`), and the quote must equal the page text. Output that cites text not on the page is rejected.
- Missing, conflicting and low-confidence terms (below `0.9`) go to a person with every finding and passage. They are never filled with a guess.
- Every required term the blueprint names, and that no rule found, is asked for.
- An amendment is saved only against the agreement it was compared with.
- A save checks everything before it writes, and then writes everything or nothing.
- Amounts, rates and ratios stay exact decimal strings. No floating point.

The extraction itself is deterministic: lexicon matching and strict parsers. No language model is called. OCR recognition runs in the host. This package assembles the OCR words and keeps their confidence and coordinates.

## Setup

Requirements: Node.js 24+, pnpm.

```bash
pnpm install          # from the repository root
cd deliverables/document_extraction
pnpm check            # tsc
pnpm test             # node --test over tests/approvals
```

## Usage

```ts
import {
  ExtractionRegistry, registerContexts, triageDocument, suggestDocumentKinds,
  proposeTerms, importDocument, decisionKey,
} from '@a27/document-extraction'
import { facilitiesContext } from '@a27/private-credit'

const registry = new ExtractionRegistry()
const registered = registerContexts(registry, [facilitiesContext])   // all or nothing
if (!registered.ok) throw registered.error

// 1. Read the file (host adapter), then check that it is usable
const read = await reader.read(chosenFile)                         // DocumentReader port
if (!read.ok) return read
const document = read.value
const triage = triageDocument(document.text)                       // ready | unreadable | non_contract | compound_review

// 2. Suggest the kind. A person confirms it.
const kinds = suggestDocumentKinds(registry, installed, document.text)

// 3. Propose. Nothing is saved.
let proposal = proposeTerms(registry, installed, document.text, 'amendment_letter')
// For a letter: once the person names the agreement, propose again beside it
proposal = proposeTerms(registry, installed, document.text, 'amendment_letter', { record: agreementId, known })

// 4. The person answers every review and names every referenced record
const decisions = {
  references: { [decisionKey(record, 'relationship:facilities.amendment.agreement')]: agreementId },
  reviews:    { /* decisionKey → value, chosen record, or null to leave a non-required term empty */ },
}

// 5. Keep the file and save the records in one batch
const saved = await importDocument(registry, installed, batch, files,
  { requestId, proposal, decisions, document, library })
```

`installed`, `batch`, `files` and `reader` are the host's implementations of `InstalledBlueprints`, `RecordBatch`, `DocumentFiles` and `DocumentReader` (`src/application/ports/outbound/`). Use `saveProposal` instead of `importDocument` to save records without keeping a file.

Every call returns a `Result`. A failure carries a stable code, `document_extraction__errors__<code>`. See [DESIGN.md §15](DESIGN.md#15-error-codes).

## Layout

| Folder | Holds |
| --- | --- |
| [src/domain/contracts](src/domain/contracts/) | The extension point: context, document kinds, extractors, resolvers, trail, citations, Library and party register. Shape and binding checks. |
| [src/domain/text](src/domain/text/) | Page text and origin, exact spans, page quality and triage, layout and highlights, the Digital Page view, source file revision, party name matching. |
| [src/domain/clauses](src/domain/clauses/), [lexicon](src/domain/lexicon/), [parsers](src/domain/parsers/) | Clause tree, wording matcher, and value parsers (money, rate, ratio, date, duration, clause reference, party definition). |
| [src/domain/engine](src/domain/engine/) | Running the rules, unmet requirements, the review policy, the proposal, the save plan, and which side of an agreement the tenant is on. |
| [src/application](src/application/) | Registry, the propose, save and import commands, and the outbound ports. |
| [src/adapters](src/adapters/) | OCR word assembly, shared by the browser and the headless reader. |
| [tests](tests/) | Approval tests with no Suite, plus the Najd fixture (Appendix A). |

`src/domain` reads no storage, clock or network. Everything it needs comes in as arguments.

## Adding a business context

1. In the package that owns the business, write its document kinds, its lexicon (`en`, `ar`), its extractors and its resolvers. Follow `../private_credit/src/extraction/`.
2. Export them with `defineContext`. Name the blueprint by its permanent ID, and each target by its qualified name (`property:facilities.facility.currency`). Declare every review reason in English and Arabic in `reading.reasons`. If a document changes a saved record, declare `reading.refersTo`.
3. Give each rule a `key` and a `version`. Raise the version whenever its output can change: saved evidence keeps the version that produced it.
4. Add the context to the host's list. `registerContexts` refuses a malformed context and registers none of the list.

A rule is a pure function. It must cite only text on the page, and it should return a `gap` with a declared reason rather than a guess.

## Tests

```bash
pnpm test
```

Approval tests compare results with reviewed snapshots in `tests/approvals/domain/approved/`. When a change is intended, review the diff and approve it with `.approval_tests_temp/approve_all.py`. The scenarios are listed in [tests/approvals/domain/_index.md](tests/approvals/domain/_index.md).

Related:

- Tests that run the real Facilities rules: `@a27/private-credit`.
- Accuracy against the golden corpus (FAC-001 to FAC-005): `@a27/eval`, with `pnpm eval:run` from the root.

## Known limitations

- A paragraph that continues onto the next page is split per page.
- Rule confidence is not calibrated in this package. `@a27/eval` measures accuracy.
- The checks run wherever the host runs this package, and protect nothing against someone who controls that machine. The host's record Actions enforce permissions.

More in [DESIGN.md §14](DESIGN.md#14-known-gaps).
