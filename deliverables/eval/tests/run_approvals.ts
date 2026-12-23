/**
 * @module
 * Runs the approval scenarios of this package.
 */

import { runApprovals } from "@a27/testing";

process.exit(runApprovals(new URL("approvals/", import.meta.url), process.argv.slice(2)));
