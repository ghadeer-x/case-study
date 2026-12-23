/**
 * @module
 * Runs the Private Credit extraction on a case and states its proposals in the vocabulary of the answer key.
 *
 * Rules:
 * - This adapter names and converts what extraction proposed. It never reads a document to fill a gap.
 * - Every object, field and choice comes from the types generated from the Suite, so a rename fails to compile here.
 * - The best suggested document kind is used, because no person is here to confirm one.
 * - A letter is read beside the case's agreement, as the app reads it once a person names that agreement.
 * - A reason for review becomes the defect code that means the same. Nothing is checked again here.
 * - Which value applies, and which change a later letter replaced, is decided by the package. Nothing is worked out here.
 * - A limit that waits for a person is not in force.
 * - A person matches a replacement limit to its covenant in the app. Here the covenant's own metric decides.
 *
 * Not here:
 * - Facts the Suite has no field for. They are left out, and the score reports them missing.
 */

import {
  ExtractionRegistry, proposeTerms, registerContexts, suggestDocumentKinds, verifySpan,
  type DocumentText, type ExtractionContext, type InstalledBlueprints, type KnownRecord, type Proposal,
} from "@a27/document-extraction";
import type { SuiteObjects } from "@a27/ontology-sdk/objects";
import type { SuiteRelease } from "@a27/ontology-sdk/release";
import { blueprintMembers } from "@a27/ontology-sdk/release";
import type { Answer, AnswerValue, CaseAnswers, Citation } from "../domain/index.js";
import type { ExtractionQuestion, FacilityExtractor } from "../ports/index.js";
import { readPdfText } from "./pdf_text_reader.js";

type Objects = { [K in keyof SuiteObjects as K extends `facilities.${infer Name}` ? Name : never]: SuiteObjects[K] };
type ObjectName = Extract<keyof Objects, string>;
type FieldName<K extends ObjectName> = Extract<keyof Objects[K]["properties"] | keyof Objects[K]["links"], string>;
type Choice<K extends ObjectName, F extends keyof Objects[K]["properties"]> = Extract<Objects[K]["properties"][F], string>;
export type LimitFact = Readonly<{
  id: string;
  threshold: string;
  effective_date: string;
  end_date?: string;
  test_dates?: readonly string[];
  overrides?: string;
}>;
export type TermChangeFact = Readonly<{
  id: string;
  value: string;
  effective_date: string;
  end_date: string | null;
  letter_date: string;
}>;
export interface SuiteCalculators {
  readonly effectiveLimit: (limits: readonly LimitFact[], day: string) => { ok: true; value: { id: string; threshold: string } } | { ok: false };
  readonly supersededChanges: (changes: readonly TermChangeFact[]) => ReadonlySet<string>;
  readonly termInForce: (base: string | null, changes: readonly TermChangeFact[], day: string) => { ok: true; value: string } | { ok: false };
}
export interface SuiteExtractorDependencies {
  readonly release: SuiteRelease;
  readonly contexts: readonly ExtractionContext[];
  readonly allowedBlueprints: readonly string[];
  readonly calculators: SuiteCalculators;
}
type ChangedTerm = Choice<"term_change", "changed_term">;

// The answer keys name one type: revolving when it can be drawn again, else its financing form, its purpose, or a term loan.
const FACILITY_KINDS = ["financing_form", "purpose", "draw_structure"] as const;
const FACILITY_TYPES: Record<Choice<"facility", typeof FACILITY_KINDS[number]>, string> = {
  term: "term_loan", revolving: "revolving_credit_facility", murabaha: "murabaha_facility", capital_expenditure: "capex_facility",
};
const METRICS: Record<Choice<"covenant", "metric">, string> = {
  leverage: "Leverage", debt_service_cover: "Debt Service Cover Ratio", interest_cover: "Interest Cover Ratio",
  tangible_net_worth: "Minimum Tangible Net Worth", liquidity: "Minimum Liquidity",
};
const OPERATORS: Record<Choice<"covenant", "operator">, string> = { lte: "<=", gte: ">=", lt: "<", gt: ">" };
const FREQUENCIES: Record<Choice<"covenant", "frequency">, string> = {
  monthly: "monthly", quarterly: "quarterly", semi_annually: "semi_annual", annually: "annual",
};
/** The key names the one kind of assignment it uses. */
const SECURITY_TYPES: Record<Choice<"security", "security_type">, string> = {
  mortgage: "mortgage", charge: "charge", pledge: "pledge", share_pledge: "share_pledge", account_pledge: "account_pledge",
  assignment: "receivables_assignment", guarantee: "guarantee",
};

