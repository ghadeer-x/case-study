# Private Credit domain approvals

The [policy scenarios](policies.test.ts) exercise the [credit policies](../../../src/policies/). The [class scenarios](classes.test.ts) run each credit object's own rules on a checked record. The [credit scenarios](credit.test.ts) exercise the [drawdown and repayment classes](../../../src/domain/loan_servicing.ts), [financial calculations](../../../src/domain/calculations.ts), [covenants](../../../src/domain/covenants.ts) and [reviewed terms](../../../src/domain/terms.ts). Run them from the repository root with `pnpm test:credit domain`.

| Scenario | Expected behavior |
| --- | --- |
| `credit.drawdown` | Funding follows approval, retains the agreed terms and rechecks the entire ledger. |
| `credit.balances` | The balance of each draw on a date agrees with principal. Pending payments and approvals have no effect. |
| `credit.cutoffs` | Confirmed funding and settled payments enter principal on their value dates. A balance at the limit is within it. |
| `credit.history` | The snapshot retains the borrower limit, movements and positions after the original observations change. The total preserves cents at large amounts. |
| `credit.scope` | Only distinct facilities with the correct borrower, currency and active borrower limit qualify. |
| `credit.servicing` | Broken links, inconsistent closure, excessive payments and reservations refuse the whole report. |
| `credit.capacity` | An empty ledger contributes zero. Only settled payments on a revolver release capacity. |
| `credit.shares` | Transfers move principal between commitments on their effective dates. Lenders with multiple commitments receive one combined share. |
| `credit.transfer_refusals` | Bad amounts, scope, currency, dates and balances leave the source ledger unchanged. |
| `credit.window` | The value date may equal either contractual boundary. Missing limits leave that end open. |
| `credit.settlement` | Paying the outstanding amount proposes closure. A partial payment leaves the draw funded. |
| `credit.terms` | The cited source and its revision must match. Changing a margin requires a correction decision. |
| `credit.covenants` | A dated override supersedes the base only on its named tests. Missing or ambiguous limits fail. Threshold comparisons preserve decimal precision. |
| `contract.in_force` | The latest change governs from its first day. A change that ends gives way to the value it replaced. |
| `contract.open` | Letters that leave the governing value open give no value. |
| `contract.contradictions` | A letter contradicts an agreement signed after it, or a clause that holds another covenant. |
| `policies.release` | Release names each unmet requirement: verified evidence, closed reviews, complete pricing. |
| `policies.drawdown` | Approval checks terms, funds and period. Funding checks terms and period again. |
| `policies.states` | Allocation and transfer need a released agreement. A breach can be reviewed but not cleared. |
| `repayment_profile.profile` | Only prose qualifies as a repayment profile for search, in English or Arabic. Names, codes, dates and bare amounts do not. |
| `layers.imports` | No layer imports one above it, the app, the browser or a store. |
| [Suite names](suite_names.ts) | A reading rule that names a field the Suite does not have fails the type check. |
| `policies.catalog` | Every policy, the action it guards and its version. |

The [Dexie scenarios](../../../../../app/tests/approvals/adapters/private_credit/credit_reports.test.ts) cover authorization and persistence. The [browser check](../../../../../app/tests/browser_credit_reports.mjs) exercises both languages.
