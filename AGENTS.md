# Module documentation rules

## Structure

- **Purpose (mandatory):** Start each source file with a short paragraph that states what the file does.
- **`Rules:` (optional):** Put `Rules:` on a separate line for rules specific to the file.
  - Write each rule on one line.
  - Put the source of each rule in parentheses.
  - Include only rules that the code follows. State an unmet rule as a known gap.
  - Do not copy full guides or policies into the header.
- **`Not here:` (optional):** Put `Not here:` on a separate line for related tasks that belong elsewhere. Name each task and its owner.

### Format

- **TypeScript:** Start the file with a `/** ... */` doc comment that includes `@module`.
- **Svelte:** Put the header in an HTML comment (`<!-- ... -->`) that includes `@component`. It can follow a `<script module>` block.

### Maintenance

- Read the header before you edit a file.
- Follow every rule in the header.
- If a change does not agree with a rule in the header, stop. Tell the user the rule and the conflict.
- If what the file does changes, update the header in the same change.

### Style and lint

- Write all English doc comments in ASD-STE100 Simplified Technical English.
- Start each comment with a capital letter.
- Make sure that every word passes the project spell check.

- The check examines `.ts` and `.svelte` files in covered folders and skips `.d.ts`, `.stories.svelte`, `.test.ts`, and `.spec.ts` files.
- The check examines only `@module` and `@component`, not `Rules:` or `Not here:`