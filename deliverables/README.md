# A27 Deliverables — Architecture, Components & Decision Records

> **Scope:** Self-contained engineering packages, evaluation corpus, and executive deliverables for **Stage 2 · Structure & Review** of the A27 Private Credit Lifecycle (*Facility Terms Extraction & Review*).  
> **Prototype Boundary:** The companion `ugly_skeleton/app` UI host runs **purely client-side in the browser** (local IndexedDB) **strictly for domain modeling and workflow prototyping** — never as a production security boundary. All `deliverables/` packages are pure, host-agnostic TypeScript built to move behind server-side APIs, PostgreSQL, and server-enforced access control in production.  
> **Core Engineering Invariant:** *No silent errors.* A failure may slow a review, trigger a hold, or raise a missing-document request — it must never pass silently into an approved credit record.

---

## Executive Snapshot (Verified on This Checkout)

| Dimension | Measured State |
| :--- | :--- |
| **Package isolation** | **10 self-contained TypeScript packages** inside `deliverables/` (zero workspace links to `ugly_skeleton/`) |
| **Type safety & tests** | **`pnpm check:deliverables`** clean · **`173/173` automated tests passing** across all packages |
| **Golden evaluation (`FAC-001`–`FAC-005`)** | **`5/5` scenarios pass · `269/269` exact facts · `0` silent · `0` invented · `233/233` quotes verified** |
| **Public stress set (10 real-world documents)** | **`10/10` safe · `17/17` cited quotes verified · `0` invented** (conservative recall by design; see [Known Boundaries](#known-boundaries--next-builds)) |
| **Workflow & domain documentation** | 1 canonical workflow & 15 scenarios ([WORKFLOW_AND_SCENARIOS.md](docs/WORKFLOW_AND_SCENARIOS.md)), bilingual taxonomy explorer, Part 1 & Part 2 outlines |

---

## 1. System Architecture & Component Relationships

`deliverables/` is structured as a **layered modular TypeScript monolith** following strict inward dependency boundaries (Hexagonal / Ports-and-Adapters). Domain packages carry zero storage, clock, or network dependencies so the exact same code runs in the command line, automated evaluations, browser review host, or a future server deployment.

```mermaid
flowchart TB
  subgraph L4["Layer 4 · Entry Points & Verification"]
    CLI["@a27/cli<br/>Command-line invoker"]
    EVAL["@a27/eval<br/>Golden corpus, generator & scorer"]
    TEST["@a27/testing<br/>Approval-test harness (dev)"]
  end

  subgraph L3["Layer 3 · Credit Domain & Extraction Engine"]
    PC["@a27/private-credit<br/>Facilities context, policies & effective-date logic"]
    DE["@a27/document-extraction<br/>Business-neutral extraction engine & review policy"]
  end

  subgraph L2["Layer 2 · Ontology, Suites & Business Rules"]
    SUITES["@a27/suites<br/>Bilingual YAML definitions & compiler"]
    BR["@a27/business-rules<br/>Declarative rule model & evaluator"]
    SDK["@a27/ontology-sdk<br/>Typed contracts, Money & binding types"]
  end

  subgraph L1["Layer 1 · Core Primitives & Privacy"]
    CORE["@a27/core<br/>Result, ports, commands & event channel"]
    PII["@a27/pii<br/>In-transit privacy vault & log scrubber"]
  end

  CLI --> EVAL
  CLI --> CORE
  EVAL --> PC
  EVAL --> DE
  EVAL --> SUITES
  EVAL --> SDK
  EVAL --> CORE

  PC --> BR
  PC --> DE
  PC --> SDK
  PC --> CORE
  DE --> CORE

  BR --> SDK
  SUITES --> SDK
  SDK --> CORE
  CORE --> PII

  EVAL -. tests .-> TEST
  PC -. tests .-> TEST
  BR -. tests .-> TEST
  CORE -. tests .-> TEST
  PII -. tests .-> TEST
```

*Solid arrows = runtime dependencies; dashed arrows = test-only (`devDependencies`) harness usage.*

### End-to-End Execution Pipeline

```text
Credit PDF / Scan (bytes + SHA-256 revision)
  └─► @a27/document-extraction   Triage quality → Split clause tree → Run extractors & resolvers
        ▲                        Enforce exact quote verification → Apply review policy → Proposal
        │ plugs in as context
  @a27/private-credit            English/Arabic lexicon, Facilities extractors, credit policies,
        │                        and termInForce(original, changes, date) temporal resolver
        ▼
  @a27/suites + @a27/ontology-sdk + @a27/business-rules
        │                        Validate against compiled bilingual blueprint, exact Money values,
        │                        and versioned policy rules (nothing saved before human review)
        ▼
  Maker (Layla) triages exceptions & missing-document requests ─► Checker (Tariq) approves / holds / returns
        │
        ▼
  @a27/eval + @a27/cli           Deterministic field-level scoring & release gating (exit 1 on failure)
```

---

## 2. Private Credit Domain Model (UML)

`@a27/private-credit` implements typed domain classes bound at compile time to the compiled Private Credit Suite (`ObjectContract<...>`). Every monetary amount is an immutable minor-unit `Money` value, and every extracted term links to immutable `TermEvidence` and `ReviewItem` records through the shared `AgreementTerm` interface.

```mermaid
classDiagram
  direction LR

  class Agreement {
    +RecordId id
    +CalendarDay agreement_date
    +string governing_law
    +AgreementState state
  }

  class AgreementParty {
    +RecordId id
    +PartyRole role
    +RecordId organization
  }

  class Facility {
    +RecordId id
    +string facility_name
    +DrawStructure draw_structure
    +FinancingForm financing_form
    +Money commitment
    +CalendarDay utilisation_date
    +CalendarDay maturity_date
    +string maturity_definition
  }

  class PricingTerm {
    +RecordId id
    +RateType rate_type
    +string benchmark
    +Decimal margin_bps
  }

  class MarginStep {
    +RecordId id
    +Decimal margin_bps
    +string condition
  }

  class Covenant {
    +RecordId id
    +string metric
    +Comparison operator
    +string test_frequency
    +string test_basis
  }

  class CovenantLimit {
    +RecordId id
    +Decimal threshold
    +CurrencyCode currency
    +CalendarDay effective_date
    +CalendarDay end_date
    +CalendarDay[] test_dates
    +amount() Money
  }

  class Security {
    +RecordId id
    +string asset_type
    +string description
    +string ranking
  }

  class Amendment {
    +RecordId id
    +CalendarDay letter_date
    +CalendarDay effective_date
  }

  class TermChange {
    +RecordId id
    +ChangedTerm changed_term
    +Decimal margin_bps
    +Money commitment
    +CalendarDay maturity_date
    +CalendarDay effective_date
    +CalendarDay end_date
  }

  class TermEvidence {
    +RecordId id
    +string field
    +string value
    +Percent confidence
    +string document_revision
    +number page
    +string quote
  }

  class ReviewItem {
    +RecordId id
    +GapKind kind
    +string reason
    +ReviewState state
  }

  class DomainResolvers {
    <<service>>
    +termInForce(original, changes, day) TermInForce
    +supersededChanges(changes) Set
    +effectiveLimit(limits, day) SelectedLimit
    +assessRatio(observed, op, threshold) Outcome
    +letterPredates(letterDate, agreementDate) Contradiction
    +citesAnotherCovenant(cited, covenant, all) Contradiction
  }

  class CovenantTest {
    +RecordId id
    +CalendarDay test_date
    +Decimal observed
    +Outcome outcome
  }

  class ComplianceCertificate {
    +RecordId id
    +CalendarDay period_end
    +CalendarDay received_on
  }

  class FinancingContract {
    +RecordId id
    +FinancingContractState state
    +Money purchase_cost_money
    +Money expectedSalePrice
    +CalendarDay value_date
  }

  class Obligation {
    +RecordId id
    +ObligationState state
    +Money due_amount
    +CalendarDay due_date
  }

  class Receipt {
    +RecordId id
    +ReceiptState state
    +Money amount
    +CalendarDay received_date
  }

  class Allocation {
    +RecordId id
    +Money allocated_amount
  }

  class LenderCommitment {
    +RecordId id
    +Money commitment
    +CalendarDay effective_date
  }

  class CommitmentTransfer {
    +RecordId id
    +Money transferred
    +CalendarDay effective_date
  }

  class ObligorGroup {
    +RecordId id
    +string group_name
  }

  class BorrowerLimit {
    +RecordId id
    +Money limit
    +CalendarDay effective_date
    +hasSingleTarget() boolean
  }

  class ExposureCheck {
    +RecordId id
    +CalendarDay as_of
    +Decimal outstanding_amount
    +Decimal headroom
    +ExposureOutcome outcome
  }

  %% Stage 2 — Facilities, Amendments & Provenance (Core Wedge)
  Agreement "1" *-- "1..*" AgreementParty : binds
  Agreement "1" *-- "1..*" Facility : governs
  Agreement "1" *-- "0..*" Covenant : defines
  Agreement "1" *-- "0..*" Security : pledges
  Agreement "1" *-- "0..*" Amendment : amended by
  Agreement "1" o-- "0..*" TermEvidence : evidenced by
  Agreement "1" o-- "0..*" ReviewItem : opens
  Facility "1" *-- "0..*" PricingTerm : priced by
  PricingTerm "1" *-- "0..*" MarginStep : steps down via
  Covenant "1" *-- "1..*" CovenantLimit : bounded by
  CovenantLimit "0..1" --> "0..1" CovenantLimit : overrides
  Amendment "1" *-- "0..*" TermChange : proposes
  Amendment "1" o-- "0..*" CovenantLimit : revises
  TermChange "0..*" --> "0..1" Facility : changes
  TermChange "0..*" --> "0..1" PricingTerm : changes
  DomainResolvers ..> TermChange : resolves date
  DomainResolvers ..> CovenantLimit : resolves limit

  %% Stage 5 — Covenant Monitoring
  Covenant "1" <-- "0..*" CovenantTest : tests
  ComplianceCertificate "1" o-- "0..*" CovenantTest : supports

  %% Stages 3–4 — Servicing & Syndication
  Facility "1" <-- "0..*" FinancingContract : draws under
  FinancingContract "1" *-- "0..*" Obligation : schedules
  Receipt "1" *-- "0..*" Allocation : allocates
  Allocation "0..*" --> "1" Obligation : settles
  Facility "1" <-- "0..*" LenderCommitment : funded by
  LenderCommitment "1" <-- "0..*" CommitmentTransfer : source / target

  %% Stage 5 — Credit Risk & Exposure
  ObligorGroup "0..1" <-- "0..*" BorrowerLimit : caps
  BorrowerLimit "1" <-- "0..*" ExposureCheck : checked by
  ExposureCheck "0..*" --> "1..*" Facility : aggregates
```

### Domain Modules Mapped to the 7-Stage Lifecycle

| Domain Area | Lifecycle Stage | Core Classes & Services | Source |
| :--- | :--- | :--- | :--- |
| **Facilities, Amendments & Provenance** | **Stage 2 · Structure & Review** *(First Release)* | `Agreement`, `AgreementParty`, `Facility`, `PricingTerm`, `MarginStep`, `Covenant`, `CovenantLimit`, `Security`, `Amendment`, `TermChange`, `TermEvidence`, `ReviewItem`, `termInForce()`, `effectiveLimit()` | [facilities.ts](private_credit/src/domain/facilities.ts) · [contract.ts](private_credit/src/domain/contract.ts) · [covenants.ts](private_credit/src/domain/covenants.ts) |
| **Covenant Monitoring** | **Stage 5 · Monitor & Test** | `ComplianceCertificate`, `CovenantTest`, `assessRatio()` | [covenants.ts](private_credit/src/domain/covenants.ts) · [covenant_monitoring.yaml](suites/definitions/private_credit/blueprints/covenant_monitoring.yaml) |
| **Financing Servicing** | **Stages 3–4 · Close, Fund & Service** | `FinancingContract`, `AssetTransaction`, `Obligation`, `Receipt`, `Allocation` | [financing_servicing.ts](private_credit/src/domain/financing_servicing.ts) · [calculations.ts](private_credit/src/domain/calculations.ts) |
| **Lender Commitments** | **Stage 4 · Syndication** | `LenderCommitment`, `CommitmentTransfer` | [lender_commitments.ts](private_credit/src/domain/lender_commitments.ts) |
| **Credit Risk & Exposure** | **Stage 5 · Portfolio Limits** | `ObligorGroup`, `ObligorGroupMember`, `BorrowerLimit`, `ExposureCheck` | [credit_risk.ts](private_credit/src/domain/credit_risk.ts) |

---

## 3. Component Inventory

### Code Packages (`deliverables/*`)

| Component | Package Name | Layer | Primary Responsibility | Direct Workspace Dependencies | Must Never Know | Tests |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| [cli](cli/package.json) | `@a27/cli` | Entry | Command-line runner (`pnpm cli help`, `pnpm eval:run`, corpus generation & inspection) | `@a27/core`, `@a27/eval` | Storage engines, extraction internals | — |
| [eval](eval/README.md) | `@a27/eval` | Verification | 5 synthetic golden scenarios (`FAC-001`–`FAC-005`), synthetic generator, 10 public stress documents, deterministic field-level scorer | `@a27/core`, `@a27/document-extraction`, `@a27/ontology-sdk`, `@a27/private-credit`, `@a27/suites` | Model-as-a-judge grading; never exposed to extractors | **10** |
| [private_credit](private_credit/README.md) | `@a27/private-credit` | Credit Domain | Facilities extraction context (`en`/`ar` lexicon, extractors, resolvers), guarded credit policies (`catalog.ts`), and effective-date amendment resolver (`contract.ts`) | `@a27/core`, `@a27/business-rules`, `@a27/document-extraction`, `@a27/ontology-sdk` | Host UI, database adapters, HTTP transport | **63** |
| [document_extraction](document_extraction/README.md) | `@a27/document-extraction` | Extraction Engine | Business-neutral pipeline: page triage, exact `Span` verification, clause tree, strict parsers, rule runner, review routing policy, all-or-nothing save plan, 4 outbound ports | `@a27/core` | Any credit/facility terminology, storage, clock, or network | **38** |
| [suites](suites/README.md) | `@a27/suites` | Ontology Compiler | Authoring & compilation of Core, Knowledge, and Private Credit YAML blueprints and paired English/Arabic catalogs into deeply frozen release bundles | `@a27/ontology-sdk` | Business rules/calculations, UI layout, user grants | **36** |
| [ontology_sdk](ontology_sdk/package.json) | `@a27/ontology-sdk` | Contracts & Values | Shared `ObjectContract` types, exact minor-unit `Money` (`bigint`), compiled-suite release types, state-change commands, and rule binding contracts | `@a27/core` | YAML parsing, Ajv, or specific vertical rules | **5** |
| [core](core/package.json) | `@a27/core` | Platform Core | `Result` primitives, command registry, operation runner, event channel, time-ordered unique identifiers (`uuidv7`), shared ports | `@a27/pii` | Domain schemas, document parsing, external frameworks | **4** |
| [pii](pii/README.md) | `@a27/pii` | Privacy & Security | Zero-dependency in-transit privacy layer: reversible session tokenizer (`PiiVault`) for future model gateways and irreversible log/telemetry scrubbing (`PiiScrubber`) | *None* | Storage, network, or any other `@a27/*` package | **10** |
| [testing](testing/readme.md) | `@a27/testing` | Test Harness *(dev)* | Shared approval-testing wrapper (`Approval.verify`) and scenario runner (`runApprovals`) used by `eval`, `private_credit`, `business_rules`, `core`, and `pii` tests | *None* | Production code paths | **1** |

### Executive & Workflow Documentation

| Artifact | Location | Purpose |
| :--- | :--- | :--- |
| **Part 1 Report & Deck Outline** | [docs/part1_outline.md](docs/part1_outline.md) | Product & technology leadership strategy, 7-stage lifecycle loop, build-vs-buy, Day 1–90 and Day 91–270 execution plans, team plan, and risk register |
| **Part 2 Architecture Deck Outline** | [docs/part2_outline.md](docs/part2_outline.md) | 12-slide technical architecture walkthrough, data model, failure modes, honest accuracy reporting, and live demo script |
| **Technology Stack Rationale** | [docs/technology_stack.md](docs/technology_stack.md) | Stack choices, regional hosting in Saudi Arabia (`me-central2`), and adopt-on-trigger scaling criteria |
| **Bilingual Taxonomy & Loop Explorer** | [docs/ubiquitous_language_explorer.html](docs/ubiquitous_language_explorer.html) | Interactive English/Arabic domain mind map, 7-stage lifecycle loop, and 6-persona showcase |
| **Canonical Workflow & 15 Scenarios** | [docs/WORKFLOW_AND_SCENARIOS.md](docs/WORKFLOW_AND_SCENARIOS.md) | Single Stage 2 workflow split into 3 flows (States, Stack, Saga, Risks) plus concise summaries of all 5 synthetic and 10 public scenarios |
| **Engine Design Specification** | [document_extraction/DESIGN.md](document_extraction/DESIGN.md) | Deep-dive specification for spans, clause trees, review routing, save plans, and error codes |

---

## 4. Architecture Decision Records

Each record captures an architectural decision currently enforced in code and tests across `deliverables/`.

### ADR-001 · Rules-First Extraction Baseline Under a Model-Ready Contract

- **Status:** Accepted & Implemented
- **Context:** In private credit, the cost of error is asymmetric. A slow human review costs minutes; a silently hallucinated date or missed waiver expiry causes a missed covenant breach, a mispriced loan, or an audit finding. Adding a language model before building deterministic guardrails and a benchmark hides failure modes behind headline accuracy averages.
- **Decision:** Follow one strict division of labor: **AI proposes and locates; deterministic code verifies and computes; people judge and authorize** (see [README.md#deterministic-vs-ai-boundary](../README.md#deterministic-vs-ai-boundary)). Ship the first-release extractor as **deterministic rules-only** (zero external model calls) while defining a strict `Extractor` contract (declared targets, rule version, page-verified spans) that any future language model must satisfy.
- **Consequences:**
  - *Positive:* Establishes a reproducible baseline (`269/269` exact on golden scenarios) and proves the safety net (span verification, strict parsers, resolvers, review routing) independently of any model vendor.
  - *Trade-off:* Conservative recall on unfamiliar real-world drafting (5–6 facts extracted automatically; the remainder routed visibly to review). Raising recall is the explicit mandate of a future zero-retention, Saudi-hosted model extractor — which ships only when it beats this baseline on the same scorer.
- **Where enforced:** [document_extraction/src/domain/contracts/](document_extraction/src/domain/contracts/), [private_credit/src/extraction/](private_credit/src/extraction/)

---

### ADR-002 · Business-Neutral Extraction Engine with Pluggable Domain Contexts

- **Status:** Accepted & Implemented
- **Context:** Coupling document parsing, clause splitting, and review routing directly to credit facility fields or a specific browser/database host prevents reusing the engine across other structured-finance documents (compliance certificates, collateral deeds, fund agreements) and makes server-side execution costly to adopt.
- **Decision:** Separate `@a27/document-extraction` (business-neutral engine, zero storage/clock/network access in `src/domain`) from `@a27/private-credit` (`facilitiesContext`). Hosts (command line, browser app, or future web service) bind the engine solely through four outbound ports: `DocumentReader`, `InstalledBlueprints`, `RecordBatch`, and `DocumentFiles`.
- **Consequences:**
  - *Positive:* Identical domain and extraction code runs in automated evaluations, command-line workflows, and interactive UI hosts. Adding a new document domain requires registering a new context via `defineContext`, not modifying the engine.
  - *Trade-off:* Adds explicit binding and registration steps (`registerContexts`, `bindContext`) at execution time.
- **Where enforced:** [document_extraction/DESIGN.md](document_extraction/DESIGN.md#3-where-it-sits), [private_credit/tests/approvals/domain/layers.test.ts](private_credit/tests/approvals/domain/layers.test.ts)

---

### ADR-003 · Verbatim `Span` Verification and Content-Addressed Revisions

- **Status:** Accepted & Implemented
- **Context:** Credit officers and internal auditors reject black-box extracted figures unless they can click straight to the exact signed wording. Bounding boxes alone can drift across re-renders, and unverified quotes allow rules or models to paraphrase or invent text.
- **Decision:** Key every ingested document by `sha256:<bytes>` as its immutable revision. Require every extracted finding to carry a `Span { page, start, end, quote }` where `quote` **must match the exact slice of raw page text** at those offsets. `verifySpan` rejects any candidate that fails verification, recording it transparently under `proposal.rejected`.
- **Consequences:**
  - *Positive:* Eliminates invented citations by construction and guarantees every saved record, evidence row, and audit entry points to the exact file bytes.
  - *Trade-off:* Rules must operate on raw page text (including line breaks) without destructive preprocessing that shifts character offsets.
- **Where enforced:** [document_extraction/src/domain/text/](document_extraction/src/domain/text/), [document_extraction/DESIGN.md](document_extraction/DESIGN.md#5-data-model)

---

### ADR-004 · Immutable Amendments & Deterministic Effective-Date Resolution

- **Status:** Accepted & Implemented
- **Context:** Spreadsheets fail in private credit because analysts overwrite prior thresholds when an amendment letter arrives — erasing history and silently carrying temporary waivers past expiry (e.g., `FAC-001`: `3.50:1` → `4.00:1` for Dec 2025 & Mar 2026 only → reverts to `3.50:1` on Jun 2026). Stacked amendments (`FAC-002`) also supersede individual terms while preserving earlier modifications.
- **Decision:** An amendment letter **never mutates** the original term. Store original terms and dated `Change` records separately, and compute point-in-time state purely in code via `termInForce(original, changes, date)`. Read every amendment letter *beside* the human-confirmed parent agreement (`beside`); refuse saves targeting any uncompared agreement (`not_compared`); return `conflicting_changes` (no value) whenever two changes conflict or a clause reference is ambiguous (`FAC-004`).
- **Consequences:**
  - *Positive:* Replaying any historical or future test date produces exact effective values with winning-document provenance and automatic waiver reversion.
  - *Trade-off:* Callers query state *as of a date* rather than reading a single mutable column.
- **Where enforced:** [private_credit/src/domain/contract.ts](private_credit/src/domain/contract.ts), [WORKFLOW_AND_SCENARIOS.md](docs/WORKFLOW_AND_SCENARIOS.md#fac-001) (`FAC-001`, `FAC-002`, `FAC-004`)

---

### ADR-005 · Exact Decimal Strings and Integer Minor-Unit `Money` (No Floating Point)

- **Status:** Accepted & Implemented
- **Context:** IEEE-754 binary floating-point arithmetic introduces rounding drift on interest margins, covenant ratios, and multi-currency commitments — unacceptable in financial infrastructure and audit replays.
- **Decision:** Keep extracted decimals, ratios, and percentages as exact strings (`"3.50"`, `3.25%` → `"325"` basis points) inside `@a27/document-extraction`. Represent monetary values in `@a27/ontology-sdk` via the `Money` class backed by integer minor units (`bigint`), enforcing currency-specific decimal precision, refusing cross-currency addition, and locking rounding to a single versioned rule (`money.rounding@1`).
- **Consequences:**
  - *Positive:* Zero floating-point representation error across extraction, validation, pricing ratchets (`FAC-005`), and multi-currency tranches (`FAC-002`).
  - *Trade-off:* Domain code converts explicitly into `Money` or exact decimal types rather than using native JavaScript `number` arithmetic.
- **Where enforced:** [ontology_sdk/values/money.ts](ontology_sdk/values/money.ts), [document_extraction/src/domain/parsers/](document_extraction/src/domain/parsers/)

---

### ADR-006 · Declarative Bilingual Suites Strictly Separated from Code-Owned Rules

- **Status:** Accepted & Implemented
- **Context:** Credit operations teams need transparent, bilingual (English/Arabic) schemas and lifecycles, while governance teams require assurance that editing configuration files cannot silently weaken validation checks, Maker-Checker controls, or financial calculations.
- **Decision:** Define **what exists** (objects, fields, typed groups, lifecycles, roles, and mandatory English + Arabic labels and meanings) in Format 1 YAML + JSON catalogs compiled by `@a27/suites`. Prohibit rules or conditions in YAML. Implement every business policy, calculation, and state guard exclusively in versioned TypeScript code (`@a27/private-credit/src/policies/catalog.ts`, `@a27/business-rules`). Refuse release activation if a Suite renames a guarded action, drops a field a policy reads, or omits code behind a derived field.
- **Consequences:**
  - *Positive:* Guarantees a single bilingual ubiquitous language while ensuring controls cannot be bypassed through configuration edits. Every approved action permanently records the policy key and version that allowed it.
  - *Trade-off:* Structural schema changes require running `release:sync` and updating matching code bindings so the TypeScript compiler catches drift immediately.
- **Where enforced:** [suites/README.md](suites/README.md), [private_credit/src/policies/catalog.ts](private_credit/src/policies/catalog.ts)

---

### ADR-007 · Review-First Routing, Withheld Unconfirmed Values & Atomic Save Plans

- **Status:** Accepted & Implemented
- **Context:** Auto-saving uncertain extractions into live credit records forces downstream teams to police data quality after the fact and creates partial-write corruption when one field fails permission or validation checks.
- **Decision:**
  1. Treat missing, conflicting, and uncertain (`confidence < 0.9`) terms as first-class `ReviewNeed` outputs with strict precedence (`conflict` > `uncertain` > `missing`).
  2. **Withhold** any value under review from the proposed record — a record never stores an unconfirmed guess.
  3. Bind blueprints and re-verify permissions at the moment of proposal and save, enforcing Maker ≠ Checker separation.
  4. Validate all decisions and references before writing, then submit one atomic, idempotent (`requestId`) batch to `RecordBatch.save` (all or nothing).
- **Consequences:**
  - *Positive:* Zero partial saves, zero unreviewed conflicts leaking into approved records, and full visibility into `rejected`, `withdrawn`, and `skipped` rule outputs.
  - *Trade-off:* Reviewers must explicitly resolve every required missing or conflicting term before release.
- **Where enforced:** [document_extraction/src/domain/engine/review_policy.ts](document_extraction/src/domain/engine/review_policy.ts), [document_extraction/src/domain/engine/save_plan.ts](document_extraction/src/domain/engine/save_plan.ts)

---

### ADR-008 · Deterministic, Abstention-Rewarding Evaluation as a Release Gate

- **Status:** Accepted & Implemented
- **Context:** Standard field-accuracy averages hide catastrophic tail failures (e.g., 95% accuracy that silently misses one amended covenant or invents a maturity date). Grading financial figures with another language model introduces non-determinism into release verification.
- **Decision:** Build `@a27/eval` as a **100% deterministic scorer** that grades every fact into explicit categories (`exact`, `wrong`, `referred`, `silent`, `invented`, `absent`) plus validation defects, review flags, and verified quotes. Treat `silent` (stated in the document, nobody told) and `invented` (guessed when unstated) as hard release failures (`pnpm eval:run` exits non-zero on any failing scenario). Pair synthetic golden scenarios (`FAC-001`–`FAC-005`) and held-out generated corpora with 10 real-world public documents (`external/`) to prevent overfitting.
- **Consequences:**
  - *Positive:* Objective, replayable CI release gate that directly rewards safe abstention and exposes honest recall limits on unseen drafting.
  - *Trade-off:* Requires maintaining ground-truth JSON keys and careful separation of synthetic accuracy from unlabeled real-world safety metrics.
- **Where enforced:** [eval/README.md](eval/README.md), [eval/src/domain/scoring/score_case.ts](eval/src/domain/scoring/score_case.ts)

---

### ADR-009 · Zero-Dependency In-Transit Privacy Layer & Self-Contained Modular Monolith

- **Status:** Accepted & Implemented
- **Context:** Saudi financial institutions require strict data residency (Personal Data Protection Law and Saudi Central Bank security controls) and proof that confidential borrower identifiers or credentials never leak into logs or third-party model endpoints. At the same time, splitting a founding team's codebase into microservices or streaming brokers on Day 1 slows delivery without solving an observed bottleneck.
- **Decision:** Keep all 10 deliverable packages in one self-contained TypeScript workspace with zero cross-boundary links to prototype UI code (`ugly_skeleton/`). Isolate privacy controls in `@a27/pii` with **zero runtime dependencies**, separating reversible session tokenization (`PiiVault` for future model transit) from irreversible log scrubbing (`PiiScrubber` with zero reverse lookup table). Defer Kafka, graph databases, and microservices until volume triggers justify them (see [part1_outline.md](docs/part1_outline.md#63-deliberately-not-yet-and-why)).
- **Consequences:**
  - *Positive:* Clean security audit surface, fast local execution, straightforward deployment into a single Saudi Arabia cloud region (`me-central2`), and clean module seams if individual workers (such as image reading or model extraction) scale independently later.
  - *Trade-off:* In-browser execution of `@a27/pii` only simulates server controls; production enforcement must run at the server-side gateway.
- **Where enforced:** [pii/README.md](pii/README.md), [../pnpm-workspace.yaml](../pnpm-workspace.yaml)

---

## 5. Verification & Reproducible Commands

Requirements: **Node.js 24+** and **pnpm 11+** (run from repository root).

```bash
# Install and link workspace packages
pnpm install

# Typecheck all 10 deliverable packages
pnpm check:deliverables

# Run all 173 automated approval & unit tests across deliverables
pnpm test:deliverables

# Run the golden evaluation gate (exits 1 if any scenario fails)
pnpm eval:run

# Inspect a specific adversarial scenario in detail
pnpm eval:run --case FAC-004 --details

# Run real-world public document safety checks (no image-reading fallback)
pnpm eval:external --no-ocr

# Generate and score an unseen held-out synthetic corpus
pnpm eval:generate --count 20 --seed 777 --profile mixed --output /tmp/heldout
pnpm eval:run --corpus /tmp/heldout
```

---

## 6. Known Boundaries & Next Builds

To keep engineering status transparent during technical diligence:

1. **No HTTP service layer yet:** All domain and extraction interfaces are strongly typed and in-process (`@a27/document-extraction`, `@a27/private-credit`, `@a27/ontology-sdk`). Next build: a thin HTTP layer exposing `GET /facilities/{id}?as_of=`, `GET /reviews`, `POST /reviews/{id}/decision`, and `GET /facilities/{id}/audit`.
2. **Rules-only extraction today:** Next build plugs a Saudi-hosted, zero-retention language model into the existing `Extractor` contract, promoted only if it improves real-world recall while preserving `0 silent` and `0 invented` on `pnpm eval:run`.
3. **Un-calibrated confidence scores:** Current routing uses rule-assigned confidences with a fixed `0.9` review threshold; calibration against reviewer outcomes follows once real pilot feedback accumulates.
4. **Parsing edge boundaries:** Paragraphs spanning a page break are currently split per page; two-digit years are refused by design; clause ranges ("clauses 5 to 8") capture only endpoints.
