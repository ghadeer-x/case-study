# Layers

| Scenario | What the reader can expect |
| --- | --- |
| [layers.imports](layers.test.ts) | Every source file imports only its own package files, Svelte, the shared packages (`@a27/core/primitives`, `@a27/ontology-sdk`, `@a27/workbench-sdk`, public Naseej groups) and `@a27/private-credit`. Stories may also use Storybook and the Naseej story helpers. App code, stores, private Naseej files and other packages' files are refused. |
