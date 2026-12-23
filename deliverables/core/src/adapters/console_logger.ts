/**
 * @module
 * The console sink, and the console logger the command line uses, with PII scrubbing always on.
 */

import type { LogSink, Logger } from "../ports/logger.js";
import { createLogger } from "./logger.js";
import { piiFilter, type PiiFilterOptions } from "./pii_filter.js";

export const consoleSink: LogSink = ({ level, categories, message, properties }) => {
  const write = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
  const line = `[${categories.join(".")}] ${message}`;
  if (Object.keys(properties).length > 0) write(line, properties);
  else write(line);
};

export function consoleLogger(categories: readonly string[], options: PiiFilterOptions = {}): Logger {
  return createLogger({ sink: consoleSink, filters: [piiFilter(options)], categories });
}
