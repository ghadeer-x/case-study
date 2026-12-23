# Document extraction: design

Status: implemented for English and Arabic facility agreements and amendment letters, through the Private Credit context. Package: `@a27/document-extraction`.

## 1. Problem

A lender sends a facility agreement and its amendment letters. Downstream covenant monitoring needs the terms as structured records it can trust: each value with the passage that supports it, each amendment applied to the right term, and nothing guessed.

The cost of an error is lopsided. A slow review costs minutes. A wrong value accepted silently, such as a waiver carried past its expiry or an invented maturity date, becomes a missed breach. So the design aims for **no silent errors**, not for the highest automatic fill rate.

## 2. Goals and non-goals

**Goals**
- Turn a document's text into a **proposal**: the records it would create, the values that are settled, and every term that needs a person.
- Back every value with an **exact passage** of the exact file revision, checked against the page text.
- Treat **missing, conflicting and uncertain** terms as first-class output, never as a guess.
- Save a reviewed proposal **all or nothing**, through the host's own record Actions and permission checks.
- Stay **business-neutral**: the package knows no facility terms. A business context brings its wording and rules.

**Non-goals (owned elsewhere)**
- Facility business rules (who may be borrower and lender, covenant semantics). The Suite blueprint and its Actions own them.
- Effective-dated covenant state over time. Private Credit's domain layer owns it.
- PDF rendering and OCR recognition. The host runs them and passes text runs in. This package assembles and checks them.
- Storage, permissions and the audit log. The host binds them through ports.
- Scoring accuracy. The `@a27/eval` package scores the context against the golden corpus.

## 3. Where it sits

```mermaid
flowchart LR
  subgraph Host["Host (app or CLI)"]
    Reader["PDF reader + OCR<br/>(DocumentReader)"]
    Suite["Installed blueprints + grants<br/>(InstalledBlueprints)"]
    Batch["Record Actions in one batch<br/>(RecordBatch)"]
    Files["File store<br/>(DocumentFiles)"]
  end
  subgraph Pkg["@a27/document-extraction"]
    Text["Text, spans, clauses,<br/>parsers, lexicon"]
    Engine["Engine: run rules,<br/>review policy, save plan"]
    Registry["Registry + commands"]
  end
  Context["Business context<br/>(Private Credit facilities)"]
  Reader --> Text --> Engine
  Context -- defineContext --> Registry
  Registry --> Engine
  Suite --> Registry
  Engine --> Batch
  Registry --> Files
```

The dependencies point inwards. `src/domain` has no I/O: no storage, clock or network. `src/application` holds the commands and the four outbound ports. The only adapter, `src/adapters/ocr.ts`, turns recognized OCR words into text runs and is shared by the browser and the headless reader.

## 4. Pipeline

1. **Read.** The host's `DocumentReader` returns a `StoredDocument`: bytes, `DocumentText` page by page (each page marked `native` or `ocr`) and the layout boxes. The revision is `sha256:<hash of the bytes>`.
2. **Triage** (`document_triage.ts`, `page_quality.ts`). Each page is `usable`, `empty` or `corrupted` (broken font mapping, garbled embedded OCR, watermark only). The document gets an intake status: `ready`, `unreadable`, `non_contract` (programme or grant document) or `compound_review` (several agreements in one file). Only `ready` goes on without a person.
3. **Suggest the document kind.** Each context's `DocumentKind.recognize` scores the text. **A person confirms the kind** before any rule runs.
4. **Split clauses** (`clause_tree.ts`). Numbered paragraphs and lettered parts, with exact page offsets. A paragraph with parts also yields its lead-in (`5/lead`) and tail (`5/tail`), so every character belongs to exactly one leaf.
5. **Bind contexts** (`bind_context.ts`). Each target is resolved to its permanent ID in the blueprint installed **now**, after a permission check. A missing or renamed member makes the context unavailable, and the proposal reports it as `skipped`.
6. **Run extractors** clause by clause, over leaf clauses only. A rule reads one clause, can look up its parent through `input.clause`, and can ask whether an attachment such as "Schedule 2" is included.
7. **Run resolvers** over all candidates of the context: scope terms to a facility, link an amendment to the limit it overrides, compare with the saved agreement, or turn a disagreement into a gap. A resolver returns only what it **adds or withdraws**.
8. **Add unmet requirements** (`requirements.ts`). Each member the blueprint requires and no rule mentioned becomes a `missing` gap. So does each related record the blueprint expects, such as an agreement with no covenants found.
9. **Apply the review policy** (`review_policy.ts`) to produce the `Proposal`.
10. **Review.** A person answers every review and names the record behind every reference, such as which Directory organization the borrower is.
11. **Plan and save** (`save_plan.ts`, `save_proposal.ts`, `import_document.ts`). All checks run before any write. The steps go to `RecordBatch.save` as one batch.

