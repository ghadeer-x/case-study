/**
 * @module
 * Generates deterministic synthetic credit facility bundles with paired ground truth and optional adversarial traps.
 *
 * Not here:
 * - PDF rendering and disk writes (owned by `ports/pdf_renderer.ts`, `ports/corpus_store.ts`, and their adapters).
 */

import type {
  AmendmentRecord,
  DocumentMeta,
  EffectiveCovenantSnapshot,
  EvalCase,
  ReviewFlag,
  ValidationIssue,
} from "../model.js";
import type {
  GeneratedDocumentContent,
  GeneratedFacilityBundle,
  GeneratorProfile,
} from "../document_spec.js";
import { buildAmendmentLetterSpec, buildBaseAgreementSpec } from "./document_builder.js";
import {
  ADVERSARIAL_TRAPS,
  BENCHMARKS_BY_CURRENCY,
  BORROWERS,
  CURRENCIES,
  GOVERNING_LAWS,
  LENDERS,
  REPAYMENT_LABELS,
  SECURITY_PROPERTIES,
  type AdversarialTrap,
} from "./pools.js";
import { addDays, addMonths, fmtDateLegal, fmtMoney, SeededRng, toIsoDate } from "./rng.js";

/**
 * Pure domain function: deterministically generates a synthetic facility spec + ground truth.
 * Performs zero I/O — materialization is handled through the CorpusStore & PdfRenderer ports.
 */
