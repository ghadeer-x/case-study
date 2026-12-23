# Golden Specs Registry (`deliverables/eval/src/domain/golden_specs/`)

> **Zero-assumption onboarding guide & registry for A27's golden evaluation cases.**  
> Shared domain terms are defined in [`docs/UBIQUITOUS_LANGUAGE.md`](../../../../../docs/UBIQUITOUS_LANGUAGE.md).

---

## 1. How the Golden Corpus Is Stored

The materialized golden corpus lives under [`deliverables/eval/golden/`](../../../golden/) (`FAC-001`–`FAC-005`, 10 PDFs + paired `expected.json`):

- **`FAC-001`–`FAC-004`** are stored directly as **frozen PDFs + `expected.json`** (no duplicate TS spec code to maintain).
- **`FAC-005`** ([`fac_005_eastern_petrochem.ts`](./fac_005_eastern_petrochem.ts)) is kept as the **code-reproducible spec template** so new golden cases (`FAC-006`, etc.) can be authored cleanly in TypeScript and materialized via `pnpm eval:build-golden`.

---

## 2. Golden Case Registry

| Case ID | Source | Difficulty | Docs | Focus & Key Edge Cases Tested |
| :--- | :--- | :--- | :---: | :--- |
| `FAC-001` | Frozen PDFs ([`golden/FAC-001.../`](../../../golden/FAC-001_najd_logistics_holdings_llc/)) | `baseline` | 2 | **Appendix A canonical baseline:** relative maturity abstention (`null` dates), Facility B unstated maturity, missing Schedules 2 & 4, margin step-down, temporary 2-quarter Leverage waiver tested before (`2025-09-30`), during (`2025-12-31`), and after reversion (`2026-06-30`). |
| `FAC-002` | Frozen PDFs ([`golden/FAC-002.../`](../../../golden/FAC-002_red_sea_renewable_infrastruc/)) | `hard` | 3 | **Stacked superseding amendments & multi-currency:** USD (`3-month Term SOFR`) + SAR (`3-month SAIBOR`), tabular tranche schedule, Amendment 2 supersedes Amendment 1 on Margin while preserving Amendment 1's maturity extension, mixed first/second security rankings. |
| `FAC-003` | Frozen PDFs ([`golden/FAC-003.../`](../../../golden/FAC-003_qassim_agri_industrial_co/)) | `intermediate` | 2 | **Islamic Murabaha & permanent amendment:** `Customer`/`Financier` aliases, `Profit Rate` (`profit_rate`), Shariah governing-law qualification, permanent DSCR floor reduction (`1.35:1 -> 1.20:1`), share pledge + corporate guarantee. |
| `FAC-004` | Frozen PDFs ([`golden/FAC-004.../`](../../../golden/FAC-004_diriyah_hospitality_real_est/)) | `adversarial` | 2 | **5 adversarial validation & review traps:** words-vs-figures conflict (`120M` vs `125M`), missing currency on Facility B, unquantified Minimum Liquidity covenant, backdated amendment (`2025-05-10` < `2025-05-18`), and ambiguous Clause `5(b)` reference naming Leverage (must NOT auto-apply; must route to human review). |
| `FAC-005` | Code spec ([`fac_005_eastern_petrochem.ts`](./fac_005_eastern_petrochem.ts)) | `intermediate` | 1 | **Code-reproducible template:** 3 tranches (`term_loan`, `capex_facility`, `revolving_credit_facility`), 3-tier tabular Margin ratchet grid, mixed ratio + monetary (`SAR 150M` TNW) covenants with mixed test bases (`rolling 12 months` vs `point in time`), zero amendments. |

---

## 3. Common Workflows (Run from Repo Root)

```bash
# Build code-reproducible golden specs (FAC-005 + any new specs) and refresh manifest.json across all golden cases
pnpm eval:build-golden

# Inspect all materialized golden cases (FAC-001..FAC-005)
pnpm eval:inspect

# Typecheck the workspace
pnpm typecheck
```

---

## 4. How to Add a New Golden Case

1. Copy [`fac_005_eastern_petrochem.ts`](./fac_005_eastern_petrochem.ts) to `fac_006_<short_name>.ts` exporting `buildFac006<Name>(): GeneratedFacilityBundle` (pure data — zero `fs` or `pdfkit` imports; validated by `EvalCaseSchema` from `@a27/core`).
2. Export and append the builder in [`./index.ts`](./index.ts).
3. Add a row to the **Golden Case Registry** table above.
4. Run `pnpm typecheck && pnpm eval:build-golden && pnpm eval:inspect`.

---

## 5. References

- **Ubiquitous Language Explorer:** [`deliverables/docs/ubiquitous_language_explorer.html`](../../../../docs/ubiquitous_language_explorer.html)
- **Case Study (Appendix A & Appendix B):** [`case_study.md`](../../../../../case_study.md)
- **Deterministic vs. AI Boundary:** [`README.md#deterministic-vs-ai-boundary`](../../../../../README.md#deterministic-vs-ai-boundary)
- **Canonical Zod Schemas (`@a27/eval`):** [`deliverables/eval/src/adapters/zod_schemas.ts`](../../adapters/zod_schemas.ts)
- **Domain Spec Types (`GeneratedFacilityBundle`):** [`deliverables/eval/src/domain/document_spec.ts`](../document_spec.ts)
- **Materialized Golden Corpus Output:** [`deliverables/eval/golden/`](../../../golden/)
