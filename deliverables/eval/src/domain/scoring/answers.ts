/**
 * @module
 * Defines what an extractor returns for one case: a value, or a request for a person, at each named path.
 *
 * Rules:
 * - A path names one fact in the vocabulary of `expected.json`, such as `facilities.Facility A.amount`.
 * - An answer in review carries what was found but gives no value.
 */

export type AnswerValue = string | number | boolean | readonly string[];

export interface Citation {
  document: string;
  quote: string;
  /** Whether the quote is exactly the text at the cited place in the document. */
  verified: boolean;
}

export type Answer = {
  readonly path: string;
  readonly evidence: readonly Citation[];
  /** A request about every fact below this path, such as covenants nobody could read. */
  readonly whole?: true;
} & (
  | { readonly status: "settled"; readonly value: AnswerValue }
  | { readonly status: "review"; readonly found: readonly AnswerValue[] }
);

export interface CaseAnswers {
  answers: readonly Answer[];
  /** Defects the extractor reported, by their `ValidationCode`. */
  issues: readonly { code: string; path: string }[];
}
