# @a27/testing

This package has the shared approval-test helpers that multiple deliverable TypeScript packages use (`eval`, `private_credit`, `business_rules`, `core`, `pii`).

| Export | Job |
| --- | --- |
| `Approval` | The approval wrapper. `Approval.verify(import.meta.url, "<key>", outcome)` compares the outcome with its baseline. |
| `runApprovals` | The runner. It finds the scenarios below a folder, and runs them with the Node test runner and `tsx`. |

## Rules

- Only `src/approval.ts` imports `@approval-tests/approvals`. Keep direct approval-library imports out of other files.
- The package is general. It does not import an app or a different a27 package.
- The runtime details of a project stay in the harness of that project, for example a database adapter or a fake.

## Use in a project

1. Add `"@a27/testing": "workspace:*"` and `tsx` to the development dependencies of the project.
2. Re-export `Approval` from `tests/harness/approval.ts`. A scenario imports it through the harness entry point, as the testing manual tells.
3. Call the runner from `tests/run_approvals.ts`:

   ```ts
   import { runApprovals } from "@a27/testing";

   process.exit(runApprovals(new URL("approvals/", import.meta.url), process.argv.slice(2)));
   ```

4. Add the script `"test:approvals": "node --import tsx tests/run_approvals.ts"` to the project.

## What the wrapper does

- It finds the baseline from the test file and the key: `<area>/approved/<subject>.<key>.approved.txt`.
- It writes the outcome as JSON with two spaces and `\n` line endings. It does not remove data from the outcome.
- It starts no diff tool and approves nothing. A different outcome fails the run and writes a `*.received.txt` file. Git ignores these files.
- It fails if two scenarios in one file use the same key.
- At the end of a run, it fails if a subject that ran has a baseline with no scenario. The runner turns this check off with `--test-name-pattern`, because that run does only some scenarios.

## Commands

Run this command from `deliverables/testing`:

```sh
pnpm check    # the type check
```
