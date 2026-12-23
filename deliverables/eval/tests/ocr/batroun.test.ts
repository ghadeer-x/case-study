/** Offline OCR benchmark for the original CCITT scan, separate from the fast text-only suite. @module */
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { DEFAULT_EXTERNAL_DIR, ExternalPdfChecker } from "../../src/adapters/index.js";
import { PlaywrightTesseractOcr } from "../../src/adapters/node_ocr.js";
import { readPdfText } from "../../src/adapters/pdf_text_reader.js";
import { Approval } from "#tests/harness/approval";

test("the Node reader keeps both readings of the rate and reads the repayment total on the original loan", async () => {
  // Given the signed scan including its two legislative cover pages
  const filename = "kuwait_fund_1061_batroun_ar.pdf";
  const bytes = await readFile(new URL("../../external/arabic/" + filename, import.meta.url));
  const ocr = new PlaywrightTesseractOcr();
  try {
    // When only the terms and the repayment table are scanned
    const result = await readPdfText({ filename, bytes: new Uint8Array(bytes) }, {
      ocr, maxOcrPages: 2, priorityPages: [5, 26],
    });
    const terms = result.pages[4], schedule = result.pages[25];
    const rate = terms.ocr?.find(row => /(?:%2|2%)/.test(row.retry?.text ?? ""));
    // Then the quoted text is the first pass, and the retry is separate, with its own confidence.
    Approval.verify(import.meta.url, "scan", {
      scanned: result.pages.filter(page => page.origin === "ocr").map(page => page.number),
      arabic: result.language === "ar",
      principal: terms.text.includes("18,200,000"),
      rateEvidence: !!rate && terms.text.slice(rate.start, rate.end).includes("2") && !!rate.retry &&
        [rate.confidence, rate.retry.confidence].every(score => score >= 0 && score <= 100),
      instalment: schedule.text.includes("455,000"),
      total: schedule.text.includes("18,200,000"),
    });
  } finally {
    await ocr.close();
  }
});

test("the signed Arabic loan reaches review with verifiable citations and no automatically accepted figures", async () => {
  // Given the original loan and the six pages selected in its manifest
  const checker = new ExternalPdfChecker();
  // When the real reader and Private Credit rules process the scan together
  const [report] = await checker.check({
    externalDir: DEFAULT_EXTERNAL_DIR, caseId: "ar_kuwait_fund_1061", maxOcrPages: 6,
  });
  // Then a successful read still needs a person to decide the financial terms
  Approval.verify(import.meta.url, "review", {
    before: report.beforeOcr.status, scanned: report.afterOcr.ocrPages, outcome: report.outcome,
    kind: report.suggestedKinds[0]?.kind, needsReview: report.reviewCount > 0,
    settled: report.settledFacts, quotes: report.quotes, safetyIssues: report.safetyIssues,
  });
});
