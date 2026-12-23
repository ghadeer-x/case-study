/**
 * @module
 * Turns the answer key of a case into one expectation per fact.
 *
 * Rules:
 * - A fact the documents do not state is expected to have no value. Any value for it is an invention.
 * - Summaries, notes and definitions in the key are an editor's own words, so they are not scored.
 * - A schedule the key says is referred to and not provided is always a defect and always needs a person, whether or not the
 *   key also lists it. The same missing page can then never be right to report in one case and wrong in another.
 * - `previous_value` repeats an earlier fact, so it is not scored twice.
 */

import type { EvalCase, ReviewFlag, ValidationIssue } from "../model.js";
import type { AnswerValue } from "./answers.js";
import { mentions } from "./text_match.js";

export type Match =
  /** The same value. */ | "equal"
  /** The same wording. */ | "wording"
  /** A quoted term that contains every listed phrase. */ | "mentions";

export type Expectation =
  | { readonly path: string; readonly kind: "known"; readonly value: AnswerValue; readonly match: Match; readonly without?: readonly string[] }
  /** The documents do not state it. `ask` requires a review request as well. */
  | { readonly path: string; readonly kind: "absent"; readonly ask: boolean };

export function securityPath(position: number): string {
  return `security.${position + 1}`;
}

export function expectationsOf(evalCase: EvalCase): Expectation[] {
  const { expected, documents } = evalCase;
  const found: Expectation[] = [];
  const add = (path: string, value: AnswerValue | null | undefined, match: Match = "equal"): void => {
    found.push(value == null ? { path, kind: "absent", ask: false } : { path, kind: "known", value, match });
  };

  for (const document of documents) add(`documents.${document.filename}.kind`, document.role);
  add("borrower", expected.borrower, "wording");
  add("lender", expected.lender, "wording");
  add("agreement_date", expected.agreement_date);
  add("governing_law", expected.governing_law, "wording");

  for (const facility of expected.facilities) {
    const path = `facilities.${facility.name}`;
    add(`${path}.facility_type`, facility.facility_type);
    add(`${path}.amount`, facility.amount);
    add(`${path}.currency`, facility.currency);
  }

  const { interest, utilisation_and_maturity: dates, repayment_profile: repayment } = expected;
  const benchmarks = Object.entries(interest.facility_benchmarks);
  if (benchmarks.length === 0) add("interest.benchmark", interest.benchmark, "wording");
  for (const [facility, benchmark] of benchmarks) add(`interest.benchmark.${facility}`, benchmark, "wording");
  add("interest.margin_pct", interest.margin_pct);
  add("interest.rate_type", interest.rate_type);
  for (const [position, step] of interest.step_downs.entries()) {
    const path = `interest.step_downs.${position + 1}`;
    add(`${path}.margin_pct`, step.margin_pct);
    if (step.metric != null && step.threshold != null) add(`${path}.condition`, [step.metric, String(step.threshold)], "mentions");
  }

  for (const facility of dates.applies_to_facilities) {
    const path = `dates.${facility}`;
    add(`${path}.utilisation_date`, dates.utilisation_date);
    add(`${path}.maturity_date`, dates.maturity_date);
    add(`${path}.maturity_basis`, dates.maturity_basis);
    const tenor = `${dates.tenor_months} months`;
    // A tenor that only follows from two dates is a calculation, not a term of the agreement.
    if (dates.tenor_months != null && mentions(dates.maturity_definition, tenor)) add(`${path}.maturity_definition`, [tenor], "mentions");
  }
  for (const facility of dates.unstated_facilities) found.push({ path: `dates.${facility}.maturity_date`, kind: "absent", ask: true });

  for (const facility of repayment.applies_to_facilities) {
    const path = `repayment.${facility}`;
    add(`${path}.frequency`, [repayment.frequency], "mentions");
    if (repayment.schedule_reference != null) add(`${path}.schedule`, [repayment.schedule_reference], "mentions");
  }

  for (const covenant of expected.financial_covenants) {
    const path = `covenants.${covenant.metric}`;
    add(`${path}.operator`, covenant.operator);
    add(`${path}.threshold`, covenant.threshold);
    if (/^[A-Z]{3}$/.test(covenant.unit)) add(`${path}.unit`, covenant.unit);
    add(`${path}.test_frequency`, covenant.test_frequency);
    add(`${path}.test_basis`, covenant.test_basis, "wording");
    if (covenant.clause != null) add(`${path}.clause`, covenant.clause);
    if (covenant.definition_reference != null) add(`${path}.definition`, [covenant.definition_reference], "mentions");
  }
  for (const { as_of_date: day, covenants } of expected.effective_covenants_snapshots) {
    for (const covenant of covenants) {
      add(`on.${day}.${covenant.metric}.threshold`, covenant.threshold);
      add(`on.${day}.${covenant.metric}.source`, covenant.source_document);
    }
  }

  const securities = expected.collateral_and_security;
  for (const [position, item] of securities.entries()) {
    const path = securityPath(position);
    add(`${path}.security_type`, item.security_type);
    add(`${path}.ranking`, item.ranking);
    // A passage that also describes another security has merged two of them.
    const without = securities.filter((other) => other !== item).map((other) => other.description);
    found.push({ path: `${path}.description`, kind: "known", value: [item.description], match: "mentions", without });
  }

  for (const amendment of expected.amendments) {
    const path = `amendments.${amendment.document_filename}`;
    add(`${path}.amendment_date`, amendment.amendment_date);
    add(`${path}.clauses_affected`, amendment.clauses_affected);
    add(`${path}.effective_from`, amendment.effective_from);
    add(`${path}.effective_until`, amendment.effective_until);
    add(`${path}.effective_test_dates`, amendment.effective_test_dates.length ? amendment.effective_test_dates : null);
    add(`${path}.is_temporary`, amendment.is_temporary);
    for (const change of amendment.changes) {
      add(`${path}.changes.${change.target_field}.new_value`, change.new_value as AnswerValue);
      add(`${path}.changes.${change.target_field}.status`, change.status);
    }
  }
  for (const [field, value] of Object.entries(expected.effective_overrides)) add(`effective.${field}`, value as AnswerValue);
  return found;
}