## 5. Data model

| Type | Holds | Key rule |
| --- | --- | --- |
| `Span` | `page`, `start`, `end`, `quote` | `quote` must equal the page text between the offsets. `verifySpan` refuses any span that disagrees. |
| `Candidate` | A `value`, a `link` or a `gap`, on a `RecordKey` (object + key in this document) | Carries no provenance of its own. The engine stamps it. A value worked out from a passage, not stated in it, is marked `derived`. |
| `Provenance` | context, `rule@version`, stage (`extractor`, `resolver`, `blueprint`) | Stamped by the engine, so a rule cannot claim to be another. |
| `Finding` | value or link, all supporting spans, best confidence, provenance | The same value from several passages merges into one finding with all of its evidence. |
| `ProposedRecord` | settled values and links | A value under review is **withheld** from its record. |
| `ReviewNeed` | gap kind, `required` flag, every finding, reasons, gap evidence | Required terms cannot be left empty at save. |
| `Proposal` | revision, kind, `beside`, records, reviews, `rejected`, `withdrawn`, `skipped` | Nothing a rule produced disappears: broken output is `rejected`, removed output is `withdrawn` with who removed it. |
| `Decisions` | `references` (record chosen for each named party/record), `reviews` (answer or `null`) | Keyed by `decisionKey(record, target)`. An answer that matches no question is refused. |
| `SaveStep` | ref, object ID, Action ID, values | Values link to other steps by `{ ref }` or to existing records by `{ record }`. |
| `Trail` / `Citations` | Evidence and open-item records saved beside the proposal, and their reverse reading | A trail is a pure function of the reviewed proposal, writes only into its own blueprint, and links only to targets the plan hands it. |

History is not modelled here. Each record saved through the batch carries its document revision (`sourceRevision`), each value's evidence record carries rule version and confidence, and the host's Actions write the audit log.

## 6. Key decisions

| Decision | Why | Trade-off |
| --- | --- | --- |
| **Rules, not a model, read the terms** (lexicon + exact parsers) | Same input, same output, and a reviewer can read why a rule fired. Numbers, dates and rates are where model errors are most expensive. | Lower recall on unusual drafting. Anything a rule misses becomes a visible gap (see the next row), not a silent miss. |
| **The blueprint, not the rules, decides what must be present** | A new rule needs no code to report what it missed. The requirements step asks for every required member nobody found. | A thin rule set produces many review items. That is honest, but it costs reviewer time. |
| **Exact, verified spans** | The quote, not a highlight rectangle, is the evidence. A rule or resolver that cites text not on the page is rejected, so no one can invent a quote. | Rules must work on raw page text with its line breaks. Text is never cleaned in a way that moves offsets. |
| **Conflict keeps both, uses neither** | Different values for one field go to a person with all findings and passages. | Seemingly obvious cases still need a click. |
| **Values under review are withheld** | A record never holds a value nobody confirmed. | The proposed record looks emptier until review ends. |
| **Decimals stay strings** | No floating point for amounts, rates or ratios: `"3.50"` stays `"3.50"`, 3.25% becomes `"325"` bps exactly. | Callers parse to a decimal type when they compute. |
| **Bind at the moment of use** | Grants and installed blueprints can change after start-up. Proposals and saves bind again and re-check permission. | A context can become unavailable mid-session, and is reported, not hidden. |
| **Revision = SHA-256 of the bytes** | Text, citations and Library entry always refer to the same file. Keeping the same bytes twice changes nothing. | A re-scan of the same paper is a new revision. |
| **All or nothing** | Every check runs before any write. A refused save names the failing record and writes nothing. If the batch cannot store the file in the same transaction, a file this import added is removed again. | The host's batch must be atomic and idempotent by `requestId`. |
| **A rule failure is contained** | A rule that throws loses only its own output, recorded in `rejected`. The other rules still run. | A broken rule shows up as more review items, so it must be watched. |
| **Party matching suggests, a person decides** | Names are folded (case, punctuation, Arabic letter variants, legal forms like "LLC" or "ذ.م.م"). One match, several close ones or none is only a suggestion. A new party gets its name and nothing else, and only through a relationship the context opens to its register. | One more decision per party at review. |

