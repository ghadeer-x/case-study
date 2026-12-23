/**
 * The name of the environment variable that tells the approval wrapper that the runner runs only some scenarios.
 *
 * The runner sets it to `1` for a `--test-name-pattern` run. The wrapper then does not fail for a baseline with no
 * scenario, because the run did not do all scenarios of the file.
 *
 * @module
 */
export const PARTIAL_RUN_VARIABLE = "APPROVALS_PARTIAL_RUN";
