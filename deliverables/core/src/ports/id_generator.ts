/**
 * @module
 * Defines the identifier generator port.
 *
 * Rules:
 * - Every stored row, such as a page, record, revision, link, receipt or membership, takes its id from the one generator
 *   the composition root injects. Nothing else makes ids for stored rows.
 * - An id says only which row it is. Business order comes from the clock, never from sorting ids.
 */

/** Returns a new identifier on each call. */
export type IdGenerator = () => string;
