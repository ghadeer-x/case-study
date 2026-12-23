# Document extraction

Run `pnpm test` in `packages/document_extraction`.

| Scenario | Expected result |
| --- | --- |
| [Context and span contracts](contracts.test.ts) | Validate extractor versions, target ownership, document kinds and exact evidence spans independently of Suite releases. |
| [Page text](page_text.test.ts), [clauses](clauses.test.ts), [digital page](digital_page.test.ts), [lexicon](lexicon.test.ts) | Reconstruct the page, project read-only digital page blocks with exact inline highlights, and identify clauses and matching terms with precise locations. |
| [Scan readings](ocr.test.ts) | Bound raster size and numeric retries. Keep word confidence, source coordinates and a separate retry. |
| [Parsers](parsers.test.ts), [party names](party_names.test.ts) | Preserve exact values and identify matching names. Refuse ambiguous terms. |
| [Save plan](save_plan.test.ts) | Resolve dependencies before writes and restrict party creation to declared relationships. |
