/**
 * @module
 * Records what the current extraction gets right and wrong on the golden documents.
 *
 * Rules:
 * - The baseline is a measurement, not a target. Improve the extraction, read the difference, then approve it.
 * - An exact answer that becomes wrong or silent is a regression, whatever happens to the total.
 */

import { test } from "node:test";
import { createDefaultEvalService, DEFAULT_GOLDEN_DIR, scoreLine } from "../../../src/adapters/index.js";
import { Approval } from "#tests/harness/approval";

test("the extraction scores the golden documents from their pages alone", async () => {
  // Given the golden PDFs, whose keys only the score can see
  const scores = await createDefaultEvalService().scoreCorpus(DEFAULT_GOLDEN_DIR);
  // Then every remaining failure is on record
  Approval.verify(import.meta.url, "score", Object.fromEntries(scores.map((score) => [scoreLine(score), score.failures])));
});
