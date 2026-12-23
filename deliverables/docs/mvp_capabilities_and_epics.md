---
id: A27-PLN-001
title: "MVP Capability Map and Delivery Epics — Facility Terms Extraction & Review"
description: "The minimum Capabilities, Suite composition and milestone Epics needed to run the approved Stage 2 workflow and its 13 scenarios."
type: plan
status: draft
version: 0.1.0
effective: 2026-12-23
follows: ["A27-STD-001 (classification.md)"]
implements: ["deliverables/docs/workflows.md"]
---

## 1. Purpose and scope

This plan applies the **A27 Product Classification Standard** (`classification.md`, `A27-STD-001`) to the approved workflow in [workflows.md](workflows.md). It answers four questions, one map each (standard §3):

| Map | Question in this plan | Section |
| --- | --- | --- |
| Product map | Which durable Capabilities must exist, and which Pillar owns each one? | §3 |
| Composition map | Which Suites, Modules, Blueprints, Actions, Workflows, Screens and UI SDK Primitives form the MVP Desks? | §4 |
| Financing Lifecycle map | Which Stage or rail does each Capability and Epic affect? | §3, §6 |
| Change map | Which Objectives and Key Results does each milestone target, and which Epics and Features deliver them? | §5, §6 |

**MVP boundary.** The minimum to run the workflow document:

- **Flow A** (Steps 1–4) and **Flow B** (Steps 5–6) in full: the MVP column of their technology tables (Days 1–90).
- **Amendment Loop (5 → 2)** and the **first quarterly Compliance Certificate** tested against effective terms (Days 1–90).
- **Flow C** at its MVP column only: Postgres scheduler, email/Teams alerts, deterministic covenant test (Days 91–150).
- All **13 scenarios** (FAC-001…FAC-005 and the 8 public PDFs) must reach their expected decision through this one workflow.

Everything in the "Production" columns of the workflow document is **out of scope** here (§3.10).

**Status column.** "Built", "Partial" and "Gap" come from a scan of this repository on 23 Dec 2026. Check them again before you plan a sprint.

---

## 2. What we are trying to achieve

One sentence: **Layla forwards a signed packet, and Tariq signs a record that is provably right on any date, with every gap asked about and nothing silently wrong.**

| Outcome | Persona | Proof in the workflow document |
| --- | --- | --- |
| A packet becomes a grounded proposal with no manual re-keying | Layla (Maker) | Flow A: every value has a verified verbatim quote, or it is `null` with a reason |
| Every defect and gap is visible before sign-off | Layla, Tariq | 5 typed FAC-004 defects fire on their own; Schedules 2 and 4 raise missing-document requests |
| One approved version, released by a person other than its preparer | Tariq (Checker) | Four decisions: approve, approve with hold, return, reject. Maker ≠ Checker |
| The term in force on any date has one answer | Tariq, Noura | Najd: `3.50` → `4.00` → `3.50` on 30 Sep 2025, 31 Dec 2025, 30 Jun 2026 |
| Every figure can be traced and replayed | Noura (Audit), Omar (Security) | Append-only lineage; KSA-only data; no AI on readable PDFs |
| A test date or waiver expiry is never missed | Layla, Tariq | Flow C: reminder before expiry; `compliant` / `exception` / `inconclusive` |

Each Capability below serves either a **Day-0 Gatekeeper** need (residency, auditability, security) or a **Day-180 Daily User** habit (standard §2, principle 9). The column "Serves" says which.

---

## 3. Product map: minimum Capabilities

IDs follow `CAP-<section code>-<NN>` (standard §6.2). Seven IDs already exist in the standard (`CAP-AI-01`, `CAP-WD-04`, `CAP-SG-03`, `CAP-SG-08`, `CAP-UI-02`, `CAP-CL-01`, `CAP-SG-10`). All other IDs are **proposed** and must be added to the Capability Registry (`capability_registry.md`, `A27-REG-001`). That file is not in the repository yet.

### 3.1 Ontology & Document Knowledge (`ODK`)

| ID | Pillar | Capability | Step / Flow | Stage | Serves | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `CAP-ODK-01` *(proposed)* | Document Vault | Store each received file once, by SHA-256 of its bytes, as a write-once document revision linked to its source (`source_material`) | 1 · A | 2 | Gatekeeper | Partial: `importDocument` + `document_revision`; KSA object storage not built |
| `CAP-ODK-02` *(proposed)* | Document Vault | Link every file in a packet to one facility, whatever the upload order (agreement, amendment letters, certificate) | 1 · A | 2 | Daily habit | Built in engine (FAC-002 order-independent) |
| `CAP-ODK-03` *(proposed)* | Ontology Catalogue | Give every facility concept, state and Action one EN/AR meaning and exact financial units (`decimal`, `monetary_amount`, `currency_code`) | All | GOVERN | Gatekeeper | Built (`facilities.yaml`, `covenant_monitoring.yaml`, EN/AR catalogs) |

### 3.2 AI Extraction & Governed Agents (`AI`)

| ID | Pillar | Capability | Step / Flow | Stage | Serves | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `CAP-AI-01` | Document Extraction | Propose structured facility terms with verbatim page/offset evidence and calibrated confidence | 2 · A | 2 | Daily habit | Built (rules-only; calibration is a known gap) |
| `CAP-AI-02` *(proposed)* | Page Reading & Triage | Read page text without AI and classify each document as `ready`, `unreadable`, `non_contract` or `compound_review` by script validity per page | 1 · A | 2 | Gatekeeper | Built (`document_triage.ts`, `pdfjs-dist`) |
| `CAP-AI-03` *(proposed)* | Evidence Verification | Reject any candidate whose quote is not the exact page text between its offsets (`verifySpan`) | 2 · A | 2 | Gatekeeper | Built |
| `CAP-AI-04` *(proposed)* | Evaluation Harness | Score extraction field by field against ground truth, count `silent` and `invented` as failures, and block a release that fails (`pnpm eval:run`) | Release gate | GOVERN | Gatekeeper | Built (scorer + exit code); CI wiring is a gap |

