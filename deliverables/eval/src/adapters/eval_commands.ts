/**
 * @module
 * Adapts evaluation service operations into CLI commands for the command pattern invoker.
 *
 * Rules:
 * - Emit all CLI output through the injected `Logger` port instead of direct `console` calls.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { consoleLogger, type CliCommand, type Logger } from "@a27/core";
import type { CaseScore, GeneratorProfile, Tally } from "../domain/index.js";
import { EvalService } from "../eval_service.js";
import { ExternalPdfChecker, formatExternalLine } from "./external_checker.js";
import { FsCorpusStore } from "./fs_corpus_store.js";
import { PdfkitPdfRenderer } from "./pdfkit_renderer.js";
import type { FacilityExtractor } from "../ports/index.js";
import { createPrivateCreditExtractor } from "./private_credit_extractor.js";

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const DEFAULT_GOLDEN_DIR = path.join(PACKAGE_ROOT, "golden");
export const DEFAULT_REGRESSION_DIR = path.join(PACKAGE_ROOT, "regression");
export const DEFAULT_EXTERNAL_DIR = path.join(PACKAGE_ROOT, "external");

/**
 * Driving Adapter (CLI Command): builds code-reproducible golden specs and refreshes manifest.json.
 */
export class BuildGoldenCommand implements CliCommand {
  public readonly name = "eval:build-golden";
  public readonly description = "Build code-reproducible golden specs (e.g. FAC-005) and refresh manifest.json";
  public readonly usage = "eval:build-golden [--output <dir>]";

  constructor(
    private readonly service: EvalService,
    private readonly logger: Logger,
  ) {}

  public async execute(args: string[]): Promise<void> {
    const { values } = parseArgs({
      args,
      options: {
        output: { type: "string", default: DEFAULT_GOLDEN_DIR },
      },
    });
    const result = await this.service.buildGolden(values.output);
    for (const c of result.cases) {
      this.logger.info("Generated golden case", {
        folder: c.folderName,
        documents: c.documentCount,
      });
    }
    this.logger.info("Refreshed manifest", {
      manifestPath: result.manifestPath,
      rebuiltSpecs: result.cases.length,
    });
  }
}

/**
 * Driving Adapter (CLI Command): generates seeded synthetic regression suites.
 */
export class GenerateEvalCommand implements CliCommand {
  public readonly name = "eval:generate";
  public readonly description = "Generate synthetic credit-facility PDFs + expected.json for regression suites";
  public readonly usage =
    "eval:generate [--count <n>] [--seed <n>] [--profile clean|amended|adversarial|mixed] [--prefix <str>] [--output <dir>]";

  constructor(
    private readonly service: EvalService,
    private readonly logger: Logger,
  ) {}

  public async execute(args: string[]): Promise<void> {
    const { values } = parseArgs({
      args,
      options: {
        count: { type: "string", default: "5" },
        seed: { type: "string", default: "100" },
        profile: { type: "string", default: "mixed" },
        prefix: { type: "string", default: "REG" },
        output: { type: "string", default: DEFAULT_REGRESSION_DIR },
      },
    });

    const result = await this.service.generateBatch({
      count: Number(values.count),
      seed: Number(values.seed),
      profile: values.profile as GeneratorProfile,
      prefix: values.prefix,
      outputDir: values.output,
    });
    for (const c of result.cases) {
      this.logger.info("Generated synthetic case", {
        folder: c.folderName,
        profile: c.profile,
        seed: c.seed,
        documents: c.documentCount,
        tags: c.tags.join(","),
      });
    }
  }
}

/**
 * Driving Adapter (CLI Command): lists cases in an evaluation set directory.
 */
export class InspectCorpusCommand implements CliCommand {
  public readonly name = "eval:inspect";
  public readonly description = "List cases in an evaluation set directory";
  public readonly usage = "eval:inspect [--corpus <dir>]";

  constructor(
    private readonly service: EvalService,
    private readonly logger: Logger,
  ) {}

  public async execute(args: string[]): Promise<void> {
    const { values } = parseArgs({
      args,
      options: {
        corpus: { type: "string", default: DEFAULT_GOLDEN_DIR },
      },
    });
    const cases = await this.service.inspectCorpus(values.corpus);
    this.logger.info("Inspected evaluation set", {
      directory: path.resolve(values.corpus),
      caseCount: cases.length,
    });
    for (const ec of cases) {
      this.logger.info(
        `${ec.case_id.padEnd(8)} | ${ec.difficulty.padEnd(12)} | docs=${ec.documents.length} | amds=${ec.expected.amendments.length} | traps=${ec.expected_validation_issues.length} | ${ec.title}`,
      );
    }
  }
}

const share = (part: number, whole: number): string => (whole === 0 ? "n/a" : `${((part / whole) * 100).toFixed(1)}%`);
const tally = ({ right, total }: Tally): string => `${right}/${total}`;

/** One line per case: how much was right, and what nobody would have noticed. */
export function scoreLine(score: CaseScore): string {
  return [
    score.caseId.padEnd(9), (score.passed ? "PASS" : "FAIL").padEnd(4),
    `exact ${score.exact}/${score.known}`, `precision ${share(score.exact, score.answered)}`,
    `accuracy ${share(score.exact, score.known)}`, `referred ${score.referred}`, `silent ${score.silent}`, `invented ${score.invented}`,
    `absent ${tally(score.absent)}`, `defects ${tally(score.issues)}`, `reviews ${tally(score.reviews)}`, `quotes ${tally(score.quotes)}`,
  ].join(" | ");
}

