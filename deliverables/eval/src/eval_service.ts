/**
 * @module
 * Coordinates golden set builds, synthetic batch generation, inspection, and scoring through injected ports.
 *
 * Rules:
 * - Depend only on domain modules and port interfaces, never on filesystem or PDF libraries (Hexagonal architecture).
 */

import type { EvalCase } from "./domain/model.js";
import {
  generateSyntheticFacility,
  getAllGoldenBundles,
  scoreCase,
  slugifyCaseName,
  type CaseScore,
  type GeneratorProfile,
} from "./domain/index.js";
import type { CorpusStore, FacilityExtractor, SavedCaseSummary } from "./ports/index.js";

export interface GenerateBatchRequest {
  count: number;
  seed: number;
  profile: GeneratorProfile;
  prefix: string;
  outputDir: string;
}

export interface BuildGoldenResult {
  cases: SavedCaseSummary[];
  manifestPath: string;
}

export interface GenerateBatchResult {
  cases: Array<SavedCaseSummary & { seed: number; profile: GeneratorProfile }>;
}

/**
 * Application Service (Hexagonal core / Command Pattern Receiver).
 * Depends ONLY on domain functions and driven ports (CorpusStore, FacilityExtractor) — zero fs/pdfkit imports.
 */
export class EvalService {
  constructor(
    private readonly corpusStore: CorpusStore,
    private readonly extractor: FacilityExtractor,
  ) {}

  public async buildGolden(outputDir: string): Promise<BuildGoldenResult> {
    const bundles = getAllGoldenBundles();
    const cases: SavedCaseSummary[] = [];

    for (const bundle of bundles) {
      const folderName = `${bundle.evalCase.case_id}_${slugifyCaseName(bundle.evalCase.expected.borrower)}`;
      const saved = await this.corpusStore.writeCaseBundle(outputDir, folderName, bundle);
      cases.push(saved);
    }

    const manifestPath = await this.corpusStore.writeManifest(outputDir);
    return { cases, manifestPath };
  }

  public async generateBatch(request: GenerateBatchRequest): Promise<GenerateBatchResult> {
    const cases: Array<SavedCaseSummary & { seed: number; profile: GeneratorProfile }> = [];

    for (let i = 0; i < request.count; i++) {
      const seed = request.seed + i;
      const caseId = `${request.prefix}-${String(i + 1).padStart(3, "0")}`;
      const bundle = generateSyntheticFacility(caseId, seed, request.profile);
      const folderName = `${caseId}_${slugifyCaseName(bundle.evalCase.expected.borrower)}`;
      const saved = await this.corpusStore.writeCaseBundle(
        request.outputDir,
        folderName,
        bundle,
      );
      cases.push({ ...saved, seed, profile: request.profile });
    }

    return { cases };
  }

  public async inspectCorpus(corpusDir: string): Promise<EvalCase[]> {
    return (await this.corpusStore.readCases(corpusDir)).map((stored) => stored.evalCase);
  }

  /** Extract every case from its documents alone, then compare the answers with its key. */
  public async scoreCorpus(corpusDir: string, caseId?: string): Promise<CaseScore[]> {
    const stored = await this.corpusStore.readCases(corpusDir);
    const chosen = stored.filter(({ evalCase }) => caseId === undefined || evalCase.case_id === caseId);
    if (chosen.length === 0) throw new Error(`No evaluation case${caseId ? ` ${caseId}` : ""} in ${corpusDir}`);
    const scores: CaseScore[] = [];
    for (const { evalCase, documents } of chosen) {
      const days = evalCase.expected.effective_covenants_snapshots.map((row) => row.as_of_date);
      scores.push(scoreCase(evalCase, await this.extractor.extract({ documents, days })));
    }
    return scores;
  }
}
