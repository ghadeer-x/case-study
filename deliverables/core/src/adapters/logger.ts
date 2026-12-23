/**
 * @module
 * The one logger: it builds each entry, runs it through its filters in order, and hands the result to its sink.
 *
 * Rules:
 * - Filters run on the merged entry, so context bound with `with` passes them exactly as direct properties do.
 * - `child` and `with` keep the same filters and sink.
 */

import type { LogEntry, LogFilter, Logger, LogLevel, LogProperties, LogSink } from "../ports/logger.js";

export type LoggerOptions = Readonly<{
  sink: LogSink;
  filters?: readonly LogFilter[];
  categories?: readonly string[];
  context?: LogProperties;
}>;

export function createLogger({ sink, filters = [], categories = [], context = {} }: LoggerOptions): Logger {
  const emit = (level: LogLevel, message: string, properties?: LogProperties) => {
    const entry: LogEntry = { level, categories, message, properties: { ...context, ...properties } };
    sink(filters.reduce((current, filter) => filter(current), entry));
  };
  return {
    debug: (message, properties) => emit("debug", message, properties),
    info: (message, properties) => emit("info", message, properties),
    warn: (message, properties) => emit("warn", message, properties),
    error: (message, properties) => emit("error", message, properties),
    child: category => createLogger({ sink, filters, categories: [...categories, category], context }),
    with: properties => createLogger({ sink, filters, categories, context: { ...context, ...properties } }),
  };
}
