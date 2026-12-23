/**
 * The approval wrapper. Each scenario calls `Approval.verify`. A scenario does not import the approval library.
 *
 * The wrapper:
 * - finds the baseline from the test file and the key: `<area>/approved/<subject>.<key>.approved.txt`;
 * - writes the outcome as JSON with two spaces, and `\n` line endings;
 * - fails if two scenarios in one file use the same key;
 * - starts no diff tool and approves nothing. If the outcome is different, the run fails and writes
 *   `<subject>.<key>.received.txt` beside the baseline;
 * - fails at the end of the run if a baseline of a subject that ran has no scenario. Node runs each test file in its
 *   own process, so the check examines only the subjects of that process. The runner turns the check off when it
 *   runs only some scenarios of a file (`--test-name-pattern`).
 *
 * Rules:
 * - Only this file imports `@approval-tests/approvals`. (testing_manual.md, "Harness and steps")
 * - Do not remove data from the outcome. (testing_manual.md, "Harness and steps")
 *
 * @module
 */
import { mkdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import approvals from "@approval-tests/approvals";
import { PARTIAL_RUN_VARIABLE } from "#testing/partial_run.js";

const usedKeys = new Map<string, Set<string>>();
const subjects = new Set<string>();
const subjectOf = (file: string): string => basename(file).replace(/\.(?:test\.ts|[^.]+\.approved\.txt)$/u, "");

approvals.configure({
    ...approvals.getConfig(),
    appendEOL: true,
    errorOnStaleApprovedFiles: process.env[PARTIAL_RUN_VARIABLE] !== "1",
    forceApproveAll: false,
    normalizeLineEndingsTo: "\n",
    // "donothing" is the name of the library reporter that starts no diff tool. cspell:ignore donothing
    reporters: ["donothing"],
    shouldIgnoreStaleApprovedFile: (file = "") => !subjects.has(subjectOf(file)),
});

export const Approval = {
    /** Compares `outcome` with the baseline of `key`. Give `import.meta.url` as `testFile`. */
    verify(testFile: string, key: string, outcome: unknown): void {
        const file = fileURLToPath(testFile);
        const subject = subjectOf(file);
        subjects.add(subject);
        const keys = usedKeys.get(file) ?? new Set<string>();
        if (keys.has(key)) throw new Error(`Two scenarios in ${subject}.test.ts use the key "${key}".`);
        keys.add(key);
        usedKeys.set(file, keys);
        const folder = join(dirname(file), "approved");
        mkdirSync(folder, { recursive: true });
        approvals.verify(folder, `${subject}.${key}`, JSON.stringify(outcome, undefined, 2));
    },
};
