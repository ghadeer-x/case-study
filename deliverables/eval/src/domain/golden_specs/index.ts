/**
 * @module
 * Exports the code-reproducible golden facility specs and returns the list of bundles to materialize.
 */

import type { GeneratedFacilityBundle } from "../document_spec.js";
import { buildFac005EasternPetrochem } from "./fac_005_eastern_petrochem.js";

export { buildFac005EasternPetrochem } from "./fac_005_eastern_petrochem.js";

/**
 * Returns code-reproducible golden specs built by `pnpm eval:build-golden`.
 * FAC-001..FAC-004 are frozen materialized PDFs + expected.json under packages/eval/golden/.
 * FAC-005 is retained in code as the reference template for authoring future golden cases.
 */
export function getAllGoldenBundles(): GeneratedFacilityBundle[] {
  return [buildFac005EasternPetrochem()];
}