/** Where the answer key keeps each kind of record a person may be asked for as a whole. */
const GROUPS: Readonly<Partial<Record<ObjectName, readonly string[]>>> = {
  facility: ["facilities"], pricing_term: ["interest"], covenant: ["covenants"], security: ["security"],
};
/** The same for a change an amendment letter makes. */
const CHANGES: Readonly<Partial<Record<ObjectName, readonly string[]>>> = {
  facility: ["facilities", "utilisation_and_maturity"], pricing_term: ["interest"], covenant_limit: ["financial_covenants"], security: ["collateral_and_security"],
};

type Said = string | readonly string[];
type Convert = (value: string) => AnswerValue;
/** One extracted field: its value, or what was found when a person has to decide. */
type Field = Readonly<{ settled?: Said; found: readonly Said[]; evidence: readonly Citation[] }>;

const chosen = (names: Readonly<Record<string, string>>): Convert => (value) => names[value] ?? value;
const percent: Convert = (basisPoints) => Number(basisPoints) / 100;

/** Read the proposal of one document by the names of the Suite. */
class ProposalReader {
  readonly filename: string;

  constructor(readonly document: DocumentText, readonly proposal: Proposal) {
    this.filename = document.revision;
  }

  keys(object: ObjectName): string[] {
    const { records, reviews } = this.proposal;
    return [...new Set([...records, ...reviews].filter((row) => row.record.object === `object:facilities.${object}`).map((row) => row.record.key))];
  }

  field<K extends ObjectName>(object: K, key: string, name: FieldName<K>): Field | undefined {
    const mine = (row: { record: { object: string; key: string } }): boolean =>
      row.record.object === `object:facilities.${object}` && row.record.key === key;
    const targets = [`property:facilities.${object}.${name}`, `relationship:facilities.${object}.${name}`];
    const value = this.proposal.records.find(mine)?.values.find((row) => targets.includes(row.target));
    if (value) return { settled: value.value, found: [value.value], evidence: this.cite(value.evidence) };
    const review = this.proposal.reviews.find((row) => mine(row) && targets.includes(row.target));
    if (!review) return;
    return {
      found: review.findings.flatMap((row) => row.value ?? []),
      evidence: this.cite([...review.evidence, ...review.findings.flatMap((row) => row.evidence)]),
    };
  }

  /** The records of one kind that link to another, such as the steps of one price. */
  linked(object: ObjectName, link: string, to: string): string[] {
    return this.proposal.records.filter((row) => row.record.object === `object:facilities.${object}` &&
      row.links.some((item) => item.target === `relationship:facilities.${object}.${link}` && item.to.key === to)).map((row) => row.record.key);
  }

  /** The kinds of record a person is asked for as a whole, because none was found or one could not be read. */
  unread(groups: typeof GROUPS, prefix = ""): Answer[] {
    return (Object.entries(groups) as [ObjectName, readonly string[]][]).flatMap(([object, paths]) => {
      const asked = this.proposal.reviews.find((row) => row.target === `object:facilities.${object}`);
      return asked ? paths.map((path): Answer => ({ path: prefix + path, status: "review", whole: true, found: [], evidence: this.cite(asked.evidence) })) : [];
    });
  }

  /** The records a person was asked about for one reason, by key. */
  asked(reason: string): string[] {
    return [...new Set(this.proposal.reviews.filter((row) => row.reasons.includes(`facilities.${reason}`)).map((row) => row.record.key))];
  }