### 3.3 Workflows & Deterministic Rules (`WD`)

| ID | Pillar | Capability | Step / Flow | Stage | Serves | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `CAP-WD-01` *(proposed)* | Deterministic Validation | Raise a typed issue for every defect: words vs. figures, totals, date order, missing currency, clause reference, pricing interval, missing schedule | 3 · A | 2 | Gatekeeper | Built (parsers + resolvers + defect codes) |
| `CAP-WD-02` *(proposed)* | Review Routing | Route each candidate to `settled` (verified quote and confidence ≥ 0.9), `conflict`, `uncertain`, `missing` or `rejected`, and withhold every non-settled value | 2–5 · A/B | 2 | Daily habit | Built (`review_policy.ts`) |
| `CAP-WD-03` *(proposed)* | Amendment Comparison | Read an amendment only beside the agreement it changes; refuse a save that cites another agreement (`not_compared`) and open a review in the same Action (`flag_contradiction`) | 4 · A/C | 2 | Gatekeeper | Built |
| `CAP-WD-04` | Effective-Date Engine | Resolve the active covenant threshold and margin step-down for any contractual test date | 4 · A/C | 2 | Daily habit | Built (`termInForce`, `effectiveLimit`) |
| `CAP-WD-05` *(proposed)* | Covenant Test Engine | Assess a reported ratio against the effective limit and return `compliant`, `exception` or `inconclusive`, never a guess | C | 5 | Daily habit | Built (`assessRatio`, `finalize_test`) |
| `CAP-WD-06` *(proposed)* | Atomic Save Plan | Check every step of a save batch before any write, and refuse the whole batch on any stale, unknown or unauthorised step | 6 · B | GOVERN | Gatekeeper | Built (`save_plan`, `RecordBatch`); runs on browser storage today |
| `CAP-WD-07` *(proposed)* | Tenant Review Workflow | Run the same review as 2-hop (Maker → Checker) or 1-hop (principal) from tenant configuration, with no code fork | 5–6 · B | 2 | Daily habit | Gap |
| `CAP-WD-08` *(proposed)* | Scheduler & Reminders | Fire one reminder per `(facility_id, test_date, reminder_type)` before a waiver expires or a certificate is due | C | 5 | Daily habit | Gap |

### 3.4 Capital Lifecycle & Obligations (`CL`)

| ID | Pillar | Capability | Step / Flow | Stage | Serves | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `CAP-CL-01` | Facility Obligations | Maintain locked canonical facilities, amendments, and unresolved schedule flags | 6 · B | 2 | Gatekeeper | Built in Suite + app (`agreement` `in_review → ready`, `facility`, `amendment`, `term_change`) |
| `CAP-CL-02` *(proposed)* | Facility Obligations | Keep a temporary change separate from a permanent one, so that relief reverts on its `end_date` and a permanent floor does not | 4 · A | 2 | Gatekeeper | Built (FAC-001, FAC-003) |
| `CAP-CL-03` *(proposed)* | Covenant Monitoring Records | Record a Compliance Certificate and its covenant test (`open → cleared · reviewed`) against the `ready` agreement | C | 5 | Daily habit | Built in Suite (`covenant_monitoring.yaml`) |

### 3.5 Security, Policy & Governance (`SG`)

| ID | Pillar | Capability | Step / Flow | Stage | Serves | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `CAP-SG-03` | Policy Engine (PDP) | Decide whether a human or AI actor may execute an Action under RBAC + ABAC rules | All | PROTECT | Gatekeeper | Partial: Suite Roles/Profiles built; server-side PDP and RLS are gaps |
| `CAP-SG-08` | Audit Ledger | Reconstruct the full append-only lineage of any facility term or sign-off | All | GOVERN | Gatekeeper | Built in app host (`history.test.ts`); export and server ledger are gaps |
| `CAP-SG-10` | Policy & Approval | Approve and lock a reviewed credit facility agreement | 6 · B | GOVERN | Gatekeeper | Partial: `mark_ready` + `resolve_review` (accept/correct) exist; **approve with hold, return for correction and reject from register are not modelled** |
| `CAP-SG-11` *(proposed)* | Policy & Approval | Block a Maker from approving her own submission, and give Admin no credit writes | 6 · B | GOVERN | Gatekeeper | Partial: separate `processor` / `reviewer` roles; self-approval check on the server is a gap |
| `CAP-SG-12` *(proposed)* | Policy & Approval | Preserve verbatim Shariah wording and require a recorded resolution before `ready` (`shariah_resolution` derives on `mark_ready`) | 6 · B | GOVERN | Gatekeeper | Built in Suite |

### 3.6 Platform, Residency & Integrations (`PI`)

| ID | Pillar | Capability | Step / Flow | Stage | Serves | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `CAP-PI-01` *(proposed)* | KSA Platform | Run every document, row, key, log and backup inside OCI `me-riyadh-1`, with disaster recovery in `me-jeddah-1` | All | PROTECT | Gatekeeper | Gap |
| `CAP-PI-02` *(proposed)* | System of Record | Write facility state, review decision and audit event in one Saudi PostgreSQL transaction, and re-check grants inside it | 6 · B | GOVERN | Gatekeeper | Gap (app persists to Dexie / IndexedDB) |
| `CAP-PI-03` *(proposed)* | Untrusted-Input Isolation | Parse every PDF in a non-root worker with no DB credentials, no internet and RAM/time caps | 1 · A | PROTECT | Gatekeeper | Gap |
| `CAP-PI-04` *(proposed)* | Channel Intake | Receive packets by direct upload in A27 with an `as_of_date` and, as a tenant option, by email at `deals@<tenant>.a27.sa`; idempotent by SHA-256 + `requestId` | 1 · A | 2 | Daily habit | Partial: upload built; email intake is a gap |
| `CAP-PI-05` *(proposed)* | Job Queue | Run reading and extraction as retried jobs with a dead-letter state, holding no DB lock during I/O (`pg-boss`) | 1–4 · A | 2 | Gatekeeper | Gap |
| `CAP-PI-06` *(proposed)* | Downstream Output | Expose only `ready` versions through Excel/CSV export and the typed API (`ontology_sdk/client`) | 6 · B | 2 | Daily habit | Partial: typed in-process API + CSV export exist |
| `CAP-PI-07` *(proposed)* | Alerts | Show every reminder in the A27 workspace and, as per-user options, send it by email or Teams/Slack with opaque deep links and no confidential figures in the title | C | 5 | Daily habit | Gap |

