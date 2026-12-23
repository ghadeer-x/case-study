/** Verify @a27/eval domain layer stays pure: zero imports of zod or external runtime libraries. @module */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const domainDir = fileURLToPath(new URL("../../../src/domain/", import.meta.url));

test("@a27/eval domain modules import zero external libraries (no zod, fs, pdfkit, or pdfjs-dist)", () => {
  const files = readdirSync(domainDir, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts"))
    .sort();

  const violations: string[] = [];
  for (const file of files) {
    const source = readFileSync(domainDir + file, "utf8");
    const imports = [...source.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
    for (const target of imports) {
      if (!target.startsWith("./") && !target.startsWith("../")) {
        violations.push(`${file} imports ${target}`);
      }
    }
  }

  assert.deepEqual(violations, []);
});

test("@a27/eval core adapter SuiteExtractor injects vertical calculators/release instead of importing @a27/private-credit or @a27/suites", () => {
  const extractor = readFileSync(fileURLToPath(new URL("../../../src/adapters/suite_extractor.ts", import.meta.url)), "utf8");
  assert.equal(extractor.includes("@a27/private-credit"), false);
  assert.equal(extractor.includes("@a27/suites"), false);
});