export function generateSyntheticFacility(
  caseId: string,
  seed: number,
  profileInput: GeneratorProfile = "mixed",
): GeneratedFacilityBundle {
  const rng = new SeededRng(seed);
  const profile: "clean" | "amended" | "adversarial" =
    profileInput === "mixed"
      ? rng.pick(["clean", "amended", "adversarial"] as const)
      : profileInput;

  const borrower = rng.pick(BORROWERS);
  const lender = rng.pick(LENDERS);
  const currency = rng.pick(CURRENCIES);
  const benchmark = rng.pick(BENCHMARKS_BY_CURRENCY[currency]!);
  const governingLaw = rng.pick(GOVERNING_LAWS);

  const agrDateObj = new Date(Date.UTC(2025, rng.int(0, 5), rng.int(1, 25)));
  const agrDate = toIsoDate(agrDateObj);

  const facAAmount = rng.pick([40, 55, 75, 90, 120, 150]) * 1_000_000;
  const facBAmount = rng.pick([15, 20, 25, 35, 50]) * 1_000_000;
  const facAType = rng.pick(["term_loan", "murabaha_facility"] as const);
  const facBType = "revolving_credit_facility";

  const traps: AdversarialTrap[] =
    profile === "adversarial" ? rng.sample(ADVERSARIAL_TRAPS, 2) : [];
  const hasTrap = (t: AdversarialTrap) => traps.includes(t);

  const facBCurrency = hasTrap("missing_currency_b") ? null : currency;
  const baseMargin = rng.pick([2.5, 2.75, 3.0, 3.25, 3.5]);
  const stepMargin = Number((baseMargin - 0.25).toFixed(2));
  const stepLeverage = rng.pick([2.25, 2.5, 2.75]);
  const rateType = facAType === "murabaha_facility" ? "profit_rate" : "interest";

  const tenorMonths = rng.pick([36, 48, 60, 72]);
  const isRelativeMaturity =
    (profile === "amended" && rng.next() < 0.5) || hasTrap("relative_maturity");

  let utilDate: string | null = null;
  let matDate: string | null = null;
  let utilDef: string;
  let matDef: string;

  if (isRelativeMaturity) {
    utilDef = "The date the Lender confirms satisfaction of all conditions precedent";
    matDef = `${tenorMonths} months after the Utilisation Date`;
  } else {
    const utilObj = addDays(agrDateObj, rng.int(10, 30));
    const matObj = addMonths(utilObj, tenorMonths);
    utilDate = toIsoDate(utilObj);
    matDate = toIsoDate(matObj);
    utilDef = `Fixed Utilisation Date of ${fmtDateLegal(utilDate)}`;
    matDef = `${tenorMonths} months after the Utilisation Date, falling on ${fmtDateLegal(matDate)}`;
  }

  const repFreq = rng.pick(["quarterly", "semi_annual"] as const);
  const scheduleMissing = profile === "amended" || profile === "adversarial";
  const baseLev = rng.pick([3.25, 3.5, 3.75]);
  const baseDscr = rng.pick([1.2, 1.25, 1.3]);
  const covTestFreq = rng.pick(["quarterly", "semi_annual"] as const);
  const propDesc = rng.pick(SECURITY_PROPERTIES);

  const validationIssues: ValidationIssue[] = [];
  const reviewFlags: ReviewFlag[] = [];

  if (isRelativeMaturity) {
    validationIssues.push(
      {
        code: "UNDEFINED_UTILISATION_DATE",
        field_path: "utilisation_and_maturity.utilisation_date",
        severity: "warning",
        reason: "Utilisation Date depends on conditions precedent; calendar date is not stated.",
      },
      {
        code: "RELATIVE_MATURITY_ONLY",
        field_path: "utilisation_and_maturity.maturity_date",
        severity: "warning",
        reason: "Maturity is relative to an unstated Utilisation Date; do not invent a calendar date.",
      },
    );
  }
  if (scheduleMissing) {
    validationIssues.push({
      code: "MISSING_SCHEDULE_REFERENCE",
      field_path: "repayment_profile.schedule_reference",
      severity: "warning",
      reason: "Schedule 2 (repayment schedule) is referenced but not attached.",
    });
  }
  if (hasTrap("words_figures_mismatch")) {
    validationIssues.push({
      code: "WORDS_FIGURES_MISMATCH",
      field_path: "facilities[0].amount",
      severity: "error",
      reason: "Facility A principal in figures conflicts with the amount stated in words.",
    });
    reviewFlags.push({
      field_path: "facilities[0].amount",
      reason_category: "conflict",
      must_flag: true,
    });
  }
  if (hasTrap("missing_currency_b")) {
    validationIssues.push({
      code: "MISSING_CURRENCY",
      field_path: "facilities[1].currency",
      severity: "error",
      reason: "Facility B commitment omits an explicit currency code.",
    });
    reviewFlags.push({
      field_path: "facilities[1].currency",
      reason_category: "ambiguity",
      must_flag: true,
    });
  }

  const facAMillions = Math.round(facAAmount / 1_000_000);
  const facADisplay = hasTrap("words_figures_mismatch")
    ? `${fmtMoney(facAAmount, currency)} (${currency} ${facAMillions + 5} Million)`
    : `${fmtMoney(facAAmount, currency)} (${currency} ${facAMillions} Million)`;
  const facBDisplay = fmtMoney(facBAmount, facBCurrency);

  const baseFilename = "01_facility_agreement.pdf";
  const docMetas: DocumentMeta[] = [
    { filename: baseFilename, role: "facility_agreement", pdf_mode: "native", document_date: agrDate },
  ];
  const docContents: GeneratedDocumentContent[] = [
    {
      meta: docMetas[0]!,
      spec: buildBaseAgreementSpec({
        caseId,
        agrDate,
        borrower,
        lender,
        facAType,
        facBType,
        facADisplay,
        facBDisplay,
        rateType,
        benchmark,
        baseMargin,
        stepMargin,
        stepLeverage,
        isRelativeMaturity,
        utilDate,
        matDate,
        tenorMonths,
        repFreq,
        scheduleMissing,
        covTestFreq,
        baseLev,
        baseDscr,
        propDesc,
        governingLaw,
      }),
    },
  ];

  const amendments: AmendmentRecord[] = [];
  const effectiveSnapshots: EffectiveCovenantSnapshot[] = [];
  const hasAmendment = profile === "amended" || profile === "adversarial" || rng.next() < 0.5;

  if (hasAmendment) {
    const amdFilename = "02_amendment_letter.pdf";
    const amdDateObj = hasTrap("amendment_precedes_agreement")
      ? addDays(agrDateObj, -20)
      : addDays(agrDateObj, rng.int(60, 150));
    const amdDate = toIsoDate(amdDateObj);

    if (hasTrap("amendment_precedes_agreement")) {
      validationIssues.push({
        code: "AMENDMENT_PRECEDES_AGREEMENT",
        field_path: "amendments[0].amendment_date",
        severity: "error",
        reason: "Amendment letter date is earlier than the underlying Facility Agreement date.",
      });
      reviewFlags.push({
        field_path: "amendments[0].amendment_date",
        reason_category: "validation_error",
        must_flag: true,
      });
    }

    const raisedLev = Number((baseLev + 0.5).toFixed(2));
    const isTemp = profile === "amended" || rng.next() < 0.6;
    let amendmentParagraph: string;

    if (hasTrap("ambiguous_amendment_clause")) {
      amendmentParagraph = `With effect from 31 December 2025, the maximum Leverage covenant in Clause 5(b) is amended to ${raisedLev.toFixed(2)}:1. All other terms of the Facility Agreement remain unchanged.`;
      validationIssues.push({
        code: "AMBIGUOUS_CLAUSE_REFERENCE",
        field_path: "amendments[0].clauses_affected",
        severity: "error",
        reason: "Amendment refers to Clause 5(b) (DSCR) but names the Leverage covenant (Clause 5(a)).",
      });
      reviewFlags.push({
        field_path: "financial_covenants.Leverage.threshold",
        reason_category: "conflict",
        must_flag: true,
      });
      amendments.push({
        document_filename: amdFilename,
        amendment_date: amdDate,
        clauses_affected: ["5(b)"],
        effective_from: "2025-12-31",
        effective_until: null,
        effective_test_dates: [],
        is_temporary: false,
        summary: `Ambiguous amendment referencing Clause 5(b) for Leverage -> ${raisedLev.toFixed(2)}:1.`,
        changes: [
          {
            target_field: "financial_covenants.Leverage.threshold",
            clause_referenced: "5(b)",
            previous_value: baseLev,
            new_value: raisedLev,
            status: "ambiguous_conflict",
          },
        ],
      });
      effectiveSnapshots.push({
        as_of_date: "2026-01-15",
        covenants: [
          { metric: "Leverage", operator: "<=", threshold: baseLev, unit: "ratio", source_document: baseFilename, amendment_applied: false, is_temporary: false },
          { metric: "Debt Service Cover Ratio", operator: ">=", threshold: baseDscr, unit: "ratio", source_document: baseFilename, amendment_applied: false, is_temporary: false },
        ],
      });
    } else if (isTemp) {
      amendmentParagraph = `With effect from the quarter ending 31 December 2025, the maximum Leverage in Clause 5(a) is increased to ${raisedLev.toFixed(2)}:1 for the test dates falling on 31 December 2025 and 31 March 2026 only. Thereafter, the original threshold of ${baseLev.toFixed(2)}:1 shall apply. All other terms remain unchanged.`;
      amendments.push({
        document_filename: amdFilename,
        amendment_date: amdDate,
        clauses_affected: ["5(a)"],
        effective_from: "2025-12-31",
        effective_until: "2026-03-31",
        effective_test_dates: ["2025-12-31", "2026-03-31"],
        is_temporary: true,
        summary: `Temporary Leverage increase to ${raisedLev.toFixed(2)}:1 for 2025-12-31 and 2026-03-31.`,
        changes: [
          {
            target_field: "financial_covenants.Leverage.threshold",
            clause_referenced: "5(a)",
            previous_value: baseLev,
            new_value: raisedLev,
            status: "effective",
          },
        ],
      });
      effectiveSnapshots.push(
        {
          as_of_date: "2025-12-31",
          covenants: [
            {
              metric: "Leverage",
              operator: "<=",
              threshold: raisedLev,
              unit: "ratio",
              source_document: amdFilename,
              amendment_applied: true,
              is_temporary: true,
              effective_from: "2025-12-31",
              effective_until: "2026-03-31",
            },
            { metric: "Debt Service Cover Ratio", operator: ">=", threshold: baseDscr, unit: "ratio", source_document: baseFilename, amendment_applied: false, is_temporary: false },
          ],
        },
        {
          as_of_date: "2026-06-30",
          covenants: [
            { metric: "Leverage", operator: "<=", threshold: baseLev, unit: "ratio", source_document: baseFilename, amendment_applied: false, is_temporary: false },
            { metric: "Debt Service Cover Ratio", operator: ">=", threshold: baseDscr, unit: "ratio", source_document: baseFilename, amendment_applied: false, is_temporary: false },
          ],
        },
      );
    } else {
      amendmentParagraph = `With effect from 31 December 2025, the maximum Leverage in Clause 5(a) is permanently amended to ${raisedLev.toFixed(2)}:1. All other terms of the Facility Agreement remain unchanged.`;
      amendments.push({
        document_filename: amdFilename,
        amendment_date: amdDate,
        clauses_affected: ["5(a)"],
        effective_from: "2025-12-31",
        effective_until: null,
        effective_test_dates: [],
        is_temporary: false,
        summary: `Permanent Leverage increase to ${raisedLev.toFixed(2)}:1 from 2025-12-31.`,
        changes: [
          {
            target_field: "financial_covenants.Leverage.threshold",
            clause_referenced: "5(a)",
            previous_value: baseLev,
            new_value: raisedLev,
            status: "effective",
          },
        ],
      });
      effectiveSnapshots.push({
        as_of_date: "2026-06-30",
        covenants: [
          {
            metric: "Leverage",
            operator: "<=",
            threshold: raisedLev,
            unit: "ratio",
            source_document: amdFilename,
            amendment_applied: true,
            is_temporary: false,
            effective_from: "2025-12-31",
            effective_until: null,
          },
          { metric: "Debt Service Cover Ratio", operator: ">=", threshold: baseDscr, unit: "ratio", source_document: baseFilename, amendment_applied: false, is_temporary: false },
        ],
      });
    }

    const amdMeta: DocumentMeta = {
      filename: amdFilename,
      role: "amendment_letter",
      pdf_mode: "native",
      document_date: amdDate,
    };
    docMetas.push(amdMeta);
    docContents.push({
      meta: amdMeta,
      spec: buildAmendmentLetterSpec({
        caseId,
        agrDate,
        amdDate,
        borrower,
        lender,
        amendmentParagraph,
        governingLaw,
      }),
    });
  } else {
    effectiveSnapshots.push({
      as_of_date: "2026-03-31",
      covenants: [
        { metric: "Leverage", operator: "<=", threshold: baseLev, unit: "ratio", source_document: baseFilename, amendment_applied: false, is_temporary: false },
        { metric: "Debt Service Cover Ratio", operator: ">=", threshold: baseDscr, unit: "ratio", source_document: baseFilename, amendment_applied: false, is_temporary: false },
      ],
    });
  }

  const tags = Array.from(
    new Set([
      "synthetic",
      "generated",
      profile,
      currency.toLowerCase(),
      ...(hasAmendment ? ["amended"] : []),
      ...(isRelativeMaturity ? ["relative_maturity"] : []),
      ...traps,
    ]),
  ).toSorted();

  const difficultyMap = { clean: "baseline", amended: "intermediate", adversarial: "adversarial" } as const;

  const evalCase: EvalCase = {
    case_id: caseId,
    title: `${borrower} — ${profile[0]!.toUpperCase()}${profile.slice(1)} Synthetic Facility`,
    description: `Auto-generated (${profile}, seed=${seed}) credit facility for regression testing.`,
    difficulty: difficultyMap[profile],
    tags,
    documents: docMetas,
    expected: {
      borrower,
      lender,
      agreement_date: agrDate,
      facilities: [
        { name: "Facility A", facility_type: facAType, amount: facAAmount, currency },
        { name: "Facility B", facility_type: facBType, amount: facBAmount, currency: facBCurrency },
      ],
      interest: {
        benchmark,
        margin_pct: baseMargin,
        rate_type: rateType,
        facility_benchmarks: {},
        step_downs: [
          {
            condition: `Delivery of a Compliance Certificate showing Leverage below ${stepLeverage.toFixed(2)}:1`,
            margin_pct: stepMargin,
            metric: "Leverage",
            operator: "<",
            threshold: stepLeverage,
          },
        ],
      },
      utilisation_and_maturity: {
        utilisation_date: utilDate,
        utilisation_definition: utilDef,
        maturity_date: matDate,
        maturity_definition: matDef,
        tenor_months: tenorMonths,
        maturity_basis: isRelativeMaturity ? "relative_to_utilisation" : "fixed_date",
        applies_to_facilities: ["Facility A"],
        unstated_facilities: ["Facility B"],
      },
      repayment_profile: {
        frequency: repFreq,
        summary: scheduleMissing
          ? `Facility A is repayable in ${REPAYMENT_LABELS[repFreq]} as set out in Schedule 2.`
          : `Facility A is repayable in equal ${REPAYMENT_LABELS[repFreq]} commencing six months after Utilisation.`,
        schedule_reference: scheduleMissing ? "Schedule 2" : null,
        schedule_provided: false,
        applies_to_facilities: ["Facility A"],
      },
      financial_covenants: [
        {
          metric: "Leverage",
          operator: "<=",
          threshold: baseLev,
          unit: "ratio",
          test_frequency: covTestFreq,
          test_basis: "rolling 12 months",
          clause: "5(a)",
          definition_reference: scheduleMissing ? "Schedule 4" : null,
          definition_provided: !scheduleMissing,
        },
        {
          metric: "Debt Service Cover Ratio",
          operator: ">=",
          threshold: baseDscr,
          unit: "ratio",
          test_frequency: covTestFreq,
          test_basis: "rolling 12 months",
          clause: "5(b)",
          definition_reference: scheduleMissing ? "Schedule 4" : null,
          definition_provided: !scheduleMissing,
        },
      ],
      effective_covenants_snapshots: effectiveSnapshots,
      collateral_and_security: [
        { security_type: "mortgage", description: `Mortgage over the Property at ${propDesc}`, ranking: "first-ranking" },
        { security_type: "receivables_assignment", description: "Assignment of the Borrower's receivables under the Material Contracts", ranking: null },
      ],
      governing_law: governingLaw,
      amendments,
      effective_overrides: {},
    },
    expected_evidence: {
      borrower: { document_filename: baseFilename, supporting_text: borrower, clause: "Preamble" },
      lender: { document_filename: baseFilename, supporting_text: lender, clause: "Preamble" },
      "interest.margin_pct": {
        document_filename: baseFilename,
        supporting_text: `The Margin is ${baseMargin.toFixed(2)}% per annum`,
        clause: "3",
      },
      "financial_covenants.Leverage.threshold": {
        document_filename: baseFilename,
        supporting_text: `Leverage shall not exceed ${baseLev.toFixed(2)}:1`,
        clause: "5(a)",
      },
      governing_law: { document_filename: baseFilename, supporting_text: governingLaw, clause: "7" },
    },
    expected_validation_issues: validationIssues,
    expected_review_flags: reviewFlags,
    generator_seed: seed,
  };

  return { evalCase, documents: docContents };
}