### 3.7 Workbench & UI SDK Primitives (`UI`)

| ID | Pillar | Capability | Step / Flow | Stage | Serves | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `CAP-UI-02` | UI SDK Primitives | Render an exception-first side-by-side review workspace bound to Ontology grants | 5 · B | 2 | Daily habit | Partial: app review flow exists; named primitives below are not built yet |
| `CAP-UI-03` *(proposed)* | UI SDK Primitives | Show a value with its page highlight, quote, rule and confidence (`<EvidenceField>`), and the page image for an `unreadable` page | 5 · B | 2 | Daily habit | Gap |
| `CAP-UI-04` *(proposed)* | UI SDK Primitives | Show the term in force across dates and letters, with reverted and conflicting states (`<EffectiveTimeline>`) | 4–5 · A/B | 2 | Daily habit | Gap |
| `CAP-UI-05` *(proposed)* | UI SDK Primitives | List open review items and missing-document requests by owner and due date (`<ExceptionQueue>`) | 5 · B | 2 | Daily habit | Gap |
| `CAP-UI-06` *(proposed)* | UI SDK Primitives | Offer only the governed Actions the user may take, with a required reason (`<GovernedActionBar>`), and show lineage (`<AuditLineageDrawer>`) | 6 · B | GOVERN | Gatekeeper | Gap (`ScreenSection` exists) |

### 3.8 Suites & Desk Applications (`SA`)

| ID | Pillar | Capability | Step / Flow | Stage | Serves | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `CAP-SA-01` *(proposed)* | Desk Applications | Package `facility_review` (root `credit_management`) for Flows A and B | A, B | 2 | Daily habit | Built (YAML) |
| `CAP-SA-02` *(proposed)* | Desk Applications | Package `covenant_desk` (root `credit_monitoring`) for Flow C | C | 5 | Daily habit | Built (YAML) |

### 3.9 Parties & Counterparties (`PC`)

| ID | Pillar | Capability | Step / Flow | Stage | Serves | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `CAP-PC-01` *(proposed)* | Party Register | Record each agreement party as an organization with its role, mapping Islamic aliases (`Customer`, `Financier`) to canonical roles | 2 · A | 2 | Daily habit | Built (`agreement_party`, suite-wide `directory.organization` binding) |

### 3.10 Deliberately out of MVP scope

State: `Deferred (Post-MVP)` (standard §10). Each item is the "Production" column of the workflow document.

| Item | Why not now | Trigger to start |
| --- | --- | --- |
| LLM `Extractor`, `@a27/pii` masking on live calls, calibrated thresholds | Rules baseline first | A model beats rules on `pnpm eval:run` |
| Saudi vision/OCR worker for `unreadable` pages | Analyst reads the page image side by side | Arabic scan volume proves repair-time savings |
| `gVisor` / `Firecracker` + content disarm | Container isolation first | Tier-1 bank security review |
| Bank subdomain intake, SharePoint / data-room connectors | Tenant address + upload first | Bank IT procurement clears |
| Keycloak (SAML/OIDC, Nafath), Postgres deal walls | Pilot SSO first | A bank requires its IdP or deal-team walls |
| REST API v1, webhooks, core-banking feed | Export + typed API first | Servicing or risk-desk integration |
| Temporal schedules and 30-day cure timers | Postgres scheduler first | Multi-step cure workflows go live |
| NATS JetStream / OCI Streaming | Outbox first | 3+ independent consumers |
| Borrower permissioned upload links | Borrower emails the lender | Lender habit proven past Month 6 |
| Stage 6 Workout, Stages 3, 4, 7 | Outside the wedge | Roadmap Year 2–3 |

---

## 4. Composition map: how the MVP Desks are built

### 4.1 Desks, Modules, Blueprints

| Desk Application | Root Module | Blueprints | Data sources | Flows |
| --- | --- | --- | --- | --- |
| `facility_review` | `credit_management` | `facilities`, `directory`, `source_material` | `facilities`, `directory`, `source_material` (shared) | A, B |
| `covenant_desk` | `credit_monitoring` | `covenant_monitoring`, `facilities`, `directory` | `covenant_monitoring`, `facilities`, `directory` (shared) | C |

Both Modules share the `facilities` Blueprint on one data source, so Flow C reads the same `ready` agreement that Flow B released (standard §3.4, "Reuse and Dependencies").

**Profiles used by the MVP** (`credit_management.yaml`): `credit_processor` (Layla), `credit_reviewer` (Tariq), `credit_reader` (Noura), `review_router` (the import). `borrower_portal` and `lender_portal` exist but are not used in the MVP.

### 4.2 Workflow steps → governed Actions

| Step | Governed Actions (Suite YAML) | Code guard / derive behind it |
| --- | --- | --- |
| 1. Ingest & triage | `source_material` import; `facilities.add_agreement` (`new → in_review`) | SHA-256 idempotency; triage status; compensating rollback |
| 2. Extract candidates | `add_agreement_party`, `add_facility`, `add_pricing_term`, `add_margin_step`, `add_covenant`, `add_covenant_limit`, `add_security`, `add_term_evidence` | `verifySpan` |
| 3. Validate | `add_review_item` (by `review_router`) | Resolvers and defect codes |
| 4. Resolve effective state | `add_amendment`, `add_term_change`, `flag_contradiction` | `termInForce`, `not_compared` |
| 5. Triage exceptions | `resolve_review` (`accept` / `correct`), `correct_agreement_party`, `apply_reviewed_margin`, `correct_changed_margin` | Correction may change only the term its review names |
| 6. Decide & publish | `mark_ready` (`in_review → ready`, derives `shariah_resolution`), `reopen_review` (`ready → in_review`) | `save_plan`; grant re-check; Maker ≠ Checker |
| C. Test & loop | `add_certificate`, `add_test`, `finalize_test` / `refinalize_test` (derive `outcome`), `clear_test`, `record_review` | `effectiveLimit`, `assessRatio` |

