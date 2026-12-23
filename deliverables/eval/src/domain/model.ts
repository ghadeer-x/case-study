/**
 * @module
 * Pure domain types for Appendix B facility extraction, evidence, validation, review flags, and audit events.
 *
 * Rules:
 * - Zero external dependencies; Zod runtime parsing lives in `adapters/zod_schemas.ts`.
 * - Represent unstated dates and missing currencies as `null` rather than invented values (case_study.md Appendix B).
 */

export type CovenantOperator = "<=" | ">=" | "<" | ">" | "=";

export type DocRole =
  | "facility_agreement"
  | "amendment_letter"
  | "side_letter"
  | "schedule";

export type PdfMode = "native" | "scanned";

export type MaturityBasis =
  | "fixed_date"
  | "relative_to_utilisation"
  | "unspecified";

export type ValidationCode =
  | "WORDS_FIGURES_MISMATCH"
  | "AMENDMENT_PRECEDES_AGREEMENT"
  | "MATURITY_BEFORE_UTILISATION"
  | "MISSING_SCHEDULE_REFERENCE"
  | "UNDEFINED_UTILISATION_DATE"
  | "RELATIVE_MATURITY_ONLY"
  | "MISSING_CURRENCY"
  | "AMBIGUOUS_CLAUSE_REFERENCE"
  | "UNQUANTIFIED_COVENANT_THRESHOLD"
  | "DUPLICATE_OR_CONFLICTING_AMENDMENT"
  | "UNGROUNDED_EVIDENCE";

export interface EvidenceSpan {
  document_filename: string;
  supporting_text: string;
  page?: number | null;
  clause?: string | null;
  confidence?: number | null;
}

export interface FacilityTranche {
  name: string;
  facility_type: string;
  amount: number | null;
  currency: string | null;
  notes?: string | null;
}

export interface MarginStepDown {
  condition: string;
  margin_pct: number;
  metric?: string | null;
  operator?: CovenantOperator | null;
  threshold?: number | null;
}

export interface InterestTerms {
  benchmark: string;
  margin_pct: number;
  step_downs: MarginStepDown[];
  rate_type: "interest" | "profit_rate";
  facility_benchmarks: Record<string, string>;
}

export interface UtilisationMaturity {
  utilisation_date: string | null;
  utilisation_definition: string;
  maturity_date: string | null;
  maturity_definition: string;
  tenor_months?: number | null;
  maturity_basis: MaturityBasis;
  applies_to_facilities: string[];
  unstated_facilities: string[];
}

export interface RepaymentProfile {
  frequency: string;
  summary: string;
  schedule_reference?: string | null;
  schedule_provided: boolean;
  applies_to_facilities: string[];
}

export interface FinancialCovenant {
  metric: string;
  operator: CovenantOperator | null;
  threshold: number | null;
  unit: string;
  test_frequency: string;
  test_basis: string;
  clause?: string | null;
  definition_reference?: string | null;
  definition_provided: boolean;
}

export interface EffectiveCovenantState {
  metric: string;
  operator: CovenantOperator | null;
  threshold: number | null;
  unit: string;
  source_document: string;
  amendment_applied: boolean;
  is_temporary: boolean;
  effective_from?: string | null;
  effective_until?: string | null;
}

export interface EffectiveCovenantSnapshot {
  as_of_date: string;
  covenants: EffectiveCovenantState[];
}

export interface CollateralItem {
  security_type: string;
  description: string;
  ranking?: string | null;
}

export interface AmendmentChange {
  target_field: string;
  clause_referenced: string;
  previous_value?: unknown;
  new_value?: unknown;
  status: "effective" | "superseded" | "ambiguous_conflict";
}

export interface AmendmentRecord {
  document_filename: string;
  amendment_date: string;
  clauses_affected: string[];
  effective_from: string | null;
  effective_until: string | null;
  effective_test_dates: string[];
  is_temporary: boolean;
  summary: string;
  changes: AmendmentChange[];
}

export interface ValidationIssue {
  code: ValidationCode;
  field_path: string;
  severity: "error" | "warning";
  reason: string;
}

export interface ReviewFlag {
  field_path: string;
  reason_category:
    | "ambiguity"
    | "conflict"
    | "missing_schedule"
    | "validation_error"
    | "ocr_low_confidence"
    | "ungrounded_evidence";
  must_flag: boolean;
}

export interface DocumentMeta {
  filename: string;
  role: DocRole;
  pdf_mode: PdfMode;
  document_date: string;
  page_count?: number | null;
}

export interface FacilityExtractionRecord {
  borrower: string;
  lender: string;
  agreement_date: string;
  facilities: FacilityTranche[];
  interest: InterestTerms;
  utilisation_and_maturity: UtilisationMaturity;
  repayment_profile: RepaymentProfile;
  financial_covenants: FinancialCovenant[];
  effective_covenants_snapshots: EffectiveCovenantSnapshot[];
  collateral_and_security: CollateralItem[];
  governing_law: string;
  amendments: AmendmentRecord[];
  effective_overrides: Record<string, unknown>;
}

export interface PredictedFacilityRecord {
  case_id: string;
  record: FacilityExtractionRecord;
  evidence: Record<string, EvidenceSpan>;
  validation_issues: ValidationIssue[];
  review_flags: ReviewFlag[];
  metadata?: {
    run_id?: string;
    timestamp?: string;
    model?: string;
    latency_ms?: number;
  };
}

export interface EvalCase {
  case_id: string;
  title: string;
  description: string;
  difficulty: "baseline" | "intermediate" | "hard" | "adversarial";
  tags: string[];
  documents: DocumentMeta[];
  expected: FacilityExtractionRecord;
  expected_evidence: Record<string, EvidenceSpan>;
  expected_validation_issues: ValidationIssue[];
  expected_review_flags: ReviewFlag[];
  generator_seed?: number | null;
}

export interface AuditEvent {
  event_id: string;
  facility_id: string;
  event_type:
    | "document_ingested"
    | "extraction_completed"
    | "validation_completed"
    | "routed_to_review"
    | "review_accepted"
    | "review_corrected"
    | "amendment_applied";
  actor: string;
  timestamp: string;
  field_path?: string | null;
  before?: unknown;
  after?: unknown;
  reason: string;
  evidence?: EvidenceSpan | null;
}
