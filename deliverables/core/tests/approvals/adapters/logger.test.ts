/** Verify the PII filter scrubs every logged entry, bound or direct, under the DEV-STD-004 §6 exception policy. @module */
import { test } from "node:test";
import { PiiScrubber } from "@a27/pii";
import { Approval } from "#tests/harness/approval";
import { createLogger, piiFilter, type LogEntry, type LogFilter } from "../../../src/index.js";
import { EventChannel } from "../../../src/events/event_channel.js";

function recorder(filter: LogFilter) {
  const entries: Array<Omit<LogEntry, "properties"> & { properties: LogEntry["properties"] | null }> = [];
  const logger = createLogger({
    categories: ["a27"],
    filters: [filter],
    sink: entry => entries.push({ ...entry, properties: Object.keys(entry.properties).length > 0 ? entry.properties : null }),
  });
  return { logger, entries };
}

test("scrubs PII, secrets, and bound or direct exception fields in production even at debug level", () => {
  // Given a logger with a production PII filter that knows an organization by name
  const scrubber = new PiiScrubber();
  scrubber.register("org", "Najd Logistics Holdings LLC");
  const { logger, entries } = recorder(piiFilter({ scrubber, development: false }));
  const rawCause = new Error("Upstream failure for cfo@najd.example with Bearer sk_live_secret1234567890");

  // When logging through child() and with() at debug and error levels with PII, secrets, DTOs, and a raw cause
  const scoped = logger.child("facilities").with({
    command: "facilities.save",
    authorization: "Bearer raw-header-token-123456",
    cause: rawCause,
    dto: { borrower: "Najd Logistics Holdings LLC" },
  });
  scoped.debug("Rejected for Najd Logistics: {code} ({cause})", {
    code: "facilities__errors__conflict",
    note: "Email cfo@najd.example, IBAN SA0380000000608010167519",
  });
  scoped.error("Save failed: {code}", {
    code: "persistence__errors__write_failed",
    facilityId: "FAC-001",
    stack: "Error: stack trace",
  });

  // Then production output strips exceptions and objects, replaces removed placeholders, scrubs PII/secrets, and leaves rawCause intact
  Approval.verify(import.meta.url, "production_policy", {
    entries: entries.map(({ level, categories, message, properties }) => ({ level, categories, message, properties })),
    originalCauseUntouched: rawCause.message,
  });
});

test("scrubs Error cause in local development while preserving Error shape, credentials and PII policy", () => {
  // Given a logger with a local-development PII filter
  const { logger, entries } = recorder(piiFilter({ development: true }));
  const rawCause = new Error("Synthetic local failure for cfo@najd.example");

  // When logging an error with a raw cause, a credential, and PII in the message
  logger.child("cli").error("Sync failed for cfo@najd.example: {code}", {
    code: "sync__errors__timeout",
    apiKey: "sk-proj-secret12345678901234",
    cause: rawCause,
  });

  // Then the Error cause keeps its Error shape with PII scrubbed without mutating the original
  const recorded = entries[0];
  Approval.verify(import.meta.url, "development_policy", {
    level: recorded?.level ?? null,
    categories: recorded?.categories ?? null,
    message: recorded?.message ?? null,
    properties: recorded?.properties
      ? {
          ...recorded.properties,
          causeIsError: recorded.properties.cause instanceof Error,
          cause: recorded.properties.cause instanceof Error ? recorded.properties.cause.message : recorded.properties.cause,
        }
      : null,
    originalCauseUntouched: rawCause.message,
  });
});

test("EventChannel routes subscriber failures through PII-scrubbed Logger instead of raw console.error", () => {
  // Given an EventChannel backed by a production PII-filtered logger and a failing subscriber
  const { logger, entries } = recorder(piiFilter({ development: false }));
  const channel = new EventChannel<string>(logger);
  let secondListenerCalled = false;
  channel.subscribe(() => {
    throw new Error("Boom for cfo@najd.example api_key=sk-proj-secret12345678901234");
  });
  channel.subscribe(() => {
    secondListenerCalled = true;
  });

  // When publishing an event
  channel.publish("committed");

  // Then remaining subscribers still run and the logged entry strips raw exceptions and contains zero raw PII/secrets
  const dumped = JSON.stringify(entries);
  Approval.verify(import.meta.url, "event_channel_logging", {
    secondListenerCalled,
    entryCount: entries.length,
    level: entries[0]?.level ?? null,
    message: entries[0]?.message ?? null,
    properties: entries[0]?.properties ?? null,
    leakedRawSecretOrEmail: dumped.includes("cfo@najd.example") || dumped.includes("sk-proj-secret12345678901234"),
  });
});