**Suite gap the MVP must close** (Epic E09): the workflow document has four Checker decisions. The Suite models only "approve" (`mark_ready`). *Approve with hold*, *return for correction* and *reject from facility register* need states or Actions on `agreement`, with their own code guards.

### 4.3 Tenant Workflows (tenant data, never Suite YAML)

| Workflow | Path | Desk |
| --- | --- | --- |
| *Onboard and approve a credit agreement with amendments* | Steps 1–6; 2-hop or 1-hop by tenant setting | `facility_review` |
| *Test a quarterly Compliance Certificate and evaluate margin step-down* | Reminder → certificate → test → outcome → amendment loop or escalation | `covenant_desk` |

### 4.4 Screens and primitives (presentation code)

| Screen | Sections (ordered) | Primitives |
| --- | --- | --- |
| Facility Review · packet | Intake status; candidate terms; open review items; missing-document requests; decision bar | `<EvidenceField>`, `<ExceptionQueue>`, `<GovernedActionBar>`, `<AuditLineageDrawer>`, `<ScreenSection>` |
| Facility Review · effective terms | Term timeline by date; amendments beside the agreement | `<EffectiveTimeline>`, `<EvidenceField>` |
| Covenant Desk · tests | Tests due; outcome; review note | `<ScreenSection>`, `<GovernedActionBar>`, `<AuditLineageDrawer>` |

### 4.5 Three homes for every fact (standard §3.4)

| Fact | Home |
| --- | --- |
| Objects, states, `required` / `locks`, Actions, `derives` fields, Roles, Profiles, EN/AR meanings | Suite YAML |
| `verifySpan`, effective-date resolution, covenant assessment, Maker ≠ Checker, grant re-check, atomic save, `not_compared`, the confidence floor of 0.9 | Code guards |
| Reminder lead time, alert recipients, a tenant's higher confidence threshold, 1-hop vs. 2-hop choice | Business rules engine / tenant workflow (can only narrow a guard) |

---

## 5. Change map: Objectives and Key Results

Milestones and Key Results come from `part1_outline.md` §5–6. Targets are proposals to agree with the CEO and the pilots.

| Milestone | Objective | Key Results |
| --- | --- | --- |
| **M1 · Day 30 — Ugly Skeleton** | Run the thinnest end-to-end slice (intake → extraction → rules → review → audit) on synthetic Najd-style packets in a KSA tenancy | **KR1.1** An analyst finds the Najd waiver expiry in the prototype without help · **KR1.2** Pilots confirm the top 3 exception types we observed · **KR1.3** Both pilots sign the success criteria · **KR1.4** Golden set: 0 silent, 0 invented |
| **M2 · Day 60 — First pilot in production** | Pilot 2 (fund, 1-hop) reviews real packets in its own KSA tenant | **KR2.1** ≥10 real facilities onboarded at Pilot 2 · **KR2.2** Median review time per facility below the manual baseline · **KR2.3** Every approved field traceable to a clause |
| **M3 · Day 90 — Prove the loop** | Amendment Loop and first Compliance Certificate run in the pilots' hands; Pilot 1 (bank, 2-hop) in UAT | **KR3.1** Pilot 2 Maker and Checker active weekly for 4 weeks with no founder in the room · **KR3.2** Zero missed material amendments on the eval set · **KR3.3** ≥30% fewer fields needing correction than at Day 60 · **KR3.4** Pilot 1 security review with no open blocker |
| **M4 · Day 150 — Monitoring live (Flow C MVP)** | Test dates and waiver expiries are tracked without a spreadsheet | **KR4.1** 0 missed waiver expiries or test dates · **KR4.2** Pilot 1 live on the 2-hop path |

---

## 6. Epics by delivery milestone

Each Epic has one primary Stage or rail, one owner Pillar, and no child Epics (standard §7.1). Feature IDs follow `<epic>-F<NN>`. The "acceptance question" is the question a pilot user must answer "yes" to. The A27 MVP Planning Framework named in the standard is not in this repository, so these questions are drafts.

### Milestone M1 — Day 30: Ugly Skeleton

#### E01 · KSA platform foundation

| Field | Value |
| --- | --- |
| Problem | Banks ask "where does our data live?" before they look at a feature. |
| Placement | `PI` · owner KSA Platform · contributors `SG` |
| Stage | PROTECT |
| Capabilities | `CAP-PI-01` |
| Key Result | None directly (foundation, allowed by standard §3.2) |
| In scope | OCI tenancy (Riyadh + Jeddah) in Terraform; `dev` / `staging` / `prod` / locked `security-audit` compartments; Postgres; object storage with versioning; CI with tests, eval and security scans; staff SSO + MFA |
| Out of scope | Kubernetes, Keycloak, multi-region active-active |
| Standards | KSA Data Residency & Zero-Retention AI; Reliability & Safe Failure |
| Acceptance question | Can Omar see in Terraform that no resource can be created outside the two KSA regions? |
| Risks | OCI service gaps in `me-riyadh-1`; procurement of the tenancy |

- **E01-F01** An engineer can create a full environment from Terraform, and CI refuses any resource outside `me-riyadh-1` / `me-jeddah-1`.
- **E01-F02** Every pull request runs tests, `pnpm eval:run` and secret/dependency scans, and cannot merge if any fails.
- **E01-F03** Staff sign in with SSO and hardware MFA; nobody has standing production database access.

#### E02 · Packet intake and document vault

