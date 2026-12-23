# Synthetic Generator (`deliverables/eval/src/domain/synthetic_generator/`)

> **Zero-assumption onboarding guide & module registry for A27's seeded synthetic credit-facility generator.**  
> Shared domain terms are defined in [`docs/UBIQUITOUS_LANGUAGE.md`](../../../../../docs/UBIQUITOUS_LANGUAGE.md).

---

## 1. What It Does

While [`golden_specs/`](../golden_specs/README.md) provides a small, fixed, hand-curated benchmark (`FAC-001`..`FAC-005`), the **synthetic generator** lets you deterministically produce arbitrarily large **regression batches** (`REG-001`..`REG-N`) on demand.

Given `(caseId, seed, profile)`, `generateSyntheticFacility()` returns a pure `GeneratedFacilityBundle`:
- One or two structured legal document specs (`01_facility_agreement.pdf` + optional `02_amendment_letter.pdf`), and
- Exact paired ground truth (`EvalCase` validated by `@a27/core`, including `expected_evidence`, `expected_validation_issues`, `expected_review_flags`, and `effective_covenants_snapshots`).

Because randomness uses a pure **Mulberry32** PRNG (`SeededRng`), running the same `--seed` and `--profile` always produces identical cases for reproducible CI regressions.

---

## 2. Module Registry

All public exports are re-exported from [`index.ts`](./index.ts).

| File | Responsibility |
| :--- | :--- |
| [`rng.ts`](./rng.ts) | Deterministic `SeededRng` (Mulberry32) + ISO/legal date and currency formatting helpers. |
| [`pools.ts`](./pools.ts) | Fictional entity & domain value pools (Saudi/GCC borrowers, lenders, currencies, benchmarks, governing laws, security properties, and `ADVERSARIAL_TRAPS`). |
| [`document_builder.ts`](./document_builder.ts) | Pure `LegalDocumentSpec` builders (`buildBaseAgreementSpec`, `buildAmendmentLetterSpec`) — zero `fs` or `pdfkit`. |
| [`generate_facility.ts`](./generate_facility.ts) | Main `generateSyntheticFacility(caseId, seed, profile)` orchestrator combining pools, profiles, traps, and ground truth. |

---

## 3. Generator Profiles

| Profile | Difficulty | What It Generates |
| :--- | :--- | :--- |
| `clean` | `baseline` | Fixed Utilisation & Maturity dates, complete covenants, optional permanent amendment, zero injected defects. |
| `amended` | `intermediate` | Always includes an Amendment Letter (weighted toward temporary 2-quarter Leverage waivers with reversion snapshots), missing external Schedules (`Schedule 2` / `Schedule 4`), and 50% chance of relative maturity. |
| `adversarial` | `adversarial` | Injects **2 random traps** from `ADVERSARIAL_TRAPS` (below) and emits the matching `expected_validation_issues` and `expected_review_flags`. |
| `mixed` | varies | Randomly picks among `clean`, `amended`, and `adversarial` per case using the seed. |

---

## 4. Adversarial Traps Registry (`pools.ts`)

| Trap Key | What Gets Injected into the PDF | Expected Validation Code | Must Route to Review? |
| :--- | :--- | :--- | :---: |
| `words_figures_mismatch` | Facility A words amount is `+5M` higher than figures | `WORDS_FIGURES_MISMATCH` (`error`) | Yes (`conflict`) |
| `relative_maturity` | Contingent Utilisation Date + relative tenor only (`null` dates) | `UNDEFINED_UTILISATION_DATE`, `RELATIVE_MATURITY_ONLY` (`warning`) | No (abstention check) |
| `missing_currency_b` | Facility B amount omits currency code (`currency: null`) | `MISSING_CURRENCY` (`error`) | Yes (`ambiguity`) |
| `ambiguous_amendment_clause` | Amendment names Leverage but cites Clause `5(b)` (DSCR) | `AMBIGUOUS_CLAUSE_REFERENCE` (`error`) | Yes (`conflict`, unapplied) |
| `amendment_precedes_agreement` | Amendment dated 20 days before Facility Agreement | `AMENDMENT_PRECEDES_AGREEMENT` (`error`) | Yes (`validation_error`) |

---

## 5. Common Workflows (Run from Repo Root)

```bash
# Generate 10 mixed synthetic facilities into deliverables/eval/regression/
pnpm eval:generate --count 10 --seed 100 --profile mixed

# Generate a targeted adversarial batch
pnpm eval:generate --count 5 --seed 200 --profile adversarial --prefix ADV --output deliverables/eval/regression_adv

# Inspect a generated batch
pnpm cli eval:inspect --corpus deliverables/eval/regression
```

*(Output folders matching `deliverables/eval/regression*/` are `.gitignore`d by default.)*

---

## 6. How to Extend the Generator

- **Add more realistic MENA entities / currencies / benchmarks:** Append entries in [`pools.ts`](./pools.ts).
- **Add new clause layouts or tables:** Update [`document_builder.ts`](./document_builder.ts).
- **Add a new adversarial trap:**
  1. Add the key to `ADVERSARIAL_TRAPS` in [`pools.ts`](./pools.ts).
  2. Implement its document injection + `validationIssues` / `reviewFlags` expectations in [`generate_facility.ts`](./generate_facility.ts).
  3. Document it in the **Adversarial Traps Registry** table above.
  4. Verify with `pnpm typecheck && pnpm eval:generate --count 3 --seed 1 --profile adversarial`.

---

## 7. References

- **Ubiquitous Language Explorer:** [`deliverables/docs/ubiquitous_language_explorer.html`](../../../../docs/ubiquitous_language_explorer.html)
- **Deterministic vs. AI Boundary:** [`README.md#deterministic-vs-ai-boundary`](../../../../../README.md#deterministic-vs-ai-boundary)
- **Golden Specs Registry:** [`../golden_specs/README.md`](../golden_specs/README.md)
- **Canonical Zod Schemas (`@a27/eval`):** [`deliverables/eval/src/domain/schemas.ts`](../schemas.ts)