## 7. Confidence and review routing

- Each rule sets a confidence from 0 to 1 for its own match: for example, lower for a lexicon hit that needed an OCR edit allowance, or for a value worked out rather than stated.
- `REVIEW_BELOW = 0.9`. A settled value below it becomes `uncertain`.
- Gap precedence on one field: `conflict`, then `uncertain`, then `missing`. A gap beside a value, such as a hedged "approximately", sends the value to review.
- **Confidence describes the rule's match, not whether the term is binding**, and it is not calibrated in this package. Calibration and accuracy are measured by `@a27/eval` on the golden corpus, where the most important count is `silent` (stated in the documents, nobody told).

## 8. Amendments

An amendment letter is read on its own and then **beside the saved agreement it changes**:

1. The context declares `reading.refersTo`, for example the relationship from amendment to agreement and the covenants read with the agreement.
2. A person names the agreement. The host reads it, and its related records, for that person only. It reaches resolvers as `known`. Extractors never see it.
3. Resolvers compare the letter with `known` and raise declared reasons, such as a letter dated before its agreement or a clause number that belongs to another covenant.
4. The proposal records `beside`. At save, a reference to any other agreement is refused with `not_compared`, because that contradiction was never shown to the person.

Resolving which threshold is in effect on a given test date belongs to Private Credit's domain layer, which uses the saved limits and their effective periods.

## 9. Text and OCR

- A page keeps its origin (`native` or `ocr`). OCR text belongs to the revision that produced it, so a citation always points at the text it quoted.
- `assemblePage` builds page text and boxes from runs in reading order. Arabic presentation-form glyphs are normalized (NFKC) inside each run, so offsets stay inside that run.
- `readOcrWords` keeps word confidence and source coordinates. It re-reads formatted figures and low-confidence digits in isolation, up to a fixed budget, and never overwrites the first reading or its box.
- Highlights are cut at measured character edges when available, otherwise in proportion. This is only a display aid: the quote is the evidence.
- The Digital Page view (`digital_page.ts`) is derived and read-only. For every block, `page.text.slice(start, end) === block.text`.

## 10. Failure modes

| Failure | What happens |
| --- | --- |
| Rule cites text that isn't on the page | Candidate rejected (`invalid_span`), shown in `rejected` |
| Rule writes a target it didn't declare, or onto the wrong object | Rejected (`undeclared_target`, `wrong_record`) |
| Rule throws | Its output for that clause is lost and reported (`rule_failed`). Other rules run. |
| Two passages give different values | `conflict` review with both findings |
| Required term not found | `missing` review. Save refused until answered, and it cannot be answered with "leave empty". |
| Referenced schedule not attached | Context raises a gap with a declared reason. A line that could be either a heading or a wrapped reference counts as absent, so a person looks. |
| Ambiguous date (`03/04/2026`), `$` alone, rate range, words ≠ figures in a period | Parser refuses. The rule turns it into a gap. |
| Scanned or broken text layer | Page marked `empty` or `corrupted` and sent to OCR. The document can be stopped at triage. |
| Amendment saved against an agreement it wasn't compared with | Save refused (`not_compared`) |
| Stale or mistyped decision | Save refused (`unknown_decision`) |
| Link cycle between proposed records | Save refused (`link_cycle`) |
| Grant revoked or blueprint changed between propose and save | Save binds again and refuses (`forbidden`, `unknown_target`) |
| Batch refuses one step | Nothing written. The error names the record. A file this import added is removed again. |