| Field | Value |
| --- | --- |
| Problem | Packets arrive by email in any order; duplicates and lost schedules are common. |
| Placement | `ODK` · owner Document Vault · contributors `PI` |
| Stage | 2 · Structure & Review |
| Capabilities | `CAP-ODK-01`, `CAP-ODK-02`, `CAP-PI-04` |
| Key Result | KR1.1 |
| In scope | Direct upload with `as_of_date` in A27; `deals@<tenant>.a27.sa` SMTP receiver in KSA as a tenant option (on or off); SHA-256 + `requestId` idempotency; compensating rollback on DB failure; packet linked to one facility in any order |
| Out of scope | Bank subdomain, SharePoint, data-room connectors |
| Ontology / rules / access / UI | `source_material` revision; `add_agreement`; `credit_processor` profile; intake status shown on the packet Screen |
| Standards | Auditability & Explainability; KSA Data Residency |
| Acceptance question | If Layla forwards the same signed PDF twice, does A27 keep exactly one revision and link it to the right facility? |
| Eval | FAC-002 uploaded in reverse order gives the same result |

- **E02-F01** Layla uploads a packet with an `as_of_date`, and each file shows its SHA-256 revision.
- **E02-F02** If her tenant turns email intake on, Layla forwards a signed PDF to the tenant address, and it appears in her packet with the original `.eml` kept. With it off, upload in A27 is the full path.
- **E02-F03** A duplicate forward or network retry creates no new revision.
- **E02-F04** If the database write fails after upload, the new file is removed and Layla sees one clear error.

#### E03 · Untrusted-PDF isolation

| Field | Value |
| --- | --- |
| Problem | A malicious PDF or decompression bomb must not reach the API or the data. |
| Placement | `PI` · owner Untrusted-Input Isolation · contributors `SG` |
| Stage | PROTECT |
| Capabilities | `CAP-PI-03` |
| Key Result | KR3.4 (security review, delivered early) |
| In scope | Separate non-root worker container; no DB credentials; no internet; RAM and time caps; failure reported as a job error |
| Out of scope | `gVisor` / `Firecracker`, content disarm (CDR) |
| Standards | Reliability & Safe Failure |
| Acceptance question | Does a decompression-bomb PDF stop inside the worker, with the API still answering? |
| Risks | Rendering cost of large scans (69–99 page World Bank files) inside the caps |

- **E03-F01** A PDF that exceeds the RAM or time cap fails its job and shows `unreadable` to Layla; no other request is affected.
- **E03-F02** A security test shows that the worker cannot open a network connection or reach the database.

#### E04 · Page reading and intake triage

| Field | Value |
| --- | --- |
| Problem | Broken Arabic encoding and scans look "readable" by character count but are not. |
| Placement | `AI` · owner Page Reading & Triage · contributors `ODK` |
| Stage | 2 · Structure & Review |
| Capabilities | `CAP-AI-02` |
| Key Result | KR1.2 |
| In scope | `pdfjs-dist` text; per-page script-validity triage; statuses `ready`, `unreadable`, `non_contract`, `compound_review`; side-by-side page image for `unreadable` |
| Out of scope | Any AI or OCR call |
| Standards | Arabic & RTL Parity; Reliability & Safe Failure |
| Acceptance question | Does every scanned or damaged page reach Layla as `unreadable` instead of as a silent partial read? |
| Eval | `pnpm eval:external --no-ocr`: 10/10 safe; `wds_13793114` unreadable; `wds_18196499` `compound_review`; `wds_32718833` corrupted layer caught |

- **E04-F01** Layla sees each document's intake status, and only `ready` documents go on to extraction by themselves.
- **E04-F02** For an `unreadable` page, Layla sees the page image beside the empty field.
- **E04-F03** A multi-loan file stops as `compound_review` and cannot be booked as one facility.

#### E05 · Candidate extraction with verified evidence

| Field | Value |
| --- | --- |
| Problem | Re-keying Appendix B terms from PDFs is slow and error-prone. |
| Placement | `AI` · owner Document Extraction · contributors `ODK`, `PC` |
| Stage | 2 · Structure & Review |
| Capabilities | `CAP-AI-01`, `CAP-AI-03`, `CAP-PC-01` |
| Key Result | KR1.4 |
| In scope | Rules extractors for parties, tranches, pricing, covenants, security, amendments; exact quotes; `null` for unstated dates and currencies; Islamic alias mapping |
| Out of scope | LLM extractor; confidence calibration |
| Ontology / UI | `add_term_evidence` for every value; `<EvidenceField>` reads it (E08) |
| Standards | Auditability & Explainability; Deterministic Financial Integrity |
| Acceptance question | Can Tariq click any proposed value and see the exact sentence it came from? |
| Eval | Golden: 269/269 exact, 0 silent, 0 invented, 233/233 quotes verified |

- **E05-F01** Each proposed term shows page, quote, rule version and confidence.
- **E05-F02** A candidate whose quote does not match the page text is listed as `rejected`, never shown as a value.
- **E05-F03** For Najd, `utilisation_date` and `maturity_date` stay empty with the reason "not stated".
- **E05-F04** For Qassim, `Customer` and `Financier` map to borrower and lender roles, with the source words kept.

### Milestone M2 — Day 60: First pilot in production

#### E06 · Deterministic validation and typed defects

| Field | Value |
| --- | --- |
| Problem | Defects in executed documents (wrong totals, missing currency) reach models and limits. |
| Placement | `WD` · owner Deterministic Validation |
| Stage | 2 · Structure & Review |
| Capabilities | `CAP-WD-01`, `CAP-WD-02` |
| Key Result | KR2.3 |
| In scope | Words vs. figures; totals; date order; missing currency; clause reference; pricing interval bounds; missing schedules; review routing with confidence ≥ 0.9 |
| Out of scope | Tenant-authored validation rules |
| Standards | Deterministic Financial Integrity; Reliability & Safe Failure |
| Acceptance question | Does every FAC-004 defect show as its own named issue, whatever the extraction confidence? |
| Eval | FAC-004: all 5 defect codes fire; FAC-002 / 003 / 005: 0 false review flags; FAC-005 `3.05%` at exactly `2.00:1` |

- **E06-F01** Layla sees each defect with its code (for example `WORDS_FIGURES_MISMATCH`) and both quotes.
- **E06-F02** A value under review is withheld from the proposed record until a person decides.
- **E06-F03** A referenced but missing schedule opens a `missing` review item.

#### E07 · Effective-date resolution and amendment comparison

