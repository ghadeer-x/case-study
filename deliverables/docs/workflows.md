# Facility Terms Extraction & Review — Workflow & Scenarios

> **One canonical workflow** in **Stage 2 · Structure & Review** of the A27 7-stage Private Credit Lifecycle (with amendments re-entering via **Stage 5 → 2 · Amendment Loop**, governed continuously by **PROTECT & GOVERN** and **PROVENANCE & AUDIT SPINE**).  
> All evaluation scenarios below (5 synthetic golden facilities + 10 real public documents) exercise this **single workflow**.

[Evaluation package](../eval/README.md) · [Deliverables architecture](../README.md) · [Ubiquitous Language Explorer](ubiquitous_language_explorer.html) · [Deterministic vs. AI Boundary](../../README.md#deterministic-vs-ai-boundary)

---

## 1. The Single Canonical Workflow (`Stage 2 · Structure & Review`)

**Lifecycle fit:** Stage 2 is the first-release wedge (Days 1–90: Stage 2 + **Amendment Loop `5 → 2`** + first quarterly Compliance Certificate tested against effective terms). Full **Stage 5 · Monitor & Test** (covenant test calendar, alerts, certificate tracking) follows in Days 91–180. Stages 1 (*Originate*), 3 (*Close & Fund*), 4 (*Service & Account*), 6 (*Workout & Credit Loss*), and 7 (*Payoff, Exit & Tokenization*) sit downstream or later and consume only approved versions released by Stage 2.

**Roles & Outcomes:**
- **Rami (External · Borrower CFO / Legal Counsel):** Executes the Credit Facility Agreement, later Amendment Letters, and Compliance Certificates, and emails them to the lender.
- **Layla (Maker / Preparer · Credit Ops Analyst):** Receives executed packets from the borrower/legal team, forwards them by email (or uploads them) into A27, triages exceptions, chases missing documents, and submits for sign-off (blocked from self-approving).
- **A27 (Engine + Audit Spine):** Checks page/script quality, extracts candidate terms with verbatim quotes, runs deterministic validations, and resolves effective-date terms.
- **Tariq (Checker / Approver · Senior Credit Officer):** Records one of four decisions with actor, timestamp, and reason: **Approve**, **Approve with restrictions / hold**, **Return for correction** (keeps prior approved version intact), or **Reject from facility register** (non-facility / grant intake).
- **Noura (Audit & Compliance)** & **Omar (Security):** Inspect append-only clause lineage and enforce Saudi data residency and role-based access control.

### 6-Step Pipeline

| Step | Actor | What Happens | Hard Control |
| :--- | :--- | :--- | :--- |
| **1. Ingest & triage** | Layla / A27 | Hash files (`sha256`), link packet to one facility regardless of upload order, inspect text/script quality per page. | Scanned or garbled pages route to image reading automatically. |
| **2. Extract candidates** | A27 | Extract Appendix B terms (parties, tranches, pricing, covenants, security, amendments) with exact page & clause quotes. | Every quote must match raw page text; unstated dates/currencies stay `null`. |
| **3. Validate deterministically** | A27 | Check words vs. figures, totals, date order, currency presence, clause matching, pricing intervals, and missing schedules. | Every defect raises a typed issue regardless of confidence. |
| **4. Resolve effective state** | A27 | Apply non-conflicting amendments chronologically for `as_of_date`; enforce temporary expiry reversion and receipt holds. | Conflicting or unverified amendments stay held (`no winner`). |
| **5. Triage exceptions** | Layla | Review flagged conflicts, low-confidence fields, and open missing-document requests side-by-side with source quotes. | Values under review are withheld from the proposed record. |
| **6. Decide & publish** | Tariq | Approve, hold, return, or reject the exact reviewed version; append immutable audit event. | Only approved versions reach downstream stages (Stages 3–5). |

### Flow A — Intake, Extraction & Validation (Steps 1–4 · System-Driven)

*Turns an incoming PDF packet into a grounded Proposal with verified quotes, deterministic checks, and effective-date resolution. Nothing is written to approved credit records yet.*

| Entity | States / Statuses (from code) | Meaning |
| :--- | :--- | :--- |
| **Document Intake** (`document_triage.ts`) | `ready` · `unreadable` · `non_contract` · `compound_review` | Only `ready` proceeds automatically; `unreadable` routes to side-by-side image view (or AI scan worker later); `non_contract` and `compound_review` stop for **Layla (the lender's Maker)** to triage. |
| **Candidate Field** (`review_policy.ts`) | `settled` · `conflict` · `uncertain` · `missing` · `rejected` | `settled` requires verified quote + confidence `>= 0.9`; `conflict` / `uncertain` / `missing` open a review item and are withheld; `rejected` failed exact quote matching. |
| **Effective Term** (`contract.ts`) | `active` · `superseded` · `reverted` · `conflicting_changes` | Computed per `as_of_date`; expired waivers move to `reverted`; ambiguous or clashing letters yield `conflicting_changes` (no winner). |

```mermaid
sequenceDiagram
    box rgb(255, 244, 229) "External World - Borrower and Legal"
        actor Rami as "Rami - Borrower CFO"
    end
    box rgb(232, 245, 233) "Lender Team"
        actor Layla as "Layla - Maker / Preparer"
    end
    box rgb(227, 242, 253) "A27 Platform - Technical Components"
        participant Intake as "Intake and Vault"
        participant Extract as "Extraction Engine"
        participant Domain as "Credit Domain"
        participant Store as "State and Audit Spine"
    end

    Rami->>Layla: Emails signed Facility Agreement PDF after deal closing
    alt Email intake - channel-native
        Layla->>Intake: Forwards signed PDF to deals@bank.a27.sa
    else Direct upload
        Layla->>Intake: Uploads PDF packet with as_of_date
    end
    Intake->>Intake: Step 1 - Hash SHA-256, store bytes, set IntakeStatus
    opt IntakeStatus is unreadable - scan or damaged Arabic
        Intake->>Intake: Render pages and run image text reading
    end
    Intake->>Extract: Pass verified page text and revision
    Extract->>Extract: Step 2 - Split clauses, extract candidates, verify verbatim quotes
    Extract->>Domain: Send grounded candidates for credit checks
    Domain->>Domain: Step 3 - Validate math, dates, currency and missing schedules
    Domain->>Domain: Step 4 - Resolve effective-date timeline - 3.50 to 4.00 to 3.50
    Domain->>Store: Save Proposal in_review with open ReviewItems
    Store-->>Layla: Show candidate record, clause highlights and review queue
```

#### Flow A — Technology Stack (MVP vs. Production)

| Component | MVP (Days 1–90) | Production (Scale) | Upgrade Trigger | Key Guardrail |
| :--- | :--- | :--- | :--- | :--- |
| **Intake & Vault** | Direct upload + Saudi SMTP (`deals@<tenant>.a27.sa`) + Saudi Object Storage | Keep direct upload + bank subdomain (`deals@a27.<bank>.sa`) + SharePoint / data-room + cross-region DR | Bank IT procurement clears | `SHA-256` dedup, write-once archive, tenant key shredding |
| **Untrusted PDF Sandbox** | Separate non-root worker container (no DB creds, no internet, RAM/time caps) | Hard kernel sandbox (`gVisor` / `Firecracker`) + active-content stripping (CDR) | Tier-1 bank security review | Kills PDF bombs & isolates parser exploits from API |
| **Page Reading & Triage** | **No AI:** `pdfjs-dist` + script triage; failed scans shown side-by-side to analyst (or disclosed pilot assist) | **AI on trigger only:** route only `unreadable` pages to Saudi zero-retention vision/OCR worker | Arabic scan volume proves repair-time savings | Never sends readable digital PDFs to AI |
| **Extraction Engine** | Deterministic rules (`@a27/document-extraction` + `@a27/private-credit`) + literal `Span` check | Add Saudi zero-retention LLM `Extractor` + `@a27/pii` masking + calibrated thresholds | Model beats rules baseline on `pnpm eval:run` | Propose-only; `verifySpan` rejects invented quotes |
| **Credit Domain** | Pure TypeScript (`@a27/private-credit`, `@a27/suites`, exact `Money`, `termInForce`) | Same pure TypeScript package in stateless workers | Horizontal worker scaling | Zero floats; never move math/dates into prompts |
| **State, Queue & Audit** | Single Saudi PostgreSQL (bitemporal tables + audit journal + `pg-boss` queue) | Postgres (system of record) + **Temporal** (Days 150–270) + streaming (Year 2–3) | Multi-step timers/cures → Temporal; 3+ consumers → streaming | Single ACID write for state, review & audit |

#### Flow A — Saga & Consistency Control

| Boundary | Failure Mode | Saga / Consistency Control |
| :--- | :--- | :--- |
| **Email / Upload → Vault** | Duplicate forwards or network retry | Idempotent by `SHA-256` file bytes + `requestId` |
| **Object Storage ↔ Postgres** | DB transaction fails after PDF upload | Compensating rollback deletes newly added orphan file (`importDocument`) |
| **Async OCR / Model → DB** | Worker crash or timeout mid-pipeline | No DB lock held during I/O; retries + dead-letter (`pg-boss` → Temporal) |
| **Rule Runner** | One extractor rule throws an error | Isolated into `proposal.rejected`; remaining rules complete safely |

#### Flow A — Questions, Challenges & Risks

| Area | Type | Risk Level | Issue / Question | Control | Owner |
| :--- | :--- | :---: | :--- | :--- | :--- |
| **Intake** | Biz Question | Medium | Redlined draft emailed instead of signed copy | Draft classifier; stays `in_review` until Checker sign-off | **Bank (Layla / Tariq)** |
| **Intake** | Biz Question | Medium | Missing Schedules 2 & 4 lost in email | Auto-create missing-document ticket assigned to Layla with due date | **Bank (Layla)** |
| **Adoption** | Biz Question | High | Early rules have low recall on new templates | Measure repair minutes vs. Excel; email + click-to-clause UI | **A27 (CTO + CEO)** |
| **Arabic / OCR** | Tech Challenge | High | Broken Arabic encoding (`wds_13793114`) & noisy IDs | Script-validity & per-page triage, not char count alone | **A27 (CTO)** |
| **Documents** | Tech Challenge | Medium | Multi-loan PDFs (`wds_18196499`) & split clauses | `compound_review` gate blocks auto-booking; flag splits | **A27 (CTO)** |
| **Citations** | Tech Challenge | Medium | Text cleanup shifts character offsets | Parse raw text; `verifySpan` requires literal slice match | **A27 (CTO)** |
| **Security** | Tech Risk | Critical | Malicious PDF exploit or decompression bomb | Isolated sandbox worker (no DB/net) + RAM/time caps + scan | **A27 (CTO / vCISO)** |
| **AI Quality** | Tech Risk | Critical | Hallucinated figure or prompt injection in PDF | Propose-only + `verifySpan` + `pnpm eval:run` (`0 silent`) | **A27 (CTO)** |
| **Privacy** | Tech Risk | Critical | Borrower data leaking to foreign LLM or logs | Saudi zero-retention gateway + `@a27/pii` + opaque log IDs | **A27 (CTO / vCISO)** |
| **Retention** | Biz Risk | High | 6-Month Habit Wall (return to shadow Excel) | Inbox-native intake + Excel/API out + weekly active KPI | **A27 (CEO + CTO)** |
| **Liability** | Biz Risk | High | Blamed for automatically declaring a legal breach | Decision support only; authorised bank officer owns final sign-off | **A27 (CEO / Legal)** |

---

### Flow B — Maker–Checker Review & Release (Steps 5–6 · Human-Driven)

*Resolves flagged gaps and missing-document requests, then locks an approved version through Maker ≠ Checker sign-off (or 1-hop principal sign-off for lean funds).*

| Entity | States / Statuses (from code) | Meaning |
| :--- | :--- | :--- |
| **Agreement** (`facilities.yaml`) | `new` → `in_review` → `ready` | `in_review` while Layla triages or Tariq returns; `ready` once approved and released downstream (reopened only via audited `reopen_review`). |
| **Review Item** (`facilities.yaml`) | `open` → `closed` | `closed` locks `decision`, `decided_value`, `reviewer`, and `reason` immutably. |
| **Facility** (`facilities.yaml`) | `active` → `matured` · `repaid` · `cancelled` | Enters `active` when released; later transitions occur in Stages 4–7. |
| **Checker Decision** | `approve` · `approve_with_hold` · `return` · `reject` | `approve` / `approve_with_hold` release `ready` terms (restrictions stay visible); `return` keeps prior `ready` version untouched; `reject` blocks non-facility intake. |

```mermaid
sequenceDiagram
    box rgb(255, 244, 229) "External World"
        actor Rami as "Rami - Borrower CFO"
    end
    box rgb(232, 245, 233) "Lender Team - Maker and Checker"
        actor Layla as "Layla - Maker / Preparer"
        actor Tariq as "Tariq - Checker / Approver"
        actor Noura as "Noura - Audit and Risk"
    end
    box rgb(227, 242, 253) "A27 Platform"
        participant Store as "State and Audit Spine"
    end

    opt Missing schedules or evidence - e.g. Schedules 2 and 4
        Layla->>Rami: Requests missing schedules or Utilisation confirmation
    end
    Layla->>Store: Step 5 - Triage open ReviewItems, log document requests and submit
    Store->>Tariq: Present in_review version, date timeline and open items
    alt Approve or Approve with hold
        Tariq->>Store: Step 6 - Close ReviewItems with reason and approve
        Store->>Store: Set Agreement to ready, Facility to active, append audit event
        Store-->>Noura: Release approved version to Stages 3-5 and Audit
    else Return for correction or Reject non-facility
        Tariq->>Store: Step 6 - Return fields with reason or reject non-facility
        Store-->>Layla: Keep Agreement in_review, prior ready version stays unchanged
    end
```

#### Flow B — Technology Stack (MVP vs. Production)

| Component | MVP (Days 1–90) | Production (Scale) | Upgrade Trigger | Key Guardrail |
| :--- | :--- | :--- | :--- | :--- |
| **Review Workbench UI** | SvelteKit EN/AR workbench (side-by-side PDF highlights, exception queue, Maker–Checker bar) | Same SvelteKit UI + keyboard bulk triage + configurable 1-hop / 2-hop workflows | Pilot 1 bank UAT | Values under review stay withheld until confirmed |
| **Permissions & Deal Walls** | Server-side RBAC in Postgres (Maker ≠ Checker ≠ Admin) + pilot SSO | Keycloak (Saudi VCN) for bank SAML/OIDC & Nafath + Postgres deal walls | Bank requires corporate IdP or deal-team walls | Re-checked server-side on save, never trusted from UI |
| **Release & Audit Spine** | Single Saudi Postgres transaction (`RecordBatch.save` + append-only `UUIDv7` audit log) | Postgres + locked write-once compliance archive bucket (`security-audit` WORM) | Bank audit / SOC 2 Type I | All-or-nothing batch; prod admins cannot delete audit logs |
| **Downstream Output** | Excel/CSV export + typed in-process API (`ontology_sdk/client`) | REST API v1 (`/facilities/{id}?as_of=`) + webhooks + core-banking feed | Servicing or risk-desk integration | Only `ready` approved versions ever exposed downstream |

#### Flow B — Saga & Consistency Control

| Boundary | Failure Mode | Saga / Consistency Control |
| :--- | :--- | :--- |
| **Concurrent Reviews** | Two reviewers submit decisions on the same draft | Optimistic version check rejects stale save (`unknown_decision`) |
| **Mid-Session Grant Revoke** | Checker loses approval permission after opening UI | Re-check grants inside the Postgres save transaction; refuse batch |
| **Multi-Record Approval** | One field or link fails validation inside a save batch | `save_plan` checks all steps pre-write; atomic all-or-nothing commit |
| **State ↔ Audit Log** | Agreement marked `ready` but audit write fails | Single ACID Postgres transaction writes `Agreement`, `ReviewItem` & `AuditEvent` |

#### Flow B — Questions, Challenges & Risks

| Area | Type | Risk Level | Issue / Question | Control | Owner |
| :--- | :--- | :---: | :--- | :--- | :--- |
| **Workflow** | Biz Question | High | Serving 2-hop banks and 1-hop lean funds on one app | Tenant-configured workflow (2-hop vs. 1-hop), zero code forks | **A27 (CTO)** |
| **Exceptions** | Biz Question | Medium | Approving a deal while Schedule 2 is still missing | `approve_with_hold` releases limits with visible open restrictions | **Bank (Tariq)** |
| **Quality** | Biz Question | High | Checker rubber-stamping without inspecting quotes | Re-audit 5–10% sample of accepted fields; track override rates | **A27 (CTO) + Bank (Noura)** |
| **Security** | Tech Challenge | Critical | Browser-side checks can be tampered with | Enforce Maker ≠ Checker & policies strictly on server save | **A27 (CTO)** |
| **History** | Tech Challenge | Medium | Editing a term after approval without erasing lineage | `reopen_review` opens a new version; prior `ready` version stays immutable | **A27 (CTO)** |
| **Governance** | Tech Risk | Critical | Maker self-approves or Admin modifies credit terms | System-enforced DB role split (Admin holds zero credit writes) | **A27 (CTO / vCISO)** |
| **Shariah** | Biz Risk | High | Shariah legal wording dropped during review (`FAC-003`) | Preserve verbatim clause + specialist verification before `ready` | **Bank (Noura) + A27 (CTO)** |

---

### Flow C — Scheduled Monitoring, Breach & Amendment Loop (Stage 5 ↔ Stage 2 · Time-Driven)

*Runs on scheduled timers (Postgres outbox on Days 91–150; Temporal schedules & durable workflows from Days 150–270) to warn before waiver expiry, test quarterly Compliance Certificates, detect breaches, and feed signed amendments back into Flow A.*

| Entity | States / Statuses (from code) | Meaning |
| :--- | :--- | :--- |
| **Covenant Test** (`covenant_monitoring.yaml`) | `open` → `cleared` · `reviewed` | Opens automatically at quarter-end; moves to `cleared` when compliant or `reviewed` once an exception/breach is signed off with locked `reviewer` + `review_note`. |
| **Test Outcome** (`covenants.ts`) | `compliant` · `exception` *(breach)* · `inconclusive` | `3.70 <= 4.00` (Mar) = `compliant`; `3.70 > 3.50` (Jun) = `exception` (breach); missing Schedule 4 definition or certificate = `inconclusive`. |
| **Breach Resolution** | `amendment_loop` · `workout_escalation` | Agreed waiver/amendment re-enters **Flow A** beside the `ready` Agreement without mutating original terms; uncured breach escalates to Stage 6 Workout. |

```mermaid
sequenceDiagram
    box rgb(255, 244, 229) "External World"
        actor Rami as "Rami - Borrower CFO"
    end
    box rgb(232, 245, 233) "Lender Team"
        actor Layla as "Layla - Maker / Preparer"
        actor Noura as "Noura - Audit and Risk"
    end
    box rgb(227, 242, 253) "A27 Platform - Stage 5 and Scheduler"
        participant Store as "State, Scheduler and Audit"
        participant Intake as "Intake and Vault"
        participant Domain as "Credit Domain"
    end

    Store-->>Layla: Scheduled reminder - waiver expiring and Q2 certificate due
    Rami->>Layla: Emails quarterly Compliance Certificate - e.g. 3.70 Leverage
    Layla->>Intake: Forwards certificate for 30 Jun 2026 test
    Intake->>Domain: Evaluate 3.70 against reverted 3.50 cap
    Domain->>Store: Set CovenantTest outcome to exception - breach flagged
    alt Waiver or amendment agreed - Stage 5 to 2 Loop
        Rami->>Layla: Emails signed Amendment Letter - e.g. temporary 4.00 relief
        Layla->>Intake: Forwards amendment beside ready Agreement
        Note over Store,Domain: Re-enters Flow A and Flow B without overwriting original terms
    else Uncured breach - Stage 6 Workout
        Store-->>Noura: Escalates reviewed breach and verbatim clause trail to Workout
    end
```

#### Flow C — Technology Stack (MVP vs. Production)

| Component | MVP (Days 91–150) | Production (Scale / Days 150+) | Upgrade Trigger | Key Guardrail |
| :--- | :--- | :--- | :--- | :--- |
| **Scheduler & Timers** | Postgres schedule/outbox table (`pg-boss` polling due dates & waiver expiries) | **Temporal** (on Saudi Postgres): quarterly Schedules, `Continue-As-New`, 30-day cure timers | Live Stage 5 monitoring + multi-step cure workflows | Postgres remains system of record; Temporal holds timers only |
| **Alerts & Counterparty Intake** | Email & Teams/Slack alerts to Layla & Tariq | Role-targeted alerts + borrower permissioned upload links (Rami, Days 181–270) | Lender habits proven past Month 6 | No confidential figures in alert titles; opaque deep links |
| **Covenant Test Engine** | Deterministic `effectiveLimit()` + `assessRatio()` in `@a27/private-credit` | Same exact-decimal engine + automated certificate intake & portfolio headroom view | Quarterly Compliance Certificates live | Returns `inconclusive` if Schedule 4 missing; never guesses |
| **Event Fan-Out** | Postgres outbox polling | NATS JetStream / OCI Streaming (Year 2–3) | 3+ independent downstream consumers (risk, ledger, reporting) | Idempotent event keys; full replay from audit journal |

#### Flow C — Saga & Consistency Control

| Boundary | Failure Mode | Saga / Consistency Control |
| :--- | :--- | :--- |
| **Scheduled Reminders** | Worker restarts and fires the same expiry alert twice | Idempotent key `(facility_id, test_date, reminder_type)` deduplicates sends |
| **5–7 Year Workflows** | Temporal run nears `51,200` event cap or code deploys mid-sleep | Quarterly `Continue-As-New` + `patched()` versioning (or per-quarter Schedules) |
| **Amendment Mid-Test** | Amendment Letter arrives while a `CovenantTest` is `open` | Letter runs Flow A/B as a new version; test recomputes `effectiveLimit(as_of)` |
| **Mismatched Amendment** | Letter linked to an agreement it was never compared beside | Save plan refuses with `not_compared`; `flag_contradiction` opens review atomically |

#### Flow C — Questions, Challenges & Risks

| Area | Type | Risk Level | Issue / Question | Control | Owner |
| :--- | :--- | :---: | :--- | :--- | :--- |
| **Breach Action** | Biz Question | Critical | Should A27 auto-send a formal breach notice to the borrower? | Never — A27 flags `exception` + clause proof; officer sends legal notice | **Bank (Tariq) + A27 (CEO)** |
| **Pricing Reset** | Biz Question | Medium | Does Leverage `< 2.50:1` alone trigger the `3.00%` margin cut? | No — requires **both** Leverage `< 2.50:1` **and** delivered Compliance Certificate | **Bank (Layla / Tariq)** |
| **Long Timers** | Tech Challenge | High | Keeping 5–7 year facility schedules safe across code deploys | Per-quarter Temporal Schedules / `Continue-As-New` + Postgres state | **A27 (CTO)** |
| **Amendments** | Tech Challenge | High | Stacked amendments (`FAC-002`) & expiring relief (`FAC-001`) | Immutable `Change` records + deterministic `termInForce` / `effectiveLimit` | **A27 (CTO)** |
| **Silent Miss** | Tech Risk | Critical | Missed waiver expiry (`30 Jun 2026` reversion to `3.50:1`) | Advance expiry timer + `pnpm eval:run` hard gate (`0` missed amendments) | **A27 (CTO)** |
| **Counterparty** | Biz Risk | High | Borrowers refuse to adopt a new login portal | Meet Rami via email / permissioned upload links; defer full portal to Days 181+ | **A27 (CEO + CTO)** |

---

## 2. Five Synthetic Golden Scenarios (Labeled Ground Truth)

Backed by [manifest.json](../eval/manifest.json) (10 PDFs with exact `expected.json` ground truth; scored by `pnpm eval:run`).

| Scenario | Focus | Key Stage 2 Control | Expected Decision |
| :--- | :--- | :--- | :--- |
| [FAC-001 · Najd Logistics](#fac-001) | Appendix A baseline: temporary relief expiry & missing schedules | `null` contingent dates, missing Schedules 2 & 4, reversion on `2026-06-30` | **Approve with restrictions** |
| [FAC-002 · Red Sea Renewable](#fac-002) | Stacked amendments & dual-currency benchmarks | Amendment 2 replaces margin (`3.15%`), preserves Amendment 1 maturity (`2030`) | **Approve** |
| [FAC-003 · Qassim Agri-Industrial](#fac-003) | Islamic Commodity Murabaha & permanent covenant change | Map `Customer`/`Financier` & `profit_rate`; keep Shariah wording; permanent `1.20:1` floor | **Approve** |
| [FAC-004 · Diriyah Hospitality](#fac-004) | Adversarial defective packet (5 planted validation traps) | Words vs. figures, missing currency, backdated letter, wrong clause ref (`5(b)`) | **Return for correction** |
| [FAC-005 · Eastern Province Petrochem](#fac-005) | 3 tranches, pricing ratchet boundary & monetary floor | Exact interval boundary (`3.05%` at `2.00:1`); separate SAR 180m vs. SAR 150m floor | **Approve** |

<a id="fac-001"></a>

### FAC-001 · Najd Logistics Holdings LLC
*Baseline · Case Study Appendix A · [Agreement](../eval/golden/FAC-001_najd_logistics_holdings_llc/docs/01_facility_agreement.pdf) · [Amendment](../eval/golden/FAC-001_najd_logistics_holdings_llc/docs/02_amendment_letter.pdf) · [Expected](../eval/golden/FAC-001_najd_logistics_holdings_llc/expected.json)*
- **Scenario:** SAR 100m facility (`75m` term + `25m` revolver) with a temporary Leverage cap increase from `3.50:1` to `4.00:1` for `2025-12-31` and `2026-03-31` **only**. On `2026-06-30` it reverts to `3.50:1` (a hypothetical `3.70:1` passes in March and breaches in June).
- **Must catch:** Do not invent `utilisation_date` or `maturity_date` (60 months relative to unstated Utilisation Date); raise missing-document requests for **Schedule 2**, **Schedule 4**, and Conditions Precedent confirmation; keep margin step-down (`3.25% → 3.00%`) gated on Leverage `< 2.50:1` **and** a delivered Compliance Certificate.
- **Decision:** **Approve with restrictions** (effective limits ready; dependent schedule & ratio calculations held pending missing documents).

<a id="fac-002"></a>

### FAC-002 · Red Sea Renewable Infrastructure CJSC
*Hard · Multi-currency & stacked amendments · [Agreement](../eval/golden/FAC-002_red_sea_renewable_infrastruc/docs/01_facility_agreement.pdf) · [1st Amendment](../eval/golden/FAC-002_red_sea_renewable_infrastruc/docs/02_first_amendment.pdf) · [2nd Amendment](../eval/golden/FAC-002_red_sea_renewable_infrastruc/docs/03_second_amendment.pdf) · [Expected](../eval/golden/FAC-002_red_sea_renewable_infrastruc/expected.json)*
- **Scenario:** USD 40m term loan (`Term SOFR`) + SAR 30m revolver (`SAIBOR`) with two stacked amendments. Amendment 1 cuts margin to `3.50%` and extends maturity to `2030-02-01`; Amendment 2 increases Facility A to `USD 55m` and cuts margin to `3.15%` on `2025-12-01`, then tightens Leverage to `3.50:1` on `2025-12-31`.
- **Must catch:** Order-independent upload; no combined USD+SAR total; field-level supersession keeps Amendment 1's `2030-02-01` maturity intact; staggered December dates (`4.00:1` on Dec 1 → `3.50:1` on Dec 31); **0 false review flags** on a clean packet.
- **Decision:** **Approve**.

<a id="fac-003"></a>

### FAC-003 · Qassim Agri-Industrial Co.
*Intermediate · Commodity Murabaha · [Agreement](../eval/golden/FAC-003_qassim_agri_industrial_co/docs/01_facility_agreement.pdf) · [Amendment](../eval/golden/FAC-003_qassim_agri_industrial_co/docs/02_amendment_letter.pdf) · [Expected](../eval/golden/FAC-003_qassim_agri_industrial_co/expected.json)*
- **Scenario:** SAR 60m Commodity Murabaha + SAR 20m revolving line using `Customer`, `Financier`, and `Profit Rate` (`6-month SAIBOR + 2.75%`), with a permanent Debt Service Cover Ratio floor reduction (`1.35:1 → 1.20:1`) from `2025-12-31`.
- **Must catch:** Map Islamic aliases while preserving verbatim source wording and the full Shariah governing-law qualification; set `is_temporary = false` (`effective_until = null`) so the `1.20:1` floor does not revert; leave Leverage unchanged at `3.00:1`; **0 false review flags**.
- **Decision:** **Approve**.

<a id="fac-004"></a>

### FAC-004 · Diriyah Hospitality & Real Estate LLC
*Adversarial · 5 planted defects · [Draft Agreement](../eval/golden/FAC-004_diriyah_hospitality_real_est/docs/01_facility_agreement.pdf) · [Defective Letter](../eval/golden/FAC-004_diriyah_hospitality_real_est/docs/02_ambiguous_amendment.pdf) · [Expected](../eval/golden/FAC-004_diriyah_hospitality_real_est/expected.json)*
- **Scenario:** Draft execution copy + defective amendment letter designed to test the **return-for-correction** branch.
- **All 5 defects that must fire independently:** (1) `SAR 120,000,000` vs. *"One Hundred Twenty-Five Million"* (`WORDS_FIGURES_MISMATCH`); (2) Facility B `15,000,000` missing currency (`MISSING_CURRENCY`, never copy SAR from Facility A); (3) unquantified Minimum Liquidity (`UNQUANTIFIED_COVENANT_THRESHOLD`); (4) amendment dated 8 days before the agreement (`AMENDMENT_PRECEDES_AGREEMENT`); (5) letter names **Leverage** but cites **Clause 5(b)** (Debt Service Cover Ratio) (`AMBIGUOUS_CLAUSE_REFERENCE`) — plus missing Schedule 2.
- **Decision:** **Return for correction** (disputed `4.25:1` cap held; no approved total published).

<a id="fac-005"></a>

### FAC-005 · Eastern Province Petrochemical Services Ltd.
*Intermediate · 3 tranches & pricing grid · [Agreement](../eval/golden/FAC-005_eastern_province_petrochemic/docs/01_facility_agreement.pdf) · [Expected](../eval/golden/FAC-005_eastern_province_petrochemic/expected.json)*
- **Scenario:** Zero-amendment syndicated facility (`110m` term + `45m` capex + `25m` revolver = `SAR 180m`) with a 3-tier tabular Leverage pricing ratchet (`>= 3.00:1 → 3.40%`, `2.00:1 <= x < 3.00:1 → 3.05%`, `< 2.00:1 → 2.75%`) and a `SAR 150m` Minimum Tangible Net Worth covenant.
- **Must catch:** At exactly `2.00:1`, margin is **`3.05%`** (strictly non-overlapping bounds); keep `SAR 150m` strictly as a point-in-time covenant floor, never inside the `SAR 180m` commitment total; **0 false review flags**.
- **Decision:** **Approve**.

---

## 3. Ten Real Public Document Scenarios (Unlabeled Ingestion & Scan Stress Tests)

Backed by [external/manifest.json](../eval/external/manifest.json) (8 World Bank PDFs + 2 public Arabic bank/fund contracts without Appendix B ground-truth keys). These test **safety, triage, scanning, and Arabic resilience** on drafting the rules were never written for.

| Scenario & Source PDF | Format | What It Stress-Tests | Key Stage 2 Control | Expected Decision |
| :--- | :--- | :--- | :--- | :--- |
| **wds_32194834 · Seychelles** ([PDF](../eval/external/english/wds_32194834_official_documents_loan_agreement_for_loan.pdf)) | EN native · 10p | Fee-inclusive allocation math (`14,962,500 + 37,500 = 15M`), later-signature date (`2020-06-27`), Closing Date (`2021`) vs. final repayment (`2045`) | Deterministic decimal table sums; keep actual effectiveness `null` | **Approve** |
| **wds_32712826 · Piauí** ([PDF](../eval/external/english/wds_32712826_official_documents_amendment_and_restateme.pdf)) | EN restatement · 42p | Compound letter + restated annex (`8575-BR`); multilingual dates (`23-dez-2020`); retroactive `2020-03-11` date gated on Bank receipt | Prevent duplicate USD 120m booking; hold activation pending receipt request | **Approve hold** |
| **wds_32718833 · Philippines** ([PDF](../eval/external/english/wds_32718833_official_documents_amendment_to_loan_agree.pdf)) | EN noisy text · 5p | Corrupted text layer (`9105-1P11` vs. visible `9105-PH`) despite high char count; 9 nested edits; missing parent PDF & receipt | Visual text-quality triage beyond char count; preserve raw + verified ID | **Approve pending registration** |
| **wds_18176628 · Estreito, Brazil** ([PDF](../eval/external/scanned/wds_18176628_brazil_estreito_hydroelectric_project_loan.pdf)) | EN 1-bit scan · 24p | Disclosure-stamp-only text triggers full scan reading; split clause across page break; 2 tranche columns (`57m + 39m = 96m` eq.) | Join split rates (`5.5%` / `6%`); sum both Schedule 1 columns independently | **Approve archive version** |
| **wds_18196499 · Petite Côte, Senegal** ([PDF](../eval/external/scanned/wds_18196499_senegal_petite_cote_tourism_project_loan_1.pdf)) | EN 1-bit scan · 69p | Two bundled loans (`1413-SE`, `1412-T-SE`) + 1 shared amendment; repeated `"Schedule 1"` headings; missing Bank dispatch notice | Split into 2 loan records; route Part I/II without swapping schedules; hold date | **Approve mapping with hold** |
| **wds_13793114 · Egypt** ([PDF](../eval/external/arabic/wds_13793114_document.pdf)) | AR damaged · 99p | Broken Arabic text encoding + visually damaged amount digits on a non-contract program document (`P112346`) | Script-validity check triggers Arabic image reading; keep amount `null` | **Approve research index only** *(no facility)* |
| **wds_23015044 · West Bank & Gaza** ([PDF](../eval/external/arabic/wds_23015044_document.pdf)) | AR image-heavy · 63p | Sparse text layer on key table (p. 6); misleading «المقترض» (borrower) label on a USD 41m **grant** (`P152527`) | Per-page image triage; block facility booking when instrument is a grant | **Reject from facility register → Grants** |
| **wds_27671334 · Tunisia** ([PDF](../eval/external/arabic/wds_27671334_wds_27671334.pdf)) | AR native · 61p | Clean right-to-left Arabic extraction, but calls the same USD 500m proposal both a loan («قرض») and a grant («منحة») (`P158111`) | Keep reform indicators out of covenants; preserve both conflicting Arabic citations | **Approve qualified brief** *(no facility)* |
| **ar_investbank_revolving · INVESTBANK** ([PDF](../eval/external/arabic/investbank_revolving_loan_ar.pdf)) | AR native template · 11p | Blank Arabic revolving credit contract template; tests Arabic glyph normalization & abstention on empty blanks | Must keep all unfilled template fields `null` (0 invented values) | **Approve template / hold** |
| **ar_kuwait_fund_1061 · Kuwait Fund** ([PDF](../eval/external/arabic/kuwait_fund_1061_batroun_ar.pdf)) | AR 1-bit fax scan · 37p | Signed Arabic loan scan (`KWD 18,200,000`, `2%`, 40 × `KWD 455,000` instalments) preceded by 2 legislative cover pages | Flagged `unreadable` without scan reading; with scan reading keeps dual rate readings & verifiable quotes for review | **Human review with citations** |

---

## 4. Verification Commands

```bash
pnpm eval:run                          # Score FAC-001..FAC-005 (exits 1 on any failure)
pnpm eval:run --case FAC-004 --details # Inspect the adversarial scenario in detail
pnpm eval:external --no-ocr            # Run real-world safety & triage checks
```
