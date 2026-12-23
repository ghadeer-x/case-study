/**
 * The approval runner. It runs the approval scenarios of one project with the Node test runner and `tsx`.
 *
 * The `tests/run_approvals.ts` script of a project calls `runApprovals` with its `approvals/` folder and its
 * arguments:
 * - no argument: all scenarios in all area folders;
 * - `<area>` or `<layer>/<area>`: the scenarios of one area;
 * - `<area>/<subject>.test.ts --test-name-pattern "<scenario name>"`: one scenario.
 *
 * The runner finds the files in each folder below the `approvals/` folder, so a new area needs no new script.
 * It sends the other arguments to `node --test`. The project must have `tsx` as a dependency.
 *
 * Rules:
 * - A new area needs no new script. (testing_manual.md, "Layout")
 *
 * @module
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { PARTIAL_RUN_VARIABLE } from "#testing/partial_run.js";

/** The first argument is a target path, unless it is a Node option, for example `--test-name-pattern`. */
function targetOf(argument: string | undefined): string | undefined {
    if (argument !== undefined && !argument.startsWith("-")) return argument;
}

function testFiles(path: string): string[] {
    if (!existsSync(path)) return [];
    if (statSync(path).isFile()) return [path].filter((file) => file.endsWith(".test.ts"));
    return readdirSync(path, { encoding: "utf8", recursive: true })
        .filter((name) => name.endsWith(".test.ts"))
        .map((name) => join(path, name))
        .toSorted();
}

/**
 * Runs the scenarios below `approvalsFolder`, and gives the exit status of the run. Give the folder as a URL, for
 * example `new URL("approvals/", import.meta.url)`, and give `process.argv.slice(2)` as `args`.
 */
export function runApprovals(approvalsFolder: URL, args: readonly string[]): number {
    const root = resolve(fileURLToPath(approvalsFolder));
    const [first, ...rest] = args;
    const target = targetOf(first);
    // Without a target, the first argument is a Node option.
    const nodeOptions = [first, ...rest].filter(
        (argument, index): argument is string => argument !== undefined && (index > 0 || target === undefined),
    );
    const resolvedTarget = resolve(root, target ?? "");
    if (resolvedTarget !== root && !resolvedTarget.startsWith(root + sep)) {
        process.stderr.write(`Refused approval target outside tests/approvals/: ${target}\n`);
        return 1;
    }
    const files = testFiles(resolvedTarget);
    if (files.length === 0) {
        process.stderr.write(`No approval scenarios found in tests/approvals/${target ?? ""}.\n`);
        return 1;
    }
    const partial = nodeOptions.some((option) => option.startsWith("--test-name-pattern"));
    const run = spawnSync(process.execPath, ["--import", "tsx", "--test", ...nodeOptions, ...files], {
        env: { ...process.env, [PARTIAL_RUN_VARIABLE]: String(Number(partial)) },
        stdio: "inherit",
    });
    return run.status ?? 1;
}
