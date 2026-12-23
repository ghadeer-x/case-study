/**
 * @module
 * Implements the evaluation storage port on the local filesystem and validates records with `EvalCaseSchema`.
 */

import fs from "node:fs";
import path from "node:path";
import { EvalCaseSchema } from "./zod_schemas.js";
import type {
  CorpusStore,
  PdfRenderer,
  SavedCaseSummary,
  StoredCase,
} from "../ports/index.js";
import type { GeneratedFacilityBundle } from "../domain/index.js";

function resolveContained(rootDir: string, ...segments: string[]): string {
  const root = path.resolve(rootDir);
  const candidate = path.resolve(root, ...segments);
  if (candidate !== root && !candidate.startsWith(root + path.sep)) {
    throw new Error(`Path escapes allowed directory: ${segments.join("/")}`);
  }
  return candidate;
}

/**
 * Driven Adapter: persists evaluation bundles and manifests to the local filesystem,
 * delegating PDF rendering to the injected PdfRenderer port.
 */
export class FsCorpusStore implements CorpusStore {
  constructor(private readonly pdfRenderer: PdfRenderer) {}

  public async writeCaseBundle(
    corpusDir: string,
    folderName: string,
    bundle: GeneratedFacilityBundle,
  ): Promise<SavedCaseSummary> {
    const caseDir = resolveContained(corpusDir, folderName);
    const docsDir = resolveContained(caseDir, "docs");
    fs.mkdirSync(docsDir, { recursive: true });

    for (const docItem of bundle.documents) {
      const pdfPath = resolveContained(docsDir, docItem.meta.filename);
      const pages = await this.pdfRenderer.render(docItem.spec, pdfPath);
      docItem.meta.page_count = pages;
    }

    const validated = EvalCaseSchema.parse(bundle.evalCase);
    fs.writeFileSync(
      path.join(caseDir, "expected.json"),
      `${JSON.stringify(validated, null, 2)}\n`,
      "utf-8",
    );

    return {
      caseId: validated.case_id,
      folderName,
      documentCount: bundle.documents.length,
      tags: validated.tags,
    };
  }

  public async writeManifest(corpusDir: string): Promise<string> {
    const resolvedDir = path.resolve(corpusDir);
    const entries = fs
      .readdirSync(resolvedDir)
      .toSorted()
      .map((name) => path.join(resolvedDir, name, "expected.json"))
      .filter((p) => fs.existsSync(p))
      .map((expectedPath) => {
        const ec = EvalCaseSchema.parse(JSON.parse(fs.readFileSync(expectedPath, "utf-8")));
        return {
          case_id: ec.case_id,
          title: ec.title,
          difficulty: ec.difficulty,
          tags: ec.tags,
          generator_seed: ec.generator_seed ?? null,
          documents: ec.documents.map((d) => ({
            filename: d.filename,
            role: d.role,
            document_date: d.document_date,
            page_count: d.page_count ?? null,
          })),
          path: path.relative(path.dirname(resolvedDir), path.dirname(expectedPath)),
        };
      });

    const manifestPath = path.join(path.dirname(resolvedDir), "manifest.json");
    fs.writeFileSync(
      manifestPath,
      `${JSON.stringify({ total_cases: entries.length, cases: entries }, null, 2)}\n`,
      "utf-8",
    );
    return manifestPath;
  }

  public async readCases(corpusDir: string): Promise<StoredCase[]> {
    const resolvedDir = path.resolve(corpusDir);
    if (!fs.existsSync(resolvedDir)) {
      throw new Error(`Corpus directory not found: ${resolvedDir}`);
    }

    const expectedFiles = fs
      .readdirSync(resolvedDir)
      .toSorted()
      .map((entry) => path.join(resolvedDir, entry, "expected.json"))
      .filter((p) => fs.existsSync(p));

    return expectedFiles.map((filePath) => {
      const evalCase = EvalCaseSchema.parse(JSON.parse(fs.readFileSync(filePath, "utf-8")));
      const docsDir = resolveContained(path.dirname(filePath), "docs");
      const documents = evalCase.documents.map(({ filename }) => ({
        filename,
        bytes: new Uint8Array(fs.readFileSync(resolveContained(docsDir, filename))),
      }));
      return { evalCase, documents };
    });
  }
}
