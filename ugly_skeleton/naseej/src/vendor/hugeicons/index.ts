/**
 * The adapter for Hugeicons. Naseej imports Hugeicons only from this module.
 *
 * The module exports the icon data from `@hugeicons/core-free-icons` and the `hugeicon()` function.
 * The build keeps only the icons that the catalog uses.
 */
export * from "@hugeicons/core-free-icons";
export { hugeicon } from "./hugeicon.js";