/**
 * Driving Adapter (CLI Command): scores the extraction against the answer keys. The exit status is 1 until every case passes.
 */
export class RunEvalCommand implements CliCommand {
  public readonly name = "eval:run";
  public readonly description = "Score the document extraction against the answer keys";
  public readonly usage = "eval:run [--corpus <dir>] [--case <id>] [--details]";

  constructor(
    private readonly service: EvalService,
    private readonly logger: Logger,
  ) {}

  public async execute(args: string[]): Promise<void> {
    const { values } = parseArgs({
      args,
      options: {
        corpus: { type: "string", default: DEFAULT_GOLDEN_DIR },
        case: { type: "string" },
        details: { type: "boolean", default: false },
      },
    });
    const scores = await this.service.scoreCorpus(values.corpus, values.case);
    for (const score of scores) {
      this.logger.info(scoreLine(score));
      if (values.details) for (const failure of score.failures) this.logger.info(`  ${failure}`);
    }
    const sum = (read: (score: CaseScore) => number): number => scores.reduce((total, score) => total + read(score), 0);
    const passed = scores.filter((score) => score.passed).length;
    this.logger.info(
      `${passed}/${scores.length} cases pass. ${sum((s) => s.exact)}/${sum((s) => s.known)} known facts exact, ` +
        `${sum((s) => s.answered - s.exact)} wrong, ${sum((s) => s.referred)} referred, ${sum((s) => s.silent)} silently missing.`,
    );
    if (passed < scores.length) process.exitCode = 1;
  }
}

/**
 * Runs the public PDF cases with offline OCR fallback and safety checks.
 */
export class CheckExternalCommand implements CliCommand {
  public readonly name = "eval:external";
  public readonly description = "Run the contract reader on the public PDF corpus with optional offline OCR";
  public readonly usage = "eval:external [--dir <dir>] [--case <id>] [--no-ocr] [--max-ocr-pages <n>] [--full] [--details]";

  constructor(
    private readonly checker: ExternalPdfChecker,
    private readonly logger: Logger,
  ) {}

  public async execute(args: string[]): Promise<void> {
    const { values } = parseArgs({
      args,
      options: {
        dir: { type: "string", default: DEFAULT_EXTERNAL_DIR },
        case: { type: "string" },
        "no-ocr": { type: "boolean", default: false },
        "max-ocr-pages": { type: "string", default: "6" },
        full: { type: "boolean", default: false },
        details: { type: "boolean", default: false },
      },
    });
    const maxOcrPages = values.full ? undefined : Number(values["max-ocr-pages"]);
    const reports = await this.checker.check({
      externalDir: values.dir,
      caseId: values.case,
      ocr: !values["no-ocr"],
      maxOcrPages,
    });
    for (const report of reports) {
      this.logger.info(formatExternalLine(report));
      if (values.details) {
        this.logger.info(
          `  triage: before(${report.beforeOcr.status}, lang=${report.beforeOcr.language}, usable=${report.beforeOcr.usablePages}, empty=${report.beforeOcr.emptyPages}, corrupted=${report.beforeOcr.corruptedPages}) -> after(${report.afterOcr.status}, lang=${report.afterOcr.language}, usable=${report.afterOcr.usablePages}, ocr=${report.afterOcr.ocrPages})`,
        );
        if (report.afterOcr.compoundCovers.length >= 2) {
          this.logger.info(`  compound covers at pages: ${report.afterOcr.compoundCovers.join(", ")}`);
        }
        if (report.afterOcr.nonContractReasons.length > 0) {
          this.logger.info(`  non-contract signals: ${report.afterOcr.nonContractReasons.join(", ")}${report.afterOcr.instrumentConflict ? " (loan vs grant conflict)" : ""}`);
        }
        for (const fact of report.settledFacts) {
          this.logger.info(`  settled: ${fact.record}.${fact.field} = ${JSON.stringify(fact.value)}`);
        }
        for (const issue of report.safetyIssues) {
          this.logger.info(`  SAFETY ISSUE: ${issue}`);
        }
      }
    }
    const passed = reports.filter((r) => r.passed).length;
    const totalQuotes = reports.reduce((n, r) => n + r.quotes.total, 0);
    const verifiedQuotes = reports.reduce((n, r) => n + r.quotes.verified, 0);
    this.logger.info(
      `${passed}/${reports.length} real-world PDFs passed safety checks. ${verifiedQuotes}/${totalQuotes} cited quotes verified.`,
    );
    if (passed < reports.length) process.exitCode = 1;
  }
}

/**
 * Default composition helper wiring driven adapters (PdfkitPdfRenderer -> FsCorpusStore, SuiteExtractor -> EvalService)
 * into CLI Command driving adapters for @a27/cli.
 */
export function createDefaultEvalService(extractor: FacilityExtractor = createPrivateCreditExtractor()): EvalService {
  const pdfRenderer = new PdfkitPdfRenderer();
  const corpusStore = new FsCorpusStore(pdfRenderer);
  return new EvalService(corpusStore, extractor);
}

export function createEvalCommands(
  service: EvalService = createDefaultEvalService(),
  logger: Logger = consoleLogger(["a27", "eval"]),
): CliCommand[] {
  return [
    new BuildGoldenCommand(service, logger),
    new GenerateEvalCommand(service, logger),
    new InspectCorpusCommand(service, logger),
    new RunEvalCommand(service, logger),
    new CheckExternalCommand(new ExternalPdfChecker(), logger),
  ];
}
