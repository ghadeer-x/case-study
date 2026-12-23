# Core adapter scenarios

| Scenario | File | Verifies |
| --- | --- | --- |
| PII filter & DEV-STD-004 §6 exception policy | [logger.test.ts](logger.test.ts) | Production strips raw causes/objects even at `debug`, bound `with()` context passes the same filter, dev preserves raw `Error` cause without mutating it, entity-aware scrubbing works across child loggers, and `EventChannel` routes subscriber failures through the PII-scrubbed logger |