  /** The settled values, as the app would read them once the agreement is saved. */
  saved(): KnownRecord[] {
    return this.proposal.records.map((row) => ({
      object: row.record.object,
      values: Object.fromEntries(row.values.map((item) => [item.target.slice(item.target.lastIndexOf(".") + 1), item.value])),
    }));
  }

  private cite(spans: Proposal["reviews"][number]["evidence"]): Citation[] {
    return spans.map((span) => ({ document: this.filename, quote: span.quote, verified: verifySpan(this.document, span).ok }));
  }
}

function answer(path: string, field: Field | undefined, convert: Convert = (value) => value): Answer[] {
  if (!field) return [];
  const stated = (said: Said): AnswerValue => (typeof said === "string" ? convert(said) : said);
  const { evidence, settled, found } = field;
  return [settled === undefined ? { path, status: "review", found: found.map(stated), evidence } : { path, status: "settled", value: stated(settled), evidence }];
}

function agreementAnswers(agreement: ProposalReader): Answer[] {
  const read = agreement.field.bind(agreement);
  const terms = [
    ...answer("borrower", read("agreement_party", "beneficiary", "party")),
    ...answer("lender", read("agreement_party", "financier", "party")),
    ...answer("agreement_date", read("agreement", "agreement", "agreement_date")),
    ...answer("governing_law", read("agreement", "agreement", "governing_law")),
  ];
  const facilities = agreement.keys("facility").flatMap((key) => {
    const name = `Facility ${key}`;
    const matures = read("facility", key, "maturity_date"), defined = read("facility", key, "maturity_definition");
    const basis = matures?.settled !== undefined ? "fixed_date" : defined?.settled !== undefined ? "relative_to_utilisation" : undefined;
    const kinds = FACILITY_KINDS.map((field) => read("facility", key, field)), structure = kinds[2];
    const kind = structure?.settled === "revolving" ? structure : kinds.find((field) => field?.settled !== undefined);
    return [
      ...answer(`facilities.${name}.facility_type`, kind, chosen(FACILITY_TYPES)),
      ...answer(`facilities.${name}.amount`, read("facility", key, "commitment_amount"), Number),
      ...answer(`facilities.${name}.currency`, read("facility", key, "currency")),
      ...answer(`dates.${name}.utilisation_date`, read("facility", key, "utilisation_date")),
      ...answer(`dates.${name}.maturity_date`, matures),
      ...answer(`dates.${name}.maturity_definition`, defined),
      ...answer(`dates.${name}.maturity_basis`, basis && { settled: basis, found: [basis], evidence: [] }),
      ...answer(`repayment.${name}.frequency`, read("facility", key, "repayment_profile")),
      ...answer(`repayment.${name}.schedule`, read("facility", key, "repayment_schedule_reference")),
      ...answer(`interest.benchmark.${name}`, read("facility", key, "benchmark")),
    ];
  });
  const prices = agreement.keys("pricing_term").flatMap((key) => [
    ...answer(key === "agreement" ? "interest.benchmark" : `interest.benchmark.Facility ${key}`, read("pricing_term", key, "benchmark")),
    ...answer(key === "agreement" ? "interest.margin_pct" : `interest.margin_pct.Facility ${key}`, read("pricing_term", key, "margin_bps"), percent),
    ...(key === "agreement" ? [
      ...answer("interest.rate_type", read("pricing_term", key, "rate_type")),
      ...agreement.linked("margin_step", "pricing_term", key).flatMap((step, position) => [
        ...answer(`interest.step_downs.${position + 1}.margin_pct`, read("margin_step", step, "margin_bps"), percent),
        ...answer(`interest.step_downs.${position + 1}.condition`, read("margin_step", step, "condition")),
      ]),
    ] : []),
  ]);
  const covenants = agreement.keys("covenant").flatMap((key) => {
    const path = `covenants.${chosen(METRICS)(key)}`;
    return [
      ...answer(`${path}.operator`, read("covenant", key, "operator"), chosen(OPERATORS)),
      ...answer(`${path}.test_frequency`, read("covenant", key, "frequency"), chosen(FREQUENCIES)),
      ...answer(`${path}.test_basis`, read("covenant", key, "basis")),
      ...answer(`${path}.clause`, read("covenant", key, "clause")),
      ...answer(`${path}.definition`, read("covenant", key, "definition_reference")),
      ...answer(`${path}.threshold`, read("covenant_limit", key, "threshold"), Number),
      ...answer(`${path}.unit`, read("covenant_limit", key, "currency")),
    ];
  });
  const securities = agreement.keys("security").flatMap((key) => [
    ...answer(`security.${key}.security_type`, read("security", key, "security_type"), chosen(SECURITY_TYPES)),
    ...answer(`security.${key}.description`, read("security", key, "description")),
    ...answer(`security.${key}.ranking`, read("security", key, "ranking")),
  ]);
  return [...terms, ...facilities, ...prices, ...covenants, ...securities, ...agreement.unread(GROUPS)];
}

