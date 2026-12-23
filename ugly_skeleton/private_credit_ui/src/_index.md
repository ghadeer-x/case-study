# Private Credit UI

`@a27/private-credit-ui` supplies the Private Credit application Page controls and credit searches for Knowledge. Both use the object client for records and governed answers. Only the app's composition imports it: [plugins.ts](../../../app/src/composition/plugins.ts) uses the main entry, which holds no Svelte, and [ui_plugins.ts](../../../app/src/composition/ui_plugins.ts) uses `@a27/private-credit-ui/ui`.

- It imports only its own files and shared packages. The [layer test](../tests/approvals/layers/_index.md) refuses anything else.
- It compiles its own messages from `../project.inlang`. Every message call names the locale that the host passes in.
- Run `pnpm --dir packages/private_credit_ui run check` and `pnpm --dir packages/private_credit_ui run test` from the repository root.

| Folder | Holds |
| --- | --- |
| [presentation/credit_report](presentation/credit_report/) | The dated lender share and exposure reports. |
| [presentation/servicing](presentation/servicing/) | Allocation, drawdown and repayment controls. |
| [adapters/knowledge/discovery.ts](adapters/knowledge/discovery.ts) | `creditScopes` lists searches available in each installation. `creditLookup` handles borrowers, linked agreements, original filters and dated SDK facts. [Record history](../../../app/src/areas/knowledge/application/queries/structured.ts) remains available to every area. |
| [adapters/workflow/release_samples.ts](adapters/workflow/release_samples.ts) | Localized workflow preview labels built on `@a27/private-credit`'s headless `sampleAgreementFacts`. |
| [composition](composition/manifest.ts) | What the application Page loads. |

The rules, policies, calculations, storage tables (`creditTables`), narrative queries (`creditNarratives`), and document extraction are in [@a27/private-credit](../../private_credit/README.md).

Commitment and maturity filters compare the original facility fields. To include amendments on a given day, ask the SDK for [`commitment_on_date`, `maturity_on_date` or `margin_on_date`](../../private_credit/src/application/queries/changed_term_facts.ts).

[Balances, lender shares and exposure](../../private_credit/src/application/queries/ledgers.ts) use the reporting date. An unresolved commitment cut blocks calculation from its effective day. Earlier positions remain available. New drawdowns must pass every known change, even when backdated.
