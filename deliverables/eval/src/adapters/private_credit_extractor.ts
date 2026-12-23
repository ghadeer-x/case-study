/**
 * Composition binding connecting the generic `SuiteExtractor` adapter to Private Credit's
 * extraction context, bundled release, and pure calculators.
 * Isolated here so `SuiteExtractor`, `EvalService`, and `domain/` remain vertical-free.
 * @module
 */
import { effectiveLimit, facilitiesContext, FACILITIES_BLUEPRINT, supersededChanges, termInForce } from "@a27/private-credit";
import { bundledRelease } from "@a27/suites/bundled";
import { SuiteExtractor } from "./suite_extractor.js";

export function createPrivateCreditExtractor(): SuiteExtractor {
  return new SuiteExtractor({
    release: bundledRelease(),
    contexts: [facilitiesContext],
    allowedBlueprints: [FACILITIES_BLUEPRINT],
    calculators: {
      effectiveLimit: (limits, day) => effectiveLimit(limits as Parameters<typeof effectiveLimit>[0], day),
      supersededChanges: (changes) => supersededChanges(changes as Parameters<typeof supersededChanges>[0]),
      termInForce: (base, changes, day) => termInForce(base, changes as Parameters<typeof termInForce>[1], day),
    },
  });
}