/** Where the key states that the agreement refers to a schedule nobody provided. */
function missingSchedules({ expected: { repayment_profile: repayment, financial_covenants: covenants } }: EvalCase): string[] {
  return [
    ...(repayment.schedule_reference != null && !repayment.schedule_provided ? ["repayment_profile.schedule_reference"] : []),
    ...(covenants.some((row) => row.definition_reference != null && !row.definition_provided) ? ["financial_covenants.definition_reference"] : []),
  ];
}

export interface Demands {
  readonly issues: readonly Pick<ValidationIssue, "code" | "field_path">[];
  readonly reviews: readonly Pick<ReviewFlag, "field_path" | "reason_category">[];
}

/** Every defect to report and every fact to send to a person: the ones the key lists, and each missing schedule. */
export function demandsOf(evalCase: EvalCase): Demands {
  const listed = evalCase.expected_validation_issues, flags = evalCase.expected_review_flags.filter((flag) => flag.must_flag);
  const missing = missingSchedules(evalCase);
  return {
    issues: [...listed, ...missing.filter((path) => !listed.some((issue) => issue.code === "MISSING_SCHEDULE_REFERENCE" && issue.field_path === path))
      .map((field_path) => ({ code: "MISSING_SCHEDULE_REFERENCE" as const, field_path }))],
    reviews: [...flags, ...missing.filter((path) => !flags.some((flag) => flag.field_path === path))
      .map((field_path) => ({ field_path, reason_category: "missing_schedule" as const }))],
  };
}

/** The answers a path of the key speaks about, such as `facilities[0].amount`. */
export function pathsFor(evalCase: EvalCase, keyPath: string): string[] {
  const { facilities, amendments, repayment_profile, utilisation_and_maturity } = evalCase.expected;
  const path = keyPath
    .replace(/^facilities\[(\d+)\]/, (_, at: string) => `facilities.${facilities[Number(at)]?.name}`)
    .replace(/^amendments\[(\d+)\]/, (_, at: string) => `amendments.${amendments[Number(at)]?.document_filename}`)
    .replace(/^financial_covenants\./, "covenants.");
  if (path === "covenants.definition_reference") return evalCase.expected.financial_covenants.map((row) => `covenants.${row.metric}.definition`);
  if (path === "repayment_profile.schedule_reference") return repayment_profile.applies_to_facilities.map((name) => `repayment.${name}.schedule`);
  const date = /^utilisation_and_maturity\.(.+)$/.exec(path);
  if (date) return utilisation_and_maturity.applies_to_facilities.map((name) => `dates.${name}.${date[1]}`);
  // A disputed amendment puts the covenant itself in doubt, wherever the extractor reports it.
  if (/^covenants\..+\.threshold$/.test(path)) return [path, ...amendments.map((row) => `amendments.${row.document_filename}.changes.${keyPath}.new_value`)];
  return [path];
}
