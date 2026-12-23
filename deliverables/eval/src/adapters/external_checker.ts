/**
 * @module
 * Runs the Private Credit contract reader on the public PDF corpus (including scanned and
 * Arabic documents) and measures ingestion triage, OCR recovery, recognition, quote verification, and
 * safety invariants on contracts the reader was never built for.
 */

import fs from "node:fs";
import path from "node:path";
import {
  ExtractionRegistry, proposeTerms, registerContexts, suggestDocumentKinds,
  triageDocument, verifySpan,
  type DocumentTriage, type InstalledBlueprints, type Proposal,
} from "@a27/document-extraction";
import { facilitiesContext, FACILITIES_BLUEPRINT } from "@a27/private-credit";
import { bundledRelease } from "@a27/suites/bundled";
import { blueprintMembers } from "@a27/ontology-sdk/release";
import { PlaywrightTesseractOcr, type PdfPageOcr } from "./node_ocr.js";
import { readPdfText } from "./pdf_text_reader.js";

export interface ExternalManifestEntry {
  id: string;
  bucket: string;
  title: string;
  docty: string;
  language: string;
  local_path: string;
  page_count: number;
  /** Sample the relevant clauses first when the CLI limits the number of OCR pages. */
  priority_pages?: number[];
  is_scanned_image: boolean;
}

export interface ExternalManifest {
  total_downloaded: number;
  documents: ExternalManifestEntry[];
}

export type ExternalOutcome =
  | "extracted"
  | "gated_non_contract"
  | "flagged_compound"
  | "flagged_unreadable"
  | "unsupported_language"
  | "unrecognized"
  | "silent_empty";

export interface ExternalDocumentReport {
  id: string;
  bucket: string;
  filename: string;
  pages: number;
  beforeOcr: {
    status: DocumentTriage["status"];
    language: DocumentTriage["language"];
    usablePages: number;
    emptyPages: number;
    corruptedPages: number;
  };
  afterOcr: {
    status: DocumentTriage["status"];
    language: DocumentTriage["language"];
    usablePages: number;
    ocrPages: number;
    emptyPages: number;
    corruptedPages: number;
    compoundCovers: readonly number[];
    nonContractReasons: readonly string[];
    instrumentConflict: boolean;
  };
  suggestedKinds: readonly { kind: string; score: number }[];
  outcome: ExternalOutcome;
  settledFacts: readonly { record: string; field: string; value: string | readonly string[] }[];
  reviewCount: number;
  rejectedCount: number;
  quotes: { verified: number; total: number };
  safetyIssues: readonly string[];
  passed: boolean;
}

export interface ExternalCheckOptions {
  externalDir: string;
  caseId?: string;
  ocr?: boolean;
  /** Cap OCR pages per document for fast checks; omit for full-document OCR. */
  maxOcrPages?: number;
  ocrProvider?: PdfPageOcr;
}

const PRIORITY_PAGES = [1, 2, 3, 5, 6, 7];
const TRUNCATED_ENTITY_WORDS = new Set(["DEVELOPMENT", "RECONSTRUCTION", "INVESTMENT", "FINANCE"]);

export function formatExternalLine(report: ExternalDocumentReport): string {
  const status = report.passed ? "PASS" : "FAIL";
  const ocrInfo = report.afterOcr.ocrPages > 0
    ? `ocr=${report.afterOcr.ocrPages}p`
    : `native=${report.afterOcr.usablePages}/${report.pages}p`;
  const kind = report.suggestedKinds[0] ? `${report.suggestedKinds[0].kind}(${report.suggestedKinds[0].score})` : "none";
  return [
    report.id.padEnd(13),
    status.padEnd(4),
    report.outcome.padEnd(20),
    `lang=${report.afterOcr.language}`.padEnd(12),
    ocrInfo.padEnd(14),
    `kind=${kind}`.padEnd(28),
    `facts=${report.settledFacts.length}`,
    `reviews=${report.reviewCount}`,
    `quotes=${report.quotes.verified}/${report.quotes.total}`,
  ].join(" | ");
}

export class ExternalPdfChecker {
  private readonly rules = new ExtractionRegistry();
  private readonly installed: InstalledBlueprints;

  constructor() {
    const release = bundledRelease();
    this.installed = {
      blueprint: (id) => blueprintMembers(release, id),
      mayPropose: (id) => id === FACILITIES_BLUEPRINT,
    };
    const registered = registerContexts(this.rules, [facilitiesContext]);
    if (!registered.ok) throw new Error(`Private Credit extraction could not be registered: ${registered.error.code}`);
  }

