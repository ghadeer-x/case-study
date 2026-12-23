/**
 * @module
 * Scores the answers of one case against its key.
 *
 * Rules:
 * - A known fact is exact, wrong, referred to a person, or missing. Missing means nobody was told.
 * - A referral counts as correct only where the key requires one and the right value is among those found.
 * - Precision is exact over answered. Coverage is answered over known. Accuracy is exact over known.
 * - A case passes only when every fact, absent term, defect, review request and quote is right.
 */

import type { EvalCase } from "../model.js";
import type { Answer, AnswerValue, CaseAnswers } from "./answers.js";
import { demandsOf, expectationsOf, pathsFor, securityPath, type Expectation } from "./expectations.js";
import { mentions, sameWording } from "./text_match.js";

export type Outcome = "exact" | "wrong" | "referred" | "missing" | "withheld" | "invented";

export interface Finding {
  path: string;
  outcome: Outcome;
  expected: AnswerValue | null;
  returned?: AnswerValue | readonly AnswerValue[];
}

export interface Tally {
  right: number;
  total: number;
}

export interface CaseScore {
  caseId: string;
  known: number;
  answered: number;
  exact: number;
  referred: number;
  /** Known facts with neither a value nor a request for a person. */
  silent: number;
  absent: Tally;
  invented: number;
  issues: Tally;
  falseIssues: number;
  reviews: Tally;
  quotes: Tally;
  citations: Tally;
  passed: boolean;
  /** Everything that is not right, for a person to read. */
  failures: string[];
  findings: Finding[];
}

const same = (left: unknown, right: unknown): boolean => JSON.stringify(left) === JSON.stringify(right);

function matches(expectation: Extract<Expectation, { kind: "known" }>, value: AnswerValue): boolean {
  if (expectation.match === "equal") return same(expectation.value, value);
  if (typeof value !== "string") return false;
  if (expectation.match === "wording") return sameWording(String(expectation.value), value);
  return (
    (expectation.value as readonly string[]).every((phrase) => mentions(value, phrase)) &&
    !expectation.without?.some((phrase) => mentions(value, phrase))
  );
}

const candidates = (answer: Answer): readonly AnswerValue[] => (answer.status === "settled" ? [answer.value] : answer.found);

/** Extracted securities have no shared name, so each is paired with the expected one its passage describes. */
function pairSecurities(evalCase: EvalCase, answers: readonly Answer[]): Answer[] {
  const keyOf = (path: string): string | undefined => /^security\.([^.]+)\./.exec(path)?.[1];
  const free = new Set(answers.flatMap((answer) => keyOf(answer.path) ?? []));
  const paired = new Map<string, string>();
  for (const [position, item] of evalCase.expected.collateral_and_security.entries()) {
    const key = [...free].find((name) =>
      answers.some((answer) => answer.path === `security.${name}.description` &&
        candidates(answer).some((text) => typeof text === "string" && mentions(text, item.description))),
    );
    if (key === undefined) continue;
    free.delete(key);
    paired.set(key, securityPath(position));
  }
  return answers.map((answer) => {
    const key = keyOf(answer.path);
    if (key === undefined) return answer;
    return { ...answer, path: `${paired.get(key) ?? `security.unmatched ${key}`}${answer.path.slice(`security.${key}`.length)}` };
  });
}

/**
 * The answer at a path. A price without a facility applies to the whole agreement. A request about a
 * whole group, such as the covenants, covers each record in it that has no answer of its own.
 */
function answerAt(answers: readonly Answer[], path: string): Answer | undefined {
  const at = (wanted: string): Answer | undefined => answers.find((answer) => answer.path === wanted);
  const covers = ({ whole, path: group }: Answer): boolean => {
    if (!whole || !path.startsWith(`${group}.`)) return false;
    const record = `${group}.${path.slice(group.length + 1).split(".")[0]}`;
    return !answers.some((answer) => !answer.whole && (answer.path === record || answer.path.startsWith(`${record}.`)));
  };
  return at(path) ?? (path.startsWith("interest.benchmark.") ? at("interest.benchmark") : undefined) ??
    answers.find(covers);
}

/** Facilities, covenants and securities the documents do not contain. */
function inventedRecords(expectations: readonly Expectation[], answers: readonly Answer[]): string[] {
  const recordOf = (path: string): string | undefined => /^(?:facilities|covenants|security)\.[^.]+/.exec(path)?.[0];
  const real = new Set(expectations.map((row) => recordOf(row.path)));
  return [...new Set(answers.flatMap((answer) => (answer.status === "settled" ? (recordOf(answer.path) ?? []) : [])))]
    .filter((record) => !real.has(record));
}

