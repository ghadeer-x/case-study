# `@a27/eval`: Evaluation Corpus, Scorer & Synthetic PDF Generator (`deliverables/eval/`)

This TypeScript package provides the evaluation datasets and synthetic credit-facility PDF generator (Zod schemas in [`zod_schemas.ts`](./src/adapters/zod_schemas.ts), PDFs rendered with `pdfkit`). See [Deterministic vs. AI Boundary](../../README.md#deterministic-vs-ai-boundary) for the boundaries between AI extraction, deterministic checks, and human review.

**[Browse the canonical Stage 2 workflow & 15 scenarios](../docs/WORKFLOW_AND_SCENARIOS.md)** for Flows A/B/C (states, stack, saga, risks) and acceptance criteria across all 5 synthetic facilities and 10 public stress-test documents.

1. **`golden/`** — 5 synthetic credit facilities (10 PDFs) with exact ground-truth labels (`expected.json`) aligned to Appendix B, including amendments, validation traps, and human-review routing expectations.
2. **`external/`** contains eight World Bank PDFs, an Arabic bank template and a signed Arabic loan scan.
3. **`src/`** — Flat Hexagonal layout: `domain/` (`document_spec`, [`golden_specs/`](./src/domain/golden_specs/README.md), [`synthetic_generator/`](./src/domain/synthetic_generator/README.md)), `ports/` (`pdf_renderer`, `corpus_store`), `adapters/` (`pdfkit_renderer`, `fs_corpus_store`, `eval_commands`), and `eval_service.ts`.

---

## 1. Synthetic Golden Corpus (`golden/`)

Every case directory contains `docs/*.pdf` and `expected.json` (validated against `EvalCaseSchema`). All cases are indexed in [`manifest.json`](./manifest.json).

| Case ID | Facility | Difficulty | PDFs | What It Tests |
| :--- | :--- | :--- | :---: | :--- |
| [`FAC-001`](../docs/WORKFLOW_AND_SCENARIOS.md#fac-001) | Najd Logistics Holdings LLC | `baseline` | 2 | Exact **Appendix A** canonical baseline: relative maturity abstention (must not invent dates), Facility B unstated maturity, missing Schedules 2 & 4, margin step-down, temporary 2-quarter Leverage amendment with before/during/reverted snapshots. |
| [`FAC-002`](../docs/WORKFLOW_AND_SCENARIOS.md#fac-002) | Red Sea Renewable Infrastructure CJSC | `hard` | 3 | Multi-currency (USD/SOFR + SAR/SAIBOR), tabular facility summary, and **stacked amendments** (Amendment 2 supersedes Amendment 1 on Margin while preserving Amendment 1's maturity extension). |
| [`FAC-003`](../docs/WORKFLOW_AND_SCENARIOS.md#fac-003) | Qassim Agri-Industrial Co. | `intermediate` | 2 | KSA Shariah-compliant **Commodity Murabaha** (`Customer`/`Financier`, `Profit Rate`, Shariah governing-law qualification) + permanent DSCR covenant amendment. |
| [`FAC-004`](../docs/WORKFLOW_AND_SCENARIOS.md#fac-004) | Diriyah Hospitality & Real Estate LLC | `adversarial` | 2 | **Validation & human-review traps**: words-vs-figures amount conflict (`120M` vs `125M`), missing currency on Facility B, unquantified covenant, backdated amendment, and conflicting Clause `5(b)` reference. |
| [`FAC-005`](../docs/WORKFLOW_AND_SCENARIOS.md#fac-005) | Eastern Province Petrochemical Services Ltd. | `intermediate` | 1 | 3 tranches (Term, Capex, RCF), multi-tier tabular Margin ratchet grid, monetary Minimum Tangible Net Worth covenant (`SAR 150,000,000`), zero amendments. |

### Commands (from repo root via `pnpm`)

```bash
# Score the Private Credit extraction. Exits with 1 until every case passes
pnpm eval:run
pnpm eval:run --case FAC-004 --details
pnpm eval:run --corpus deliverables/eval/regression

# Inspect the golden corpus
pnpm eval:inspect

# Build code-reproducible golden specs (FAC-005 + future specs) and refresh manifest.json
pnpm eval:build-golden

# Generate more synthetic PDFs + paired expected.json for regression testing
pnpm eval:generate --count 10 --seed 100 --profile mixed

# Targeted profiles: clean | amended | adversarial | mixed
pnpm eval:generate --count 5 --seed 200 --profile adversarial --output deliverables/eval/regression_adv
```

### How a case is scored

The [extractor](./src/adapters/suite_extractor.ts) receives the PDFs and the dates to answer for, never `expected.json`. The [score](./src/domain/scoring/score_case.ts) then compares its answers with the key, one fact at a time.

| Result | Meaning |
| :--- | :--- |
| `exact`, `wrong` | The value matches the key, or does not. A disputed value accepted without a review is wrong. |
| `referred` | A person was asked about a value the documents do state. |
| `silent` | The documents state it, and nobody was told it is missing. This is the most dangerous result. |
| `invented`, `absent` | A value for a term the documents do not state, against terms correctly left empty. |
| `defects`, `reviews`, `quotes` | Expected validation codes reported, required reviews raised, and quotes that match the page exactly. |

- A case passes only when all of these are right. Precision is exact over answered. Accuracy is exact over known.
- Layout never decides: "3.50" equals "3.5", and "twelve" equals "12". A quoted passage must contain the expected wording.
- Summaries, notes and definitions in the key are an editor's own words, so they are not scored.
- A request about a whole group, such as "a covenant here could not be read", counts as `referred` for each record in the group with no answer of its own. It never hides a fact missing from a record that was read.
- When a key says a schedule is referred to and not provided, the extractor must report it and ask a person, whether or not the key lists the defect.
- When a letter disputes a term, the review may be on the letter or on the term it changes. If neither is in review, it is wrong.
- A letter is read beside the case's agreement, as in the app once a person names it.
- A term with no field in the Suite counts as missing, such as a profit rate or a second pricing step.
- The [recorded score](./tests/approvals/adapters/approved/golden.score.approved.txt) is a measurement, not a target. Run `pnpm test:eval` to see what a change gains or loses.
- Generate fresh cases to check that a rule was not fitted to these five documents.

## Latest results and what they prove

Measured on 23 Dec 2026. Re-run before quoting.

| Set | Command | Result |
| :--- | :--- | :--- |
| Golden: 5 facilities, 10 PDFs | `pnpm eval:run` | **5/5 pass · 269/269 facts exact · 0 silent · 0 invented · 233/233 quotes verified** |
| Held-out: 20 generated facilities | `pnpm eval:generate --count 20 --seed 777 --profile mixed --output <dir>` then `pnpm eval:run --corpus <dir>` | **20/20 pass · 976/976 exact · 0 silent · 0 invented** |
| Real-world: 10 public PDFs | `pnpm eval:external --no-ocr` | **10/10 safe · 17/17 quotes verified · 0 invented**. 2 contracts extracted (5 and 6 facts), 1 compound file flagged, 1 non-contract gated, 6 scans stopped at triage |

**Checks that the score is earned:**

- The extractor receives only PDF bytes and the dates to answer for ([port](./src/ports/facility_extractor.ts)). The document kind is recognized from the text, not the filename.
- FAC-001's key scored against FAC-003's PDFs fails (18/58). FAC-001 without its amendment letter returns `3.50` instead of `4.00` on 31 Dec 2025. The result comes from the documents.

**What the results do not prove:**

- The generator shares templates with the golden set, so the held-out run tests new values and combinations, not new drafting.
- On drafting the rules were not written for, recall drops and terms go to review. Known misses, each sent to a person and never silently dropped:
  - a single facility defined as `(the "Facility")` rather than introduced as `Facility A:`, so its amount, type and maturity go to review;
  - a maturity date stated only as a defined term ("the last of which falls on 30 June 2030 (the "Final Maturity Date")");
  - a threshold written as `3.5 times` is found but held for review rather than settled.
- Repayment frequency is scored by wording (`mentions`), so a sentence that contains "quarterly" passes. The brief asks for a description or schedule reference here, not a structured schedule.
- Confidence is not calibrated. Routing uses a fixed `0.9` threshold.

---

## 2. Real Public PDFs (`external/`)

The [manifest](./external/manifest.json) records each source, including the [World Bank Documents & Reports](https://documents.worldbank.org/) archive.

### Signed Arabic loan and blank template

| File | Pages | What to check |
| --- | ---: | --- |
| [Kuwait Fund loan 1061](./external/arabic/kuwait_fund_1061_batroun_ar.pdf) ([public source](https://legal-agenda.com/wp-content/uploads/2023/12/3.pdf)) | 37 | Use the original fax-compressed scan. The first two pages precede the agreement. Page 5 states KWD 18,200,000 and 2% interest. The signatures are on page 24. Pages 25 and 26 give 40 principal instalments of KWD 455,000. |
| [INVESTBANK revolving loan](./external/arabic/investbank_revolving_loan_ar.pdf) | 11 | Check Arabic glyph normalization on the text layer. The empty fields must stay empty. |

Run these from the repository root with local Chromium installed.

```sh
pnpm run test:ocr
pnpm run eval:external --case ar_kuwait_fund_1061 --details
pnpm run eval:external --case ar_kuwait_fund_1061 --full --details
```

The first command reads the terms and repayment table in both readers. The second samples six pages listed in the manifest. The last processes all pages. Use `--no-ocr` to check that the scan is flagged as unreadable without recognition. Verified quotes measure whether a citation points to the original reading. A reviewer still has to compare that reading with the printed figures.

### English Loan Agreements & Amendments (`external/english/`)

| File | Pages | Type | Notes |
| :--- | :---: | :--- | :--- |
| `wds_32194834_official_documents_loan_agreement_for_loan.pdf` | 10 | Native text | Loan Agreement (`Loan 9149-SC`, 2020) [Scenario](../docs/WORKFLOW_AND_SCENARIOS.md#3-ten-real-public-document-scenarios-unlabeled-ingestion--scan-stress-tests) |
| `wds_32718833_official_documents_amendment_to_loan_agree.pdf` | 5 | Unreliable text layer | Amendment to Loan Agreement (`Loan 9105-PH`, 2020). Verify the loan ID and date against the page images. [Scenario](../docs/WORKFLOW_AND_SCENARIOS.md#3-ten-real-public-document-scenarios-unlabeled-ingestion--scan-stress-tests) |
| `wds_32712826_official_documents_amendment_and_restateme.pdf` | 42 | Native text | Amendment & Restatement of Loan Agreement (`Loan 8575-BR`, 2020) [Scenario](../docs/WORKFLOW_AND_SCENARIOS.md#3-ten-real-public-document-scenarios-unlabeled-ingestion--scan-stress-tests) |

### Image-Scanned Loan Agreements (`external/scanned/`)

| File | Pages | Type | Notes |
| :--- | :---: | :--- | :--- |
| `wds_18176628_brazil_estreito_hydroelectric_project_loan.pdf` | 24 | **Image scan** (1-bit `CCITTFaxDecode`) | Estreito amended agreement (1966). The archive lists Loan 0403 and the scan shows `403-474 BR`. Check both repayment columns. [Scenario](../docs/WORKFLOW_AND_SCENARIOS.md#3-ten-real-public-document-scenarios-unlabeled-ingestion--scan-stress-tests) |
| `wds_18196499_senegal_petite_cote_tourism_project_loan_1.pdf` | 69 | **Image scan** (1-bit `CCITTFaxDecode`) | Loans `1413-SE` and `1412-T-SE` (1977) and their joint amendment (1980). Tests OCR and document boundaries. [Scenario](../docs/WORKFLOW_AND_SCENARIOS.md#3-ten-real-public-document-scenarios-unlabeled-ingestion--scan-stress-tests) |

### Arabic Program Documents (`external/arabic/`)

| File | Pages | Text Layer | Notes |
| :--- | :---: | :--- | :--- |
| `wds_27671334_wds_27671334.pdf` | 61 | Valid Unicode Arabic | Tunisia Business Environment DPL (2017). Compare loan and grant wording across pages. [Scenario](../docs/WORKFLOW_AND_SCENARIOS.md#3-ten-real-public-document-scenarios-unlabeled-ingestion--scan-stress-tests) |
| `wds_13793114_document.pdf` | 99 | Legacy broken encoding | Egypt Affordable Mortgage Finance proposal (2009). Check for damaged Arabic text and unreadable digits. [Scenario](../docs/WORKFLOW_AND_SCENARIOS.md#3-ten-real-public-document-scenarios-unlabeled-ingestion--scan-stress-tests) |
| `wds_23015044_document.pdf` | 63 | Image-heavy / mixed text quality | West Bank and Gaza additional grant proposal (2014). The first five pages contain 227 images. The financing table on page 6 requires image review. [Scenario](../docs/WORKFLOW_AND_SCENARIOS.md#3-ten-real-public-document-scenarios-unlabeled-ingestion--scan-stress-tests) |