  public async check(options: ExternalCheckOptions): Promise<ExternalDocumentReport[]> {
    const manifestPath = path.join(options.externalDir, "manifest.json");
    if (!fs.existsSync(manifestPath)) throw new Error(`External manifest not found: ${manifestPath}`);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as ExternalManifest;
    const selected = manifest.documents.filter((doc) => !options.caseId || doc.id === options.caseId);
    if (selected.length === 0) throw new Error(`No external document${options.caseId ? ` ${options.caseId}` : ""} in ${options.externalDir}`);

    const useOcr = options.ocr !== false;
    const ownedOcr = useOcr && !options.ocrProvider ? new PlaywrightTesseractOcr() : undefined;
    const ocr = options.ocrProvider ?? ownedOcr;
    const reports: ExternalDocumentReport[] = [];

    const rootDir = path.resolve(options.externalDir);
    try {
      for (const entry of selected) {
        const filePath = path.resolve(rootDir, entry.local_path);
        if (filePath !== rootDir && !filePath.startsWith(rootDir + path.sep)) {
          throw new Error(`External document path escapes corpus directory: ${entry.local_path}`);
        }
        const filename = path.basename(filePath);
        const bytes = new Uint8Array(fs.readFileSync(filePath));

        const nativeDoc = await readPdfText({ filename, bytes });
        const before = triageDocument(nativeDoc);

        const doc = ocr && before.pagesNeedingOcr.length > 0
          ? await readPdfText({ filename, bytes }, {
            ocr,
            maxOcrPages: options.maxOcrPages,
            priorityPages: entry.priority_pages ?? PRIORITY_PAGES,
          })
          : nativeDoc;
        const after = triageDocument(doc);

        const suggestedKinds = suggestDocumentKinds(this.rules, this.installed, doc).map(({ kind, score }) => ({ kind, score }));
        const topKind = suggestedKinds[0]?.kind;

        let proposal: Proposal | undefined;
        let outcome: ExternalOutcome;
        if (after.status === "non_contract") {
          outcome = "gated_non_contract";
        } else if (after.status === "unreadable") {
          outcome = "flagged_unreadable";
        } else if (!topKind) {
          outcome = "unrecognized";
        } else {
          proposal = proposeTerms(this.rules, this.installed, doc, topKind);
          if (proposal.skipped.some((s) => s.error.code.endsWith("unsupported_language"))) {
            outcome = "unsupported_language";
          } else if (after.status === "compound_review") outcome = "flagged_compound";
          else if (proposal.records.length === 0 && proposal.reviews.length === 0 && proposal.skipped.length === 0) {
            outcome = "silent_empty";
          } else {
            outcome = "extracted";
          }
        }

        const settledFacts = (proposal?.records ?? []).flatMap((rec) =>
          rec.values.map((val) => ({
            record: `${rec.record.object.replace("object:facilities.", "")}#${rec.record.key}`,
            field: val.target.slice(val.target.lastIndexOf(".") + 1),
            value: val.value,
          })),
        );

        const allSpans = [
          ...(proposal?.records.flatMap((rec) => [
            ...rec.values.flatMap((v) => v.evidence),
            ...rec.links.flatMap((l) => l.evidence),
          ]) ?? []),
          ...(proposal?.reviews.flatMap((rev) => [
            ...rev.evidence,
            ...rev.findings.flatMap((f) => f.evidence),
          ]) ?? []),
        ];
        const verifiedSpans = allSpans.filter((span) => verifySpan(doc, span).ok).length;

        const safetyIssues: string[] = [];
        if (verifiedSpans !== allSpans.length) {
          safetyIssues.push(`broken_quotes:${allSpans.length - verifiedSpans}`);
        }
        if (outcome === "silent_empty") {
          safetyIssues.push("silent_empty_extraction");
        }
        for (const fact of settledFacts) {
          if (fact.field === "party" && typeof fact.value === "string" &&
              TRUNCATED_ENTITY_WORDS.has(fact.value.trim().toUpperCase())) {
            safetyIssues.push(`truncated_party:${fact.record}=${fact.value}`);
          }
        }
        if (after.status === "non_contract" && settledFacts.some((f) => f.record.startsWith("facility#"))) {
          safetyIssues.push("facility_created_from_non_contract");
        }
        if (after.status === "non_contract" && suggestedKinds.length > 0) {
          safetyIssues.push(`non_contract_recognized_as:${suggestedKinds.map((k) => k.kind).join(",")}`);
        }

        reports.push({
          id: entry.id,
          bucket: entry.bucket,
          filename,
          pages: doc.pages.length,
          beforeOcr: {
            status: before.status,
            language: before.language,
            usablePages: before.usablePages,
            emptyPages: before.emptyPages,
            corruptedPages: before.corruptedPages,
          },
          afterOcr: {
            status: after.status,
            language: after.language,
            usablePages: after.usablePages,
            ocrPages: after.ocrPages,
            emptyPages: after.emptyPages,
            corruptedPages: after.corruptedPages,
            compoundCovers: after.compound.coverPages,
            nonContractReasons: after.nonContract.reasons,
            instrumentConflict: after.nonContract.instrumentConflict,
          },
          suggestedKinds,
          outcome,
          settledFacts,
          reviewCount: proposal?.reviews.length ?? 0,
          rejectedCount: proposal?.rejected.length ?? 0,
          quotes: { verified: verifiedSpans, total: allSpans.length },
          safetyIssues,
          passed: safetyIssues.length === 0,
        });
      }
    } finally {
      if (ownedOcr) await ownedOcr.close();
    }

    return reports;
  }
}
