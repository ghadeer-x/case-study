# Private Credit

The financial rules, policies, calculations and document extraction of Private Credit. The package knows no host: the app, the evals and the command line run the same code. The screens stay in the [app UI package](../../ugly_skeleton/private_credit_ui/src/_index.md).

## Where a change goes

| Question | Folder | Written in |
| --- | --- | --- |
| What exists, who may act on it, which states it has, and how is it named and shown? | [Private Credit Suite](../suites/definitions/private_credit/) | YAML and JSON labels |
| What must be true before an action may run? | [policies](src/policies/) | Code |
| How is an amount, ratio or date worked out? | [domain](src/domain/) | Code |

YAML never names a policy, so editing a Suite cannot switch a rule off. Every guarded action has one policy with a key and a version. [catalog.ts](src/policies/catalog.ts) lists them all. Raise the version whenever a decision could change: each accepted action keeps the version that allowed it.

Activation refuses a release that renames a guarded action, changes its states, adds another way to reach the same state, or drops a field the policy reads. It also refuses a calculated field without code behind it, and a release that no longer declares what a screen lays out.

| Folder | Holds |
| --- | --- |
| [extraction](src/extraction/) | How facility agreements and amendment letters are read: the Facilities context for [@a27/document-extraction](../document_extraction/README.md), its extractors, lexicon and trail, and the preset that creates an unmatched borrower or lender as a Directory organization. |
| [policies](src/policies/) | One policy per guarded action: agreement release, allocation, transfer, drawdown approval and funding, covenant tests and exposure. A policy takes plain facts and reads no records, so it can run on a server unchanged. |
| [domain](src/domain/) | Exact money, dates, ledgers, covenant limits and evidence. [contract.ts](src/domain/contract.ts) decides which value is in force after amendment letters, and when a letter contradicts its agreement. |
| [application](src/application/) | The [binding of each object](src/application/aggregates/credit_bindings.ts): its named rules, its aggregate root and one command per Action, written on the types generated from the Suite; the [ledger](src/application/queries/ledgers.ts) they share, the [questions](src/application/queries/credit_facts.ts) an agent can ask, the lender share and exposure [reports](src/application/queries/reports.ts). The screens of the four desks are presentation, so they live in the [app UI package](../../ugly_skeleton/private_credit_ui/src/composition/credit_screens.ts). None of it reads a record, a grant or a store. |

Bindings, rules and commands are written on the [SDK binding types](../ontology_sdk/rules/bindings.ts). A [test](tests/approvals/domain/layers.test.ts) keeps each layer free of the layers above it and of any host.

Run the tests with `pnpm test:credit`. Score the extraction on whole documents with `pnpm eval:run`. See the [evals](../eval/README.md).