function amendmentAnswers(letter: ProposalReader): Answer[] {
  const read = letter.field.bind(letter);
  return letter.keys("amendment").flatMap((key) => {
    const path = `amendments.${letter.filename}`;
    const starts = read("amendment", key, "effective_date"), ends = read("amendment", key, "end_date"), tests = read("amendment", key, "test_dates");
    const changes = letter.keys("covenant_limit").flatMap((limit) => {
      const change = `${path}.changes.financial_covenants.${chosen(METRICS)(limit)}.threshold`;
      const threshold = read("covenant_limit", limit, "threshold");
      const status = threshold && { settled: threshold.settled === undefined ? "ambiguous_conflict" : "effective", found: [], evidence: [] };
      return [...answer(`${change}.new_value`, threshold, Number), ...answer(`${change}.status`, status)];
    });
    const temporary: Answer[] = starts?.settled === undefined ? []
      : [{ path: `${path}.is_temporary`, status: "settled", value: ends?.settled !== undefined || tests?.settled !== undefined, evidence: [] }];
    return [
      ...answer(`${path}.amendment_date`, read("amendment", key, "letter_date")),
      ...answer(`${path}.clauses_affected`, read("amendment", key, "clauses")),
      ...answer(`${path}.effective_from`, starts),
      ...answer(`${path}.effective_until`, ends),
      ...answer(`${path}.effective_test_dates`, tests),
      ...temporary, ...changes, ...letter.unread(CHANGES, `${path}.changes.`),
    ];
  });
}

/** The field that holds each changed term, and how the answer key counts it. */
const NEW_VALUES: Record<ChangedTerm, readonly [FieldName<"term_change">, Convert]> = {
  margin: ["margin_bps", percent], commitment: ["commitment_amount", Number], maturity: ["maturity_date", (value) => value],
};
const pathOf = (term: ChangedTerm, facility: string | undefined): string => ({
  margin: facility ? `interest.margin_pct.${facility}` : "interest.margin_pct",
  commitment: `facilities.${facility}.amount`,
  maturity: "utilisation_and_maturity.maturity_date",
})[term];

