/**
 * @module
 * Checks the score itself: right answers pass, and each kind of mistake is named and counted.
 */

import { test } from "node:test";
import type { EvalCase } from "../../../src/domain/model.js";
import { demandsOf, expectationsOf, generateSyntheticFacility, pathsFor, scoreCase, type Answer, type CaseAnswers } from "../../../src/domain/index.js";
import { createDefaultEvalService, DEFAULT_GOLDEN_DIR } from "../../../src/adapters/index.js";
import { Approval } from "#tests/harness/approval";

/** The seed gives a disputed amount or clause and a missing currency, so every rule of the score applies. */
const { evalCase } = generateSyntheticFacility("SCORE", 3, "adversarial");

/** What a faultless extractor returns: every stated fact, and a review for every absent or disputed one. */
function faultless(key: EvalCase): CaseAnswers {
  const demands = demandsOf(key);
  const disputed = new Set(demands.reviews.flatMap((flag) => pathsFor(key, flag.field_path)));
  // A key may cite one fact or a whole record, such as an amendment.
  const citing = Object.entries(key.expected_evidence).map(([path, wanted]) => ({ paths: pathsFor(key, path),
    quote: { document: wanted.document_filename, quote: wanted.supporting_text, verified: true } }));
  const answers = expectationsOf(key).map((row): Answer => {
    const evidence = citing.filter(({ paths }) => paths.some((path) => row.path === path || row.path.startsWith(`${path}.`))).map((item) => item.quote);
    if (row.kind === "absent") return { path: row.path, status: "review", found: [], evidence };
    const value = row.match === "mentions" ? (row.value as readonly string[]).join(" ") : row.value;
    return disputed.has(row.path) ? { path: row.path, status: "review", found: [value], evidence } : { path: row.path, status: "settled", value, evidence };
  });
  return { answers, issues: demands.issues.map((issue) => ({ code: issue.code, path: issue.field_path })) };
}

const right = faultless(evalCase);
const change = (path: string, next: (answer: Answer) => Answer | undefined): CaseAnswers => {
  if (!right.answers.some((answer) => answer.path === path)) throw new Error(`Fixture failure: no answer at ${path}`);
  return { ...right, answers: right.answers.flatMap((answer) => (answer.path === path ? (next(answer) ?? []) : [answer])) };
};
const settle = (value: string | number) => (answer: Answer): Answer => ({ path: answer.path, evidence: answer.evidence, status: "settled", value });

test("right answers pass, and every kind of mistake is named", () => {
  // Given a defective agreement and a faultless set of answers to it
  const mistakes: Record<string, CaseAnswers> = {
    faultless: right,
    wrongValue: change("agreement_date", settle("2020-01-01")),
    silentlyMissing: change("borrower", () => undefined),
    referredWithoutNeed: change("borrower", ({ path, evidence }) => ({ path, evidence, status: "review", found: [] })),
    inventedTerm: change("dates.Facility B.maturity_date", settle("2030-01-01")),
    absenceNotRaised: change("dates.Facility B.maturity_date", () => undefined),
    disputeAccepted: change(pathsFor(evalCase, evalCase.expected_review_flags[0]!.field_path)[0]!, (answer) => settle(answer.status === "review" ? (answer.found[0] as number) ?? "SAR" : 0)(answer)),
    inventedRecord: { ...right, answers: [...right.answers, { path: "covenants.Interest Cover Ratio.threshold", status: "settled", value: 2, evidence: [] }] },
    defectNotReported: { ...right, issues: right.issues.slice(1) },
    defectThatIsNotThere: { ...right, issues: [...right.issues, { code: "MISSING_CURRENCY", path: "facilities[0].currency" }] },
    falseQuote: change("borrower", (answer) => ({ ...answer, evidence: [{ document: "01_facility_agreement.pdf", quote: "Somebody else", verified: false }] })),
    mergedSecurities: change("security.1.description", settle(evalCase.expected.collateral_and_security.map((row) => row.description).join(" and "))),
  };
  // When each set is scored
  const outcomes = Object.entries(mistakes).map(([name, answers]) => {
    const { passed, failures, exact, known } = scoreCase(evalCase, answers);
    return [name, { passed, exact: `${exact}/${known}`, failures }];
  });
  // Then only the faultless set passes
  Approval.verify(import.meta.url, "mistakes", Object.fromEntries(outcomes));
});