## 11. Trust boundary

- The package's checks run wherever the host runs it, often on the user's device. **They protect nothing against someone who controls that device.** Authority stays with the host's record Actions, which repeat the permission, value and relationship checks on the server side of the batch.
- The package makes no network calls and sends no text to any external service. Where the PDF reader and OCR run, and whether that is inside KSA, is the host's decision.
- Known records reach rules only as the host reads them for the current person, so a rule sees no more than that person may read.

## 12. Extending

**A new business context.** In the package that owns the business, define document kinds, lexicon (`en`, `ar`), extractors and resolvers, plus `saving` (source revision, source link, party register, trail, citations). Then register it with `defineContext`. `validateContext` checks the shape at registration: keys, versions, every target inside the context's own blueprint, and declared reasons in both languages. See `../private_credit/src/extraction/`.

**A model-based reader (not built).** It would be one more `Extractor` or `Resolver` under the same contract: declared targets, a version, and candidates whose spans must verify against the page. The engine already rejects any quote not on the page and stamps provenance, so a model's output would get the same review routing as a rule's. A model would only propose. It would never settle a value the policy sends to review.

## 13. Testing

Approval tests in `tests/approvals/domain/` (Node test runner + `@approval-tests/approvals`). They run without any Suite, against reviewed snapshots in `approved/`:

- **Contracts:** context shape, extractor versions, target ownership, exact spans.
- **Text:** page text, clauses (including the Najd agreement), Digital Page projection, lexicon matches.
- **OCR:** raster bounds, retry budget, word confidence and coordinates kept.
- **Parsers:** money, rate, ratio, date, duration, word amounts, clause references, party definitions, with refusal of ambiguous input.
- **Party names:** folding and match classes.
- **Save plan:** record order, source revision, trail limits, file first, party creation restricted to declared relationships.

Tests that run the real Facilities rules live in `@a27/private-credit`. End-to-end accuracy is scored by `@a27/eval`.

## 14. Known gaps

- A paragraph that continues onto the next page is split per page (`clause_tree.ts`).
- Confidence values are set per rule and are not calibrated here.
- `DocumentKind` recognition is a score. Compound files depend on triage and a person.
- Range references ("clauses 5 to 8") give only the two ends. The resolver decides what lies between.
- Two-digit years are not read.

## 15. Error codes

All failures are `document_extraction__errors__<code>` (`extraction_errors.ts`). A refusal changes no registration, proposal or record. Groups:

- **Context:** `invalid_context`, `empty_context`, `duplicate_context`, `duplicate_document`, `unknown_document`, `duplicate_extractor`, `invalid_version`, `invalid_target`, `foreign_target`
- **Binding:** `forbidden`, `unknown_blueprint`, `unknown_target`
- **Parsing:** `no_match`, `invalid_number`, `ambiguous_currency`, `ambiguous_rate`, `ambiguous_date`, `invalid_date`, `unsupported_ratio`, `conflicting_duration`, `unsupported_language`
- **Rule output:** `invalid_span`, `rule_failed`, `undeclared_target`, `wrong_record`, `invalid_candidate`
- **Save:** `unresolved_reference`, `undecided_review`, `unknown_decision`, `not_compared`, `link_cycle`, `unknown_action`, `unknown_record`, `save_refused`
- **Source:** `unreadable_document`, `library_unavailable`, `register_unavailable`, `invalid_source`, `file_unavailable`
