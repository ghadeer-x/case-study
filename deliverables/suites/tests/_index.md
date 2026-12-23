# Suite authoring tests

Use Node.js 24 and pnpm from the repository root.

| Command | Coverage |
| --- | --- |
| `pnpm test:suites` | Run the [authoring approval scenarios](approvals/application/authoring/_index.md) through the public package exports. |
| `pnpm validate:suites` | Compile the checked-in [definitions](../definitions/), ordered application blocks and catalogs in memory, then check the release manifest. |
| `pnpm check:packages` | Check the contracts, implementation, CLI and test types. |

The tests use the Node test runner and the [approval harness](harness/index.ts). They supply in-memory text or read the checked-in sources and change copies. No server, browser, workspace or database is required.