/** Each new margin, amount and maturity date, its standing, and the value left in force after every letter. */
function termAnswers(letters: readonly ProposalReader[], calculators: SuiteCalculators): Answer[] {
  const rows = letters.flatMap((letter) => letter.keys("term_change").flatMap((key) => {
    const text = (name: FieldName<"term_change">): string | undefined => {
      const said = letter.field("term_change", key, name)?.settled;
      return typeof said === "string" ? said : undefined;
    };
    const term = text("changed_term") as ChangedTerm | undefined;
    if (!term) return [];
    const [field, convert] = NEW_VALUES[term];
    // The letter names what it changes: "Facility A", "Margin" or "Margin of Facility A".
    const facility = /Facility \w+$/.exec(text(term === "margin" ? "pricing_term" : "facility") ?? "")?.[0];
    const letterText = (name: FieldName<"amendment">): string | undefined => {
      const said = letter.field("amendment", "letter", name)?.settled;
      return typeof said === "string" ? said : undefined;
    };
    // A change with no period of its own follows its letter.
    const own = text("effective_date") !== undefined;
    const change: TermChangeFact = {
      id: `${letter.filename}#${key}`, value: text(field) ?? "",
      effective_date: (own ? text("effective_date") : letterText("effective_date")) ?? "",
      end_date: (own ? text("end_date") : letterText("end_date")) ?? null, letter_date: letterText("letter_date") ?? "",
    };
    return [{ path: pathOf(term, facility), letter, key, field, convert, change }];
  }));
  return [...new Set(rows.map((row) => row.path))].flatMap((path) => {
    const mine = rows.filter((row) => row.path === path), changes = mine.map((row) => row.change);
    const superseded = calculators.supersededChanges(changes);
    const last = changes.map((row) => row.effective_date).sort().at(-1)!;
    const inForce = calculators.termInForce(null, changes, last);
    return [
      ...mine.flatMap(({ letter, key, field, convert, change }): Answer[] => {
        const at = `amendments.${letter.filename}.changes.${path}`;
        const status = superseded.has(change.id) ? "superseded" : "effective";
        return [...answer(`${at}.new_value`, letter.field("term_change", key, field), convert), { path: `${at}.status`, status: "settled", value: status, evidence: [] }];
      }),
      ...(inForce.ok ? [{ path: `effective.${path}`, status: "settled", value: mine[0]!.convert(inForce.value), evidence: [] } satisfies Answer] : []),
    ];
  });
}

/** Which limit applies on each day, decided by the same calculation the app uses. */
function limitAnswers(
  agreements: readonly ProposalReader[],
  letters: readonly ProposalReader[],
  days: readonly string[],
  calculators: SuiteCalculators,
): Answer[] {
  const limits = [...agreements, ...letters].flatMap((reader) => reader.keys("covenant_limit").map((key) => {
    const text = (name: FieldName<"covenant_limit">): string | undefined => {
      const said = reader.field("covenant_limit", key, name)?.settled;
      return typeof said === "string" ? said : undefined;
    };
    const dates = reader.field("covenant_limit", key, "test_dates")?.settled ?? [];
    return {
      metric: key, filename: reader.filename,
      limit: {
        id: `${reader.filename}#${key}`, threshold: text("threshold") ?? "", effective_date: text("effective_date") ?? "",
        end_date: text("end_date"), test_dates: typeof dates === "string" ? [dates] : dates,
      } satisfies LimitFact,
      replaces: letters.includes(reader),
    };
  }));
  const settled = limits.filter((row) => row.limit.threshold !== "");
  return [...new Set(settled.map((row) => row.metric))].flatMap((metric) => {
    const rows = settled.filter((row) => row.metric === metric);
    const base = rows.find((row) => !row.replaces)?.limit.id;
    const inForce = rows.map((row) => (row.replaces ? { ...row.limit, overrides: base } : row.limit));
    return days.flatMap((day): Answer[] => {
      const chosenLimit = calculators.effectiveLimit(inForce, day);
      if (!chosenLimit.ok) return [];
      const path = `on.${day}.${chosen(METRICS)(metric)}`;
      const source = rows.find((row) => row.limit.id === chosenLimit.value.id)!.filename;
      return [
        { path: `${path}.threshold`, status: "settled", value: Number(chosenLimit.value.threshold), evidence: [] },
        { path: `${path}.source`, status: "settled", value: source, evidence: [] },
      ];
    });
  });
}

type Issue = CaseAnswers["issues"][number];

