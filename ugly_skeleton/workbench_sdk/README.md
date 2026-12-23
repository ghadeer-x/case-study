# Workbench SDK

`@a27/workbench-sdk` holds the contracts a Suite's UI builds against, so a Suite ships as packages and never as app code. See [Phase 3 of the microkernel plan](../../doc/microkernel_workbench_plan.md#phase-3--private-credit-ships-as-packages).

| Contract | What it is |
| --- | --- |
| [Record batch](src/record_batch.ts) | Related records created in one transaction, and why a step was refused. |
| [Screens](src/screens.ts) | How an application lays out its records. Layout is presentation, not ontology. |
| [Search](src/search.ts) | The searches a Suite adds to Knowledge, their exact answers and citations. |
| [Policy samples](src/policy_samples.ts) | Synthetic inputs for previewing an action check in the workflow builder. |

Rules:

- Types only. The host implements every contract and authorizes every read before a Suite sees it.
- Nothing here names an app area. The `SuitePlugin` and `SuiteUiPlugin` contracts stay in the app's composition, which builds them from a Suite package's exports.
- The only dependency is `@a27/ontology-sdk`.