| Field | Value |
| --- | --- |
| Problem | "What is the Leverage limit on 30 June 2026?" needs one answer across stacked letters. |
| Placement | `WD` · owner Effective-Date Engine · contributors `CL` |
| Stage | 2 · Structure & Review |
| Capabilities | `CAP-WD-03`, `CAP-WD-04`, `CAP-CL-02` |
| Key Result | KR2.3 |
| In scope | `termInForce` per `as_of_date`; temporary vs. permanent changes; `conflicting_changes` with no winner; `not_compared` and `flag_contradiction` at save; receipt holds |
| Out of scope | Timeline UI (E13) |
| Standards | Deterministic Financial Integrity |
| Acceptance question | For any date, does the engine give one value with its clause and letter, or say clearly that there is no winner? |
| Eval | FAC-001 `3.50` / `4.00` / `3.50`; FAC-002 margin `3.15%` with maturity `2030-02-01` kept; FAC-003 floor stays `1.20:1` |

- **E07-F01** For an `as_of_date`, each effective term shows `active`, `superseded`, `reverted` or `conflicting_changes`.
- **E07-F02** A letter saved against an agreement it was not compared with is refused, and a review opens in the same step.
- **E07-F03** A backdated letter (FAC-004) holds the release.

#### E08 · Exception triage workspace and missing-document requests

| Field | Value |
| --- | --- |
| Problem | Analysts chase missing schedules by email and lose track. |
| Placement | `UI` · owner UI SDK Primitives · contributors `WD`, `CL` |
| Stage | 2 · Structure & Review |
| Capabilities | `CAP-UI-02`, `CAP-UI-03`, `CAP-UI-05` |
| Key Result | KR2.2 |
| In scope | Side-by-side PDF highlights; `<EvidenceField>`; `<ExceptionQueue>` with owner and due date; missing-document request linked to the review item; keyboard triage; EN/AR |
| Out of scope | Bulk triage; borrower upload links |
| Ontology impact | **Gap:** a missing-document request needs `assignee` and `due_at` (on `review_item` or a `core.tasks` link) |
| Standards | Accessibility & Calm UX; Arabic & RTL Parity |
| Acceptance question | Can Layla clear a Najd packet's queue using only the keyboard, and see who owes Schedules 2 and 4 and by when? |
| Eval | Median review time per facility (KR2.2) |

- **E08-F01** Layla sees open review items sorted by type: `conflict`, then `uncertain`, then `missing`.
- **E08-F02** Layla accepts or corrects a value with a reason, and the correction changes only the term its review names.
- **E08-F03** A missing schedule creates a request with an owner and a due date that Layla can mark received.

#### E09 · Checker decision and release

| Field | Value |
| --- | --- |
| Problem | A version must be released only by a different, authorised person, and a return must not damage the approved version. |
| Placement | `SG` · owner Policy & Approval · contributors `CL`, `WD`, `UI`, Audit Ledger |
| Stage | GOVERN |
| Capabilities | `CAP-SG-10`, `CAP-SG-11`, `CAP-SG-12`, `CAP-UI-06` |
| Key Result | KR2.3 |
| In scope | Four decisions: approve, approve with restrictions / hold, return for correction, reject from facility register; each with actor, timestamp and reason; Maker ≠ Checker on the server; `reopen_review` as a new version |
| Out of scope | Monetary approval caps; deal walls |
| Ontology impact | **Gap:** add hold, return and reject to `agreement` (states or Actions with `required` reason), each with a versioned code policy |
| Standards | Hybrid RBAC + ABAC; Auditability & Explainability |
| Acceptance question | Can Tariq release FAC-001 with Schedules 2 and 4 still open, see the restrictions, and is Layla unable to approve it herself? |
| Eval | Expected decisions: FAC-001 hold; FAC-002 / 003 / 005 approve; FAC-004 return; `wds_23015044` reject |

- **E09-F01** Tariq approves; the agreement becomes `ready` and the facility `active`.
- **E09-F02** Tariq approves with restrictions; the release carries visible open restrictions.
- **E09-F03** Tariq returns for correction; the agreement stays `in_review` and the prior `ready` version is unchanged.
- **E09-F04** Tariq rejects a non-facility (grant) packet from the facility register.
- **E09-F05** Layla cannot record any decision on a packet she submitted.

#### E10 · Postgres system of record and atomic save

| Field | Value |
| --- | --- |
| Problem | Real pilot data cannot live in browser storage; state and audit must never disagree. |
| Placement | `PI` · owner System of Record · contributors `CL`, `SG`, `WD` |
| Stage | GOVERN |
| Capabilities | `CAP-PI-02`, `CAP-WD-06`, `CAP-CL-01`, `CAP-SG-03` (server-side part) |
| Key Result | KR2.1 |
| In scope | Move record Actions from Dexie to Saudi Postgres; one transaction writes `Agreement`, `ReviewItem` and `AuditEvent`; grants re-checked in the transaction; optimistic version check; bitemporal tables; tenant isolation |
| Out of scope | Row-Level Security across `pgvector`; Cedar ABAC policies |
| Standards | Reliability & Safe Failure; Hybrid RBAC + ABAC |
| Acceptance question | If a Checker's grant is revoked while the screen is open, is the save refused with nothing written? |
| Risks | Migration of existing approval tests from the browser adapter |

- **E10-F01** Two reviewers saving the same draft: the second save is refused as stale (`unknown_decision`).
- **E10-F02** A batch with one failing step writes nothing.
- **E10-F03** An agreement can never be `ready` without its audit event.

#### E11 · Audit spine and export

| Field | Value |
| --- | --- |
| Problem | Auditors must see who did what, when, why and on what evidence. |
| Placement | `SG` · owner Audit Ledger · contributors `UI` |
| Stage | GOVERN |
| Capabilities | `CAP-SG-08`, `CAP-UI-06` |
| Key Result | KR2.3 |
| In scope | Append-only `UUIDv7` events; `<AuditLineageDrawer>`; audit export for Noura; read-only `credit_reader` access |
| Out of scope | Write-once `security-audit` archive copy |
| Standards | Auditability & Explainability; Portability & Interoperability |
| Acceptance question | Can Noura start from an approved Leverage limit and reach the PDF passage, rule, triage and approval reason without help? |

