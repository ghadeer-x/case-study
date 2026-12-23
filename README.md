# A27: Facility Terms Extraction & Review

This repository is scoped to **facility terms extraction**: turning credit facility agreements and their amendment letters into **structured, evidenced, reviewable records** that a covenant-monitoring workflow can rely on. The core deliverable packages (`deliverables/`) are host-agnostic TypeScript designed to run server-side behind real authentication, PostgreSQL persistence, and server-enforced permissions in production.

As a bonus, the repo includes an **[ugly skeleton](#explore-the-ugly-skeleton)** (`ugly_skeleton/`) for **prototyping and data modeling**—a lightweight sandbox to walk through workflows, explore the domain models, and see extracted terms in action.

> **Prototype scope note:** The interactive UI prototype (`ugly_skeleton/app`) runs **purely client-side in the browser** (local IndexedDB via Dexie) **strictly for domain modeling, workflow validation, and UX prototyping**. 

| Result (measured from this checkout) | |
| --- | --- |
| Golden set: 5 synthetic facilities, 10 PDFs, incl. amendments, Murabaha, adversarial traps | **269/269 facts exact · 0 silent · 0 invented · 233/233 quotes verified** |
| Held-out: 20 newly generated facilities (`--seed 777`) | **976/976 exact · 0 silent · 0 invented** |
| Real-world: 10 public PDFs (World Bank English, Arabic, scans) | **10/10 safe · 17/17 quotes verified · 0 invented** (low recall: see [Limitations](#known-limitations)) |
| Automated tests (all 10 deliverable packages) | **173 passing** |

---

## Quick start

Requirements: **Node.js 24+** and **pnpm 11+**.

```bash
pnpm install
pnpm check:deliverables      # typecheck all 10 deliverable packages
pnpm test:deliverables       # 173 tests across all 10 deliverable packages
pnpm eval:run                # score the extractor on the golden set
```

## Demo

```bash
# 1. Accuracy on the golden set (field-level, one line per facility)
pnpm eval:run
pnpm eval:run --case FAC-004 --details       # the adversarial case

# 2. Check that rules were not fitted to the five golden documents
pnpm eval:generate --count 20 --seed 777 --profile mixed --output /tmp/heldout
pnpm eval:run --corpus /tmp/heldout

# 3. Safety on real documents the reader was never built for
pnpm eval:external --no-ocr                  # drop --no-ocr to run offline OCR (slower)

# 4. Inspect the corpus
pnpm eval:inspect
pnpm cli help
```

## Read next

| What | Where |
| --- | --- |
| The case-study workflow (six steps, Flows A, B and C) | [deliverables/docs/workflows.md](deliverables/docs/workflows.md) |
| MVP capabilities and delivery Epics | [deliverables/docs/mvp_capabilities_and_epics.md](deliverables/docs/mvp_capabilities_and_epics.md) |
| The shared vocabulary, as a page you can search | Open [deliverables/docs/ubiquitous_language_explorer.html](deliverables/docs/ubiquitous_language_explorer.html) in a browser |

## Explore the ugly skeleton

The [ugly skeleton](ugly_skeleton/README.md) is a front-end-only simulation of the product. It runs in your browser, keeps its data in IndexedDB, and needs no server or account. Use it to see the workflow on real Najd documents and to inspect the data models behind it.

### 1. Start it

```bash
pnpm install                      # once, from the repo root
cd ugly_skeleton/app
pnpm run i18n                     # build the English and Arabic messages
pnpm dev                          # open the URL that Vite prints
```

> **If the page looks unstyled** (transparent panels, menus on top of each other): Tailwind v4 skips files that git ignores, and the root `.gitignore` currently lists the app sources. Remove `ugly_skeleton/app` from `.gitignore` and restart `pnpm dev`.

### 2. Walk through the workflow

Use the user menu (top right) → **Switch user** → **Al-Waha Root**, then open **Private credit → Facility Review**. The PDFs are in [`deliverables/eval/golden/FAC-001_najd_logistics_holdings_llc/docs/`](deliverables/eval/golden/FAC-001_najd_logistics_holdings_llc/docs/).

| Flow | Do this | Look for |
| --- | --- | --- |
| **A: import and check** | **Import PDF** → `01_facility_agreement.pdf` | Each term next to its highlighted source text; terms marked "Not found in the document"; the Title conflict you must settle before **Import** turns on |
| **B: review** | Open **Pending reviews**, then a row → **Open as page** | Why each item needs a person (for example, Schedule 4 is cited but not attached) |
| **C: amendment loop** | **Import PDF** → `02_amendment_letter.pdf`, link it to the agreement | Leverage limit 3.50 → 4.00 for clause 5(a), effective 31 Dec 2025; then **Amendment history** and **Covenant desk** |

Not built yet: the Checker's decision in Flow B (the sections are read-only) and covenant tests from compliance certificates in Flow C.

### 3. Screen-by-screen guide

These screenshots show one run of the steps above on the Najd FAC-001 documents, as **Al-Waha Root**. Every file is in [deliverables/docs/screenshots/](deliverables/docs/screenshots/).

#### Flow A: Import the agreement, read it and check it

**A0. Facility Review before the import.** The tables are empty. **Import PDF** is at the top right.

![Facility Review before import](deliverables/docs/screenshots/B1-facility-review.png)

**A1. Read the agreement.** Choose `01_facility_agreement.pdf`. The app suggests the document type (*Facility agreement · Suggested*) and lists each term it found on the left. The PDF on the right highlights the passage behind every term. "8 to decide" counts the terms that need a person. Here the Title has **Conflicting values**, so **Import** stays off.

![Import PDF: terms next to the highlighted agreement](deliverables/docs/screenshots/A1-import-agreement-terms.png)

**A2. Gaps are shown, not guessed.** The utilisation date, maturity date and repayment profile of Facility B are **Not found in the document**. The repayment schedule is **Not certain**, because the agreement cites Schedule 2 and the PDF does not include it. Each gap asks you for an answer instead of filling in a value.

![Terms marked Not found and Not certain](deliverables/docs/screenshots/A3-import-gaps-not-found.png)

**A3. Every open term has an answer.** After you pick the Title and choose **Leave empty** (or a value) for each gap, **Import** turns on.

![All open terms decided](deliverables/docs/screenshots/A3b-import-decided.png)

**A4. Saved with evidence.** The import saves 78 records, each linked to the passage it came from: 2 credit facilities, 2 covenant limits, 42 term evidence records and 7 review items, among others. Reading and checks run on this device.

![Import result: 78 records saved](deliverables/docs/screenshots/A4-import-saved.png)

#### Flow B: Review what the reader could not settle

**B1. Pending reviews.** The 7 review items from the import wait here for a person.

![Pending reviews with 7 rows](deliverables/docs/screenshots/B2-pending-reviews.png)

**B2. One review item.** Open a row with **Open as page**. The item says which field is in doubt, why (*the agreement refers to this attachment, and the document does not include it*), what the reader found (*Schedule 4*), and which covenant it belongs to (*Leverage · 5(a)*).

![Review item: definition_reference uncertain](deliverables/docs/screenshots/B3-review-item-record.png)

**B3. Agreement parties.** The borrower (*Najd Logistics Holdings LLC*, Beneficiary) and the lender (*Al-Waha Commercial Bank*, Financier), both read from the agreement.

![Agreement parties](deliverables/docs/screenshots/B5-agreement-parties.png)

**B4. Validated terms.** This stays empty until a Checker approves the terms. The approve, approve with hold, return and reject actions are **not built yet**, so the sections show *Read-only*.

![Validated terms, empty until approval](deliverables/docs/screenshots/B4-validated-terms.png)

#### Flow C: Amendment loop and covenant desk

**C1. Read the amendment letter.** Choose `02_amendment_letter.pdf`. The app reads the letter date (2025-09-02), the amended clause 5(a), the effective date (2025-12-31), the test dates and the end date (*92% sure*). The letter does not name the agreement in a form the app can match, so **Credit agreement** says **Not found in the document** and asks you to choose the record.

![Import of the amendment letter](deliverables/docs/screenshots/C1-import-amendment-letter.png)

**C2. Link the change to the term it overrides.** Choose the agreement, the *Leverage · 5(a)* covenant, and the limit it overrides (*3.50 from 2025-03-14*). The new threshold is **4.00** for the test dates 31 Dec 2025 and 31 Mar 2026 only. The highlights on the right show the exact words.

![Amendment linked to the covenant and the limit it overrides](deliverables/docs/screenshots/C2-amendment-compared.png)

**C3. Saved.** The amendment is saved as 17 records: 1 amendment, 1 new covenant limit, 12 term evidence records and 3 source materials. The new limit is a separate record linked to the 3.50 limit it overrides; the 3.50 limit is not edited.

![Amendment import result](deliverables/docs/screenshots/C3-amendment-saved.png)

**C4. Amendment history.** One row per letter: letter date, effective date, amended clauses and the fingerprint (`sha256`) of the document.

![Amendment history](deliverables/docs/screenshots/C4-amendment-history.png)

**C5. Changed terms.** This table lists margin and commitment changes. It is empty here, because this letter changes a covenant limit, not pricing.

![Changed terms](deliverables/docs/screenshots/C5-changed-terms.png)

**C6. Covenant desk.** *Tests for review* and *All tests* fill when a compliance certificate is tested against the limit in force on its date. Certificate import and covenant tests are **not built yet**, so both tables are empty.

![Covenant desk](deliverables/docs/screenshots/C6-covenant-desk.png)

### 4. Check the data models

The models are written once, as YAML, and both the app and the SDK are generated from them.

| Look at | Where |
| --- | --- |
| Objects, properties, states and actions (the "tables") | [deliverables/suites/definitions/*/blueprints/](deliverables/suites/definitions/). Start with [private_credit/blueprints/facilities.yaml](deliverables/suites/definitions/private_credit/blueprints/facilities.yaml) (`agreement`: `new → in_review → ready`) and [covenant_monitoring.yaml](deliverables/suites/definitions/private_credit/blueprints/covenant_monitoring.yaml) |
| Which screens show which objects | [deliverables/suites/definitions/*/applications/](deliverables/suites/definitions/), for example [facility_review.yaml](deliverables/suites/definitions/private_credit/applications/facility_review.yaml) |
| The rules every definition must follow | [deliverables/suites/schemas/v1/suite.schema.json](deliverables/suites/schemas/v1/suite.schema.json) |
| The live records in your browser | In the app, choose **Data** (bottom of the sidebar). Or use DevTools → Application → IndexedDB |