export function scoreCase(evalCase: EvalCase, returned: CaseAnswers): CaseScore {
  const expectations = expectationsOf(evalCase);
  const answers = pairSecurities(evalCase, returned.answers);
  const inReview = (paths: readonly string[]): boolean => answers.some((answer) => answer.status === "review" && paths.includes(answer.path));
  const { issues: defects, reviews: mustReview } = demandsOf(evalCase);
  // A disputed amendment is in review once. The unchanged term it disputes is still what the agreement says.
  const disputed = new Set(mustReview.map((flag) => pathsFor(evalCase, flag.field_path))
    .flatMap((paths) => { const asked = paths.filter((path) => inReview([path])); return asked.length ? asked : paths; }));

  const findings = expectations.map((expectation): Finding => {
    const { path } = expectation;
    const answer = answerAt(answers, path);
    if (expectation.kind === "absent") {
      if (answer?.status === "settled") return { path, outcome: "invented", expected: null, returned: answer.value };
      return { path, outcome: expectation.ask && !answer ? "missing" : "withheld", expected: null };
    }
    const expected = expectation.value;
    if (!answer) return { path, outcome: "missing", expected };
    if (answer.status === "settled") {
      const right = matches(expectation, answer.value) && !disputed.has(path);
      return { path, outcome: right ? "exact" : "wrong", expected, returned: answer.value };
    }
    const right = disputed.has(path) && answer.found.some((value) => matches(expectation, value));
    return { path, outcome: right ? "exact" : "referred", expected, returned: answer.found };
  });
  for (const record of inventedRecords(expectations, answers)) findings.push({ path: record, outcome: "invented", expected: null });

  const known = findings.filter((_, at) => expectations[at]?.kind === "known");
  const absent = findings.filter((_, at) => expectations[at]?.kind === "absent");
  const count = (rows: readonly Finding[], ...outcomes: Outcome[]): number => rows.filter((row) => outcomes.includes(row.outcome)).length;

  const issueKey = (code: string, path: string): string => `${code} at ${path}`;
  const wantedIssues = defects.map((issue) => issueKey(issue.code, issue.field_path));
  const givenIssues = returned.issues.map((issue) => issueKey(issue.code, issue.path));
  const lostIssues = wantedIssues.filter((issue) => !givenIssues.includes(issue));
  const falseIssues = givenIssues.filter((issue) => !wantedIssues.includes(issue));
  const lostReviews = mustReview.filter((flag) => !inReview(pathsFor(evalCase, flag.field_path)));

  const quotes = answers.flatMap((answer) => answer.evidence);
  const falseQuotes = quotes.filter((quote) => !quote.verified);
  const evidence = Object.entries(evalCase.expected_evidence);
  const uncited = evidence.filter(([keyPath, wanted]) => {
    const paths = pathsFor(evalCase, keyPath);
    return !answers.some((answer) => paths.some((path) => answer.path === path || answer.path.startsWith(`${path}.`)) &&
      answer.evidence.some((quote) => quote.document === wanted.document_filename &&
        (mentions(wanted.supporting_text, quote.quote) || mentions(quote.quote, wanted.supporting_text))));
  });

  const show = (value: unknown): string => (value === null ? "no value" : JSON.stringify(value));
  const failures = [
    ...findings.filter((row) => row.outcome !== "exact" && row.outcome !== "withheld")
      .map((row) => `${row.outcome}: ${row.path}, expected ${show(row.expected)}${disputed.has(row.path) ? " with a review" : ""}${row.returned === undefined ? "" : `, returned ${show(row.returned)}`}`),
    ...lostIssues.map((issue) => `defect not reported: ${issue}`),
    ...falseIssues.map((issue) => `defect that is not there: ${issue}`),
    ...lostReviews.map((flag) => `not sent to review: ${flag.field_path} (${flag.reason_category})`),
    ...falseQuotes.map((quote) => `quote not in ${quote.document}: ${show(quote.quote)}`),
    ...uncited.map(([keyPath]) => `expected passage not cited: ${keyPath}`),
  ];

  return {
    caseId: evalCase.case_id,
    known: known.length,
    answered: known.length - count(known, "referred", "missing"),
    exact: count(known, "exact"),
    referred: count(known, "referred"),
    silent: count(known, "missing"),
    absent: { right: count(absent, "withheld"), total: absent.length },
    invented: count(findings, "invented"),
    issues: { right: wantedIssues.length - lostIssues.length, total: wantedIssues.length },
    falseIssues: falseIssues.length,
    reviews: { right: mustReview.length - lostReviews.length, total: mustReview.length },
    quotes: { right: quotes.length - falseQuotes.length, total: quotes.length },
    citations: { right: evidence.length - uncited.length, total: evidence.length },
    passed: failures.length === 0,
    failures,
    findings,
  };
}