- **E11-F01** Noura opens the lineage of any term and sees every event in order.
- **E11-F02** Noura exports the audit trail for a facility as a file.
- **E11-F03** No user, including Admin, can edit or delete an audit event.

#### E12 · Evaluation release gate and AR/EN report

| Field | Value |
| --- | --- |
| Problem | A rule change can quietly break a scenario that worked last week. |
| Placement | `AI` · owner Evaluation Harness |
| Stage | GOVERN |
| Capabilities | `CAP-AI-04` |
| Key Result | KR3.2 |
| In scope | `pnpm eval:run` and `pnpm eval:external --no-ocr` as required CI checks; held-out set (seed 777); field-level report, Arabic and English separated |
| Out of scope | Consented pilot documents in the eval set (needs pilot consent); calibration |
| Standards | Reliability & Safe Failure |
| Acceptance question | Does a change that makes one golden fact `silent` fail the build? |

- **E12-F01** A pull request that adds a `silent` or `invented` result cannot merge.
- **E12-F02** The eval report v1 shows field-level results with Arabic and English apart.

### Milestone M3 — Day 90: Prove the loop

#### E13 · Amendment loop and effective timeline in the workbench

| Field | Value |
| --- | --- |
| Problem | Amendments are where silent errors happen; reviewers must see what changed and when. |
| Placement | `UI` · owner UI SDK Primitives · contributors `WD`, `CL` |
| Stage | 2 · Structure & Review |
| Capabilities | `CAP-UI-04`, `CAP-WD-04` |
| Key Result | KR3.2 |
| In scope | `<EffectiveTimeline>`; amendment diff beside the `ready` agreement; new version on `reopen_review` with the prior version kept |
| Out of scope | Restructuring loop from Stage 6 |
| Standards | Accessibility & Calm UX; Auditability & Explainability |
| Acceptance question | Can an analyst see on screen that Najd's `4.00:1` relief ends and `3.50:1` returns on 30 Jun 2026? |

- **E13-F01** Tariq sees each term's value over time with the letter that set each value.
- **E13-F02** Layla adds an amendment to a `ready` agreement, and the original terms stay unchanged until the new version is approved.

#### E14 · First quarterly Compliance Certificate test

| Field | Value |
| --- | --- |
| Problem | A certificate tested against the original limit, not the effective one, hides a breach. |
| Placement | `WD` · owner Covenant Test Engine · contributors `CL`, `SA` |
| Stage | 5 · Monitor & Test |
| Capabilities | `CAP-WD-05`, `CAP-CL-03`, `CAP-SA-02` |
| Key Result | KR3.2 |
| In scope | Certificate intake through E02; `add_certificate`, `add_test`, `finalize_test`; outcome `compliant` / `exception` / `inconclusive`; `record_review` with locked note; margin step-down needs Leverage `< 2.50:1` **and** a delivered certificate |
| Out of scope | Scheduled reminders (E15); automatic breach notices |
| Standards | Deterministic Financial Integrity |
| Acceptance question | Does a `3.70:1` certificate show `compliant` for March 2026 and `exception` for June 2026, each with the clause? |

- **E14-F01** Layla records a certificate, and the test uses the effective limit on its test date.
- **E14-F02** A test missing the Schedule 4 definition or the certificate shows `inconclusive`.
- **E14-F03** Tariq signs off an `exception` with a review note, and A27 sends no notice to the borrower.

#### E15 · Downstream output

| Field | Value |
| --- | --- |
| Problem | Analysts will keep a shadow spreadsheet unless approved terms flow into their own models. |
| Placement | `PI` · owner Downstream Output · contributors `SA` |
| Stage | 2 · Structure & Review |
| Capabilities | `CAP-PI-06` |
| Key Result | KR3.1 |
| In scope | Excel/CSV export of `ready` versions as of a date; typed in-process API (`ontology_sdk/client`) |
| Out of scope | REST API v1, webhooks, core-banking feed |
| Standards | Portability & Interoperability |
| Acceptance question | Can Layla export the effective terms of every `ready` facility on 30 Jun 2026 to Excel, with no `in_review` value in it? |

- **E15-F01** An export holds only `ready` versions, with the clause reference beside each value.

#### E16 · Tenant review workflow (2-hop and 1-hop)

| Field | Value |
| --- | --- |
| Problem | A bank needs strict Maker → Checker; a fund needs one authorised principal. One codebase must serve both. |
| Placement | `WD` · owner Tenant Review Workflow · contributors `SG`, `SA` |
| Stage | 2 · Structure & Review |
| Capabilities | `CAP-WD-07` |
| Key Result | KR3.4 |
| In scope | Tenant setting for 1-hop or 2-hop on the *Onboard and approve* workflow; same quote, reason and version lock in both |
| Out of scope | Workflow Builder UI for tenants |
| Standards | Hybrid RBAC + ABAC (a setting can only narrow a guard) |
| Acceptance question | Can Pilot 1 run 2-hop and Pilot 2 run 1-hop from the same release? |

- **E16-F01** In a 2-hop tenant, a decision needs a Checker other than the Maker.
- **E16-F02** In a 1-hop tenant, an authorised principal resolves an item directly, and the audit trail records the same fields.

#### E17 · Security pack and residency evidence

| Field | Value |
| --- | --- |
| Problem | Bank procurement stops on security questions, not on features. |
| Placement | `SG` · owner Policy Engine (PDP) · contributors `PI` |
| Stage | PROTECT |
| Capabilities | `CAP-SG-03`, `CAP-PI-01`, `CAP-PI-03` |
| Key Result | KR3.4 |
| In scope | Security pack v0 (Day 30) and v1 (Day 90): SAMA CSF mapping, architecture and residency diagram, subprocessor list, incident response, BCP/DR; external pen test |
| Out of scope | SOC 2 Type I report (Days 91–270) |
| Standards | KSA Data Residency & Zero-Retention AI |
| Acceptance question | Can Omar answer the bank's security questionnaire from the pack alone? |