function agreementIssues(agreement: ProposalReader): Issue[] {
  const facilities = agreement.keys("facility");
  const at = (reason: string, code: string, field: string): Issue[] =>
    agreement.asked(reason).map((key) => ({ code, path: `facilities[${facilities.indexOf(key)}].${field}` }));
  // The Suite keeps a date or its definition. A definition alone means the documents give no calendar date.
  const undated = (field: "utilisation" | "maturity"): boolean => facilities.some((key) =>
    agreement.field("facility", key, `${field}_definition`)?.settled !== undefined && agreement.field("facility", key, `${field}_date`)?.settled === undefined);
  const covenants = agreement.keys("covenant");
  const missing = agreement.asked("schedule_not_attached");
  return [
    ...(missing.some((key) => facilities.includes(key)) ? [{ code: "MISSING_SCHEDULE_REFERENCE", path: "repayment_profile.schedule_reference" }] : []),
    ...(missing.some((key) => covenants.includes(key)) ? [{ code: "MISSING_SCHEDULE_REFERENCE", path: "financial_covenants.definition_reference" }] : []),
    ...agreement.asked("threshold_not_stated").map((key) => ({ code: "UNQUANTIFIED_COVENANT_THRESHOLD", path: `financial_covenants.${chosen(METRICS)(key)}.threshold` })),
    ...at("words_figures_differ", "WORDS_FIGURES_MISMATCH", "amount"),
    ...at("currency_not_stated", "MISSING_CURRENCY", "currency"),
    ...(undated("utilisation") ? [{ code: "UNDEFINED_UTILISATION_DATE", path: "utilisation_and_maturity.utilisation_date" }] : []),
    ...(undated("maturity") ? [{ code: "RELATIVE_MATURITY_ONLY", path: "utilisation_and_maturity.maturity_date" }] : []),
  ];
}

const letterIssues = (letter: ProposalReader, position: number): Issue[] => [
  ...(letter.asked("letter_before_agreement").length ? [{ code: "AMENDMENT_PRECEDES_AGREEMENT", path: `amendments[${position}].amendment_date` }] : []),
  ...(letter.asked("clause_of_another_covenant").length ? [{ code: "AMBIGUOUS_CLAUSE_REFERENCE", path: `amendments[${position}].clauses_affected` }] : []),
];

export class SuiteExtractor implements FacilityExtractor {
  private readonly rules = new ExtractionRegistry();
  private readonly installed: InstalledBlueprints;
  private readonly calculators: SuiteCalculators;

  constructor(deps: SuiteExtractorDependencies) {
    const allowed = new Set(deps.allowedBlueprints);
    this.installed = { blueprint: (id) => blueprintMembers(deps.release, id), mayPropose: (id) => allowed.has(id) };
    this.calculators = deps.calculators;
    const registered = registerContexts(this.rules, [...deps.contexts]);
    if (!registered.ok) throw new Error(`Suite extraction could not be registered: ${registered.error.code}`);
  }

  public async extract({ documents, days }: ExtractionQuestion): Promise<CaseAnswers> {
    const readers: { kind: string; reader: ProposalReader }[] = [];
    const read = await Promise.all(documents.map(async (source) => {
      const document = await readPdfText(source);
      return { document, kind: suggestDocumentKinds(this.rules, this.installed, document)[0]?.kind };
    }));
    let known: KnownRecord[] | undefined;
    // A letter changes an agreement, so the agreement is read first whatever the file order.
    for (const { document, kind } of read.sort((a, b) => Number(a.kind !== "facility_agreement") - Number(b.kind !== "facility_agreement"))) {
      if (!kind) continue;
      const reader = new ProposalReader(document, proposeTerms(this.rules, this.installed, document, kind, known && { record: "agreement", known }));
      if (kind === "facility_agreement") known = reader.saved();
      readers.push({ kind, reader });
    }
    const of = (kind: string): ProposalReader[] => readers.filter((row) => row.kind === kind).map((row) => row.reader);
    const kinds = readers.map(({ kind, reader }): Answer =>
      ({ path: `documents.${reader.filename}.kind`, status: "settled", value: kind, evidence: [] }));
    return {
      answers: [
        ...kinds, ...of("facility_agreement").flatMap(agreementAnswers), ...of("amendment_letter").flatMap(amendmentAnswers),
        ...termAnswers(of("amendment_letter"), this.calculators),
        ...limitAnswers(of("facility_agreement"), of("amendment_letter"), days, this.calculators),
      ],
      issues: [...of("facility_agreement").flatMap(agreementIssues), ...of("amendment_letter").flatMap(letterIssues)],
    };
  }
}
