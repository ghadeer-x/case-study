/**
 * @module
 * The log filter that scrubs PII, credentials and disallowed diagnostic fields with `@a27/pii`.
 */

import { PiiScrubber, scrubLogEntry, type ScrubLogOptions } from "@a27/pii";
import type { LogFilter } from "../ports/logger.js";

export type PiiFilterOptions = ScrubLogOptions &
  Readonly<{
    /** An entity-aware one-way scrubber. Without one, the stateless structured PII and secret scrubbing applies. */
    scrubber?: PiiScrubber;
  }>;

/** Scrubs the message and every property, bound or direct, and drops exception fields outside development. */
export function piiFilter({ scrubber, development }: PiiFilterOptions = {}): LogFilter {
  return entry => {
    const input = { message: entry.message, properties: entry.properties };
    const scrubbed = scrubber ? scrubber.scrubLogEntry(input, { development }) : scrubLogEntry(input, { development });
    return { ...entry, message: scrubbed.message, properties: scrubbed.properties };
  };
}
