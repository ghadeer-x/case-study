/**
 * @module
 * Verifies intake safety across native documents, noisy text, Arabic templates and signed scans.
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_EXTERNAL_DIR, ExternalPdfChecker } from "../../../src/adapters/index.js";

test("real-world public PDFs pass universal safety invariants and honest intake triage without OCR", async () => {
  const reports = await new ExternalPdfChecker().check({
    externalDir: DEFAULT_EXTERNAL_DIR,
    ocr: false,
  });

  assert.equal(reports.length, 10);
  const byId = new Map(reports.map((r) => [r.id, r]));
  const batroun = byId.get("ar_kuwait_fund_1061")!;
  assert.equal(batroun.pages, 37);
  assert.equal(batroun.outcome, "flagged_unreadable");
  assert.deepEqual(batroun.settledFacts, []);

  for (const report of reports) {
    assert.deepEqual(report.safetyIssues, [], `${report.id} had safety issues: ${report.safetyIssues.join(", ")}`);
    assert.equal(report.passed, true, `${report.id} failed safety check`);
    assert.equal(report.quotes.verified, report.quotes.total, `${report.id} had unverified quotes`);
  }

  // Seychelles: full lender name preserved (never truncated to "DEVELOPMENT")
  const seychelles = byId.get("wds_32194834")!;
  assert.equal(seychelles.outcome, "extracted");
  assert.ok(
    seychelles.settledFacts.some((f) => f.record === "agreement_party#financier" && f.field === "party" && f.value === "INTERNATIONAL BANK FOR RECONSTRUCTION AND DEVELOPMENT"),
    "expected full IBRD lender name",
  );

  // Piaui: compound letter + restated agreement flagged for review
  assert.equal(byId.get("wds_32712826")!.outcome, "flagged_compound");

  // Philippines noisy text layer, Estreito & Senegal 1-bit scans, Egypt broken CMap, Gaza image-heavy Arabic:
  // all honestly flagged as unreadable without OCR (never silently empty or falsely treated as clean loans)
  for (const id of ["wds_32718833", "wds_18176628", "wds_18196499", "wds_13793114", "wds_23015044"]) {
    assert.equal(byId.get(id)!.outcome, "flagged_unreadable", `${id} should require OCR/visual review`);
  }

  // Tunisia clean Arabic program document: gated as non-contract with internal loan/grant conflict detected
  const tunisia = byId.get("wds_27671334")!;
  assert.equal(tunisia.outcome, "gated_non_contract");
  assert.equal(tunisia.afterOcr.language, "ar");
  assert.equal(tunisia.afterOcr.instrumentConflict, true);
  assert.equal(tunisia.settledFacts.length, 0);

  // INVESTBANK Jordan Arabic revolving loan template: Presentation Forms-B decoded cleanly,
  // settles title, lender, and governing law with 100% verified quotes while leaving unfilled template slots in review.
  const investbank = byId.get("ar_investbank_revolving")!;
  assert.equal(investbank.outcome, "extracted");
  assert.equal(investbank.afterOcr.language, "ar");
  assert.equal(investbank.afterOcr.usablePages, 11);
  assert.equal(investbank.afterOcr.instrumentConflict, false);
  assert.ok(
    investbank.settledFacts.some((f) => f.record === "agreement_party#financier" && f.field === "party" && f.value === "البنك الاستثماري"),
    "expected Arabic lender name from INVESTBANK contract",
  );
  assert.ok(
    investbank.settledFacts.some((f) => f.field === "title" && f.value === "عقد فتح إعتماد مالي في حساب القرض الدوار"),
    "expected Arabic contract title from INVESTBANK contract",
  );
  assert.ok(
    investbank.settledFacts.some((f) => f.field === "governing_law" && typeof f.value === "string" && f.value.includes("القانون الأردني")),
    "expected Jordanian governing law from INVESTBANK contract",
  );
  assert.ok(
    !investbank.settledFacts.some((f) => f.record.startsWith("facility#")),
    "unfilled template slots must never produce invented facility records",
  );
});
