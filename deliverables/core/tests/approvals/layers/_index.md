# Core layer scenarios

| Scenario | File | Verifies |
| --- | --- | --- |
| Core runs anywhere | [layers.test.ts](layers.test.ts) | Core imports only itself, the adapters reach only `@a27/pii` and `uuidv7`, nothing imports a store, the app or a domain package, and the Command subpath holds types only. Core's tsconfig has no DOM library, so a browser API fails its type check |
