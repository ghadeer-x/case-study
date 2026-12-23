/**
 * @module
 * Defines the structured logger port: what callers log to, what each entry holds, and the filters and sink it passes.
 */

export type LogProperties = Readonly<Record<string, unknown>>;

export type LogLevel = "debug" | "info" | "warn" | "error";

/** One entry on its way out: the context bound with `with` is already merged into `properties`. */
export type LogEntry = Readonly<{
  level: LogLevel;
  categories: readonly string[];
  message: string;
  properties: LogProperties;
}>;

/** Sees each entry before it is written and returns the entry to write, changed or not. */
export type LogFilter = (entry: LogEntry) => LogEntry;

/** Writes an entry that every filter has passed. */
export type LogSink = (entry: LogEntry) => void;

/** Structured logging port with child categories and scoped context. */
export interface Logger {
  debug(message: string, properties?: LogProperties): void;
  info(message: string, properties?: LogProperties): void;
  warn(message: string, properties?: LogProperties): void;
  error(message: string, properties?: LogProperties): void;
  child(category: string): Logger;
  with(properties: LogProperties): Logger;
}