- **E17-F01** Omar receives a security pack that names every subprocessor and shows every data store in KSA.
- **E17-F02** The pen test report has no open critical finding.

### Milestone M4 — Day 150: Monitoring live (Flow C MVP)

#### E18 · Scheduled reminders and alerts

| Field | Value |
| --- | --- |
| Problem | Waiver expiry dates live in calendars and memory; one missed date is a missed breach. |
| Placement | `WD` · owner Scheduler & Reminders · contributors `PI` |
| Stage | 5 · Monitor & Test |
| Capabilities | `CAP-WD-08`, `CAP-PI-05`, `CAP-PI-07` |
| Key Result | KR4.1 |
| In scope | Postgres outbox + `pg-boss` polling due dates and waiver expiries; idempotent key `(facility_id, test_date, reminder_type)`; email and Teams/Slack alerts with opaque links |
| Out of scope | Temporal; borrower-facing reminders |
| Business rules | Reminder lead time, recipients and delivery channels (in-app always; email, Teams/Slack optional) are tenant or user settings |
| Standards | Reliability & Safe Failure; KSA Data Residency (no figures in alert titles) |
| Acceptance question | Does Layla get exactly one reminder before Najd's relief expires, even if a worker restarts? |

- **E18-F01** Layla sees a reminder in A27 before a waiver expires and when a certificate is due, and also gets it by email or Teams/Slack if she turned that on.
- **E18-F02** A worker restart does not send the same reminder twice.

#### E19 · Breach outcome routing

| Field | Value |
| --- | --- |
| Problem | After a breach, the facility must either loop back through review or escalate, with the evidence intact. |
| Placement | `WD` · owner Covenant Test Engine · contributors `CL`, `SG` |
| Stage | 5 · Monitor & Test |
| Capabilities | `CAP-WD-05`, `CAP-WD-03`, `CAP-CL-03` |
| Key Result | KR4.1 |
| In scope | `amendment_loop`: an agreed waiver re-enters Flow A beside the `ready` agreement; `workout_escalation`: reviewed breach and clause trail sent to Noura; amendment arriving mid-test makes the test recompute `effectiveLimit(as_of)` |
| Out of scope | Stage 6 Workout records, IFRS 9 ECL |
| Standards | Deterministic Financial Integrity; Auditability & Explainability |
| Acceptance question | When a temporary 4.00 relief letter arrives during an open June test, does the test recompute, with the original terms unchanged? |

- **E19-F01** Tariq chooses amendment loop or escalation for a reviewed `exception`, with a reason.
- **E19-F02** A new letter during an `open` test runs through Flows A and B as a new version, and the test recomputes.

---

## 7. Coverage checks

### 7.1 Every workflow step has an Epic

| Step / Flow | Epics |
| --- | --- |
| 1. Ingest & triage | E02, E03, E04 |
| 2. Extract candidates | E05 |
| 3. Validate | E06 |
| 4. Resolve effective state | E07, E13 |
| 5. Triage exceptions | E08 |
| 6. Decide & publish | E09, E10, E11, E15, E16 |
| Flow C | E14, E18, E19 |
| Rails (PROTECT / GOVERN) | E01, E03, E10, E11, E12, E17 |

### 7.2 Every scenario reaches its expected decision

| Scenario | Expected decision | Epics it depends on |
| --- | --- | --- |
| FAC-001 Najd | Approve with restrictions | E05, E06, E07, E08, E09, E13, E14 |
| FAC-002 Red Sea | Approve | E02 (any order), E07 |
| FAC-003 Qassim | Approve | E05 (aliases), E07, E09 (Shariah resolution) |
| FAC-004 Diriyah | Return for correction | E06, E07, E09 |
| FAC-005 Eastern Province | Approve | E06 (interval bounds) |
| `wds_32194834` Seychelles | Approve | E06 |
| `wds_32712826` Piauí | Approve hold | E07 (receipt hold), E09 |
| `wds_32718833` Philippines | Approve pending registration | E04, E09 |
| `wds_18176628` Estreito | Approve archive version | E04 (scan → image view), E08 |
| `wds_18196499` Petite Côte | Approve mapping with hold | E04 (`compound_review`), E09 |
| `wds_13793114` Egypt | Research index only | E04 (`non_contract`, `unreadable`) |
| `wds_23015044` West Bank & Gaza | Reject → Grants | E04, E09 (reject) |
| `wds_27671334` Tunisia | Qualified brief (no loan) | E04 (`non_contract`), E05 (both citations kept) |

### 7.3 Gaps this plan must close

| Gap | Epic |
| --- | --- |
| Approve with hold, return for correction and reject from register are not in the Suite | E09 |
| Missing-document request has no owner or due date in the Suite | E08 |
| Records persist in browser storage, not Saudi Postgres | E10 |
| No email intake, PDF sandbox, job queue, scheduler or alerts | E02, E03, E18 |
| Named UI SDK Primitives (`<EvidenceField>`, `<EffectiveTimeline>`, `<ExceptionQueue>`, `<GovernedActionBar>`, `<AuditLineageDrawer>`) not built | E08, E09, E11, E13 |
| Eval runs locally but is not a required CI check | E12 |
| No KSA tenancy or security pack | E01, E17 |

## 8. Open points

1. **Capability Registry.** `capability_registry.md` (`A27-REG-001`) is referenced by the standard but not in the repository. The proposed IDs here need to be registered there.
2. **MVP Planning Framework.** The standard asks for its acceptance questions; that framework is not in the repository, so the questions in §6 are drafts.
3. **Hiring and owners.** Epics name owner Pillars, not people. Assigning people depends on the hiring choice still open in `part2_outline.md` Appendix B.10.
4. **Key Results with no Epic.** KR1.3 (pilots sign the success criteria) is business work, not product change. KR4.2 (Pilot 1 live on 2-hop) depends on E16 and bank procurement; add an Epic if a product change turns out to block it.
5. **Placement of the hold, return and reject decisions.** They can be states on `agreement` or decisions on a new review Action. That is an ontology decision to record as an ADR before E09 starts.