test("a faultless extractor passes every golden key", async () => {
  // Given the golden keys, each answered in full
  const keys = await createDefaultEvalService().inspectCorpus(DEFAULT_GOLDEN_DIR);
  // Then no key asks for something the score cannot accept
  Approval.verify(import.meta.url, "attainable", Object.fromEntries(keys.map((key) => [key.case_id, scoreCase(key, faultless(key)).failures])));
});

test("wording is compared by its words, not its layout", () => {
  // Given a passage broken across lines, a law with and without its article, and a different number
  const law = (text: string) => scoreCase(evalCase, change("governing_law", settle(text))).failures;
  const { governing_law } = evalCase.expected;
  // Then layout never decides, and a different word always does
  Approval.verify(import.meta.url, "wording", {
    brokenAcrossLines: law(governing_law.replaceAll(" ", "\n")),
    withoutItsArticle: law(governing_law.replace(/^The laws of the /, "")),
    qualified: law(`${governing_law} and France`),
  });
});

test("a request about every covenant covers only the ones without an answer of their own", () => {
  // Given one covenant nobody read, asked about as a whole, and one fact missing from a covenant that was read
  const names = [...new Set(right.answers.flatMap(({ path }) => /^covenants\.([^.]+)/.exec(path)?.[1] ?? []))];
  const [unread, read] = names;
  if (!unread || !read) throw new Error("Fixture failure: two covenants");
  const lost = `covenants.${read}.operator`;
  const partly = right.answers.filter(({ path }) => !path.startsWith(`covenants.${unread}.`) && path !== lost);
  const request: Answer = { path: "covenants", whole: true, status: "review", found: [], evidence: [] };
  const outcomes = (answers: readonly Answer[]) => scoreCase(evalCase, { ...right, answers }).findings
    .filter(({ path }) => path.startsWith(`covenants.${unread}.`) || path === lost).map(({ path, outcome }) => [path, outcome]);
  // When it is scored with and without the request, then the request never hides the missing fact
  Approval.verify(import.meta.url, "whole_group", { asked: outcomes([...partly, request]), notAsked: outcomes(partly) });
});

test("a disputed amendment counts whether the letter or the term it changes is in review, but not when neither is", async () => {
  // Given the golden case whose letter cites the wrong clause
  const key = (await createDefaultEvalService().inspectCorpus(DEFAULT_GOLDEN_DIR)).find((item) => item.case_id === "FAC-004");
  if (!key) throw new Error("Fixture failure: FAC-004");
  const all = faultless(key);
  const disputed = [...new Set(demandsOf(key).reviews.map((flag) => flag.field_path))]
    .map((field) => ({ field, paths: pathsFor(key, field) }));
  const accept = (kept: (path: string) => boolean): CaseAnswers => ({ ...all, answers: all.answers.map((answer): Answer =>
    answer.status === "review" && !kept(answer.path) && answer.found.length ? { path: answer.path, evidence: answer.evidence, status: "settled", value: answer.found[0]! } : answer) });
  // When only one path of each dispute stays in review, or none does
  Approval.verify(import.meta.url, "disputed", {
    oneOfEach: scoreCase(key, accept((path) => disputed.some(({ paths }) => paths.at(-1) === path))).failures,
    none: scoreCase(key, accept(() => false)).failures,
  });
});

test("a schedule the key says is missing must be reported and asked about, whatever else the key lists", () => {
  // Given one agreement whose key lists the missing schedule, forgets it, or says the schedule was provided
  const unlisted: EvalCase = { ...evalCase,
    expected_validation_issues: evalCase.expected_validation_issues.filter((issue) => issue.code !== "MISSING_SCHEDULE_REFERENCE"),
    expected_review_flags: evalCase.expected_review_flags.filter((flag) => flag.reason_category !== "missing_schedule") };
  const { expected } = unlisted;
  const provided: EvalCase = { ...unlisted, expected: { ...expected, repayment_profile: { ...expected.repayment_profile, schedule_provided: true },
    financial_covenants: expected.financial_covenants.map((row) => ({ ...row, definition_provided: true })) } };
  const reports = faultless(evalCase), silent = faultless(provided);
  const failures = (key: EvalCase, answers: CaseAnswers) => scoreCase(key, answers).failures;
  // When one reader reports it and another says nothing
  // Then only the report is right while it is missing, and only silence is right once it is provided
  Approval.verify(import.meta.url, "missing_schedule", {
    listed: { reports: failures(evalCase, reports), silent: failures(evalCase, silent) },
    unlisted: { reports: failures(unlisted, reports), silent: failures(unlisted, silent) },
    provided: { reports: failures(provided, reports), silent: failures(provided, silent) },
  });
});
