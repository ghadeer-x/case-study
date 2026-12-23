/**
 * @module
 * Zod runtime validation schemas for Appendix B evaluation corpus JSON payloads.
 * Lives in `adapters/` so `domain/` stays free of external validation libraries.
 */

import { z } from "zod";
import type { AuditEvent, EvalCase, PredictedFacilityRecord } from "../domain/model.js";

export const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Must be an ISO YYYY-MM-DD date");

export const CovenantOperatorSchema = z.enum(["<=", ">=", "<", ">", "="]);

export const DocRoleSchema = z.enum([
  "facility_agreement",
  "amendment_letter",
  "side_letter",
  "schedule",
]);

export const PdfModeSchema = z.enum(["native", "scanned"]);

export const MaturityBasisSchema = z.enum([
  "fixed_date",
  "relative_to_utilisation",
  "unspecified",
]);

export const ValidationCodeSchema = z.enum([
  "WORDS_FIGURES_MISMATCH",
  "AMENDMENT_PRECEDES_AGREEMENT",
  "MATURITY_BEFORE_UTILISATION",
  "MISSING_SCHEDULE_REFERENCE",
  "UNDEFINED_UTILISATION_DATE",
  "RELATIVE_MATURITY_ONLY",
  "MISSING_CURRENCY",
  "AMBIGUOUS_CLAUSE_REFERENCE",
  "UNQUANTIFIED_COVENANT_THRESHOLD",
  "DUPLICATE_OR_CONFLICTING_AMENDMENT",
  "UNGROUNDED_EVIDENCE",
]);

export const EvidenceSpanSchema = z.object({
  document_filename: z.string().min(1),
  supporting_text: z.string().min(1),
  page: z.number().int().positive().nullable().optional(),
  clause: z.string().nullable().optional(),
  confidence: z.number().min(0).max(1).nullable().optional(),
});

export const FacilityTrancheSchema = z.object({
  name: z.string().min(1),
  facility_type: z.string().min(1),
  amount: z.number().nullable(),
  currency: z.string().length(3).nullable(),
  notes: z.string().nullable().optional(),
});

export const MarginStepDownSchema = z.object({
  condition: z.string().min(1),
  margin_pct: z.number(),
  metric: z.string().nullable().optional(),
  operator: CovenantOperatorSchema.nullable().optional(),
  threshold: z.number().nullable().optional(),
});

export const InterestTermsSchema = z.object({
  benchmark: z.string().min(1),
  margin_pct: z.number(),
  step_downs: z.array(MarginStepDownSchema).default([]),
  rate_type: z.enum(["interest", "profit_rate"]).default("interest"),
  facility_benchmarks: z.record(z.string(), z.string()).default({}),
});

export const UtilisationMaturitySchema = z.object({
  utilisation_date: IsoDateSchema.nullable(),
  utilisation_definition: z.string(),
  maturity_date: IsoDateSchema.nullable(),
  maturity_definition: z.string(),
  tenor_months: z.number().int().positive().nullable().optional(),
  maturity_basis: MaturityBasisSchema.default("fixed_date"),
  applies_to_facilities: z.array(z.string()).default([]),
  unstated_facilities: z.array(z.string()).default([]),
});

export const RepaymentProfileSchema = z.object({
  frequency: z.string().min(1),
  summary: z.string(),
  schedule_reference: z.string().nullable().optional(),
  schedule_provided: z.boolean().default(false),
  applies_to_facilities: z.array(z.string()).default([]),
});

export const FinancialCovenantSchema = z.object({
  metric: z.string().min(1),
  operator: CovenantOperatorSchema.nullable(),
  threshold: z.number().nullable(),
  unit: z.string().min(1),
  test_frequency: z.string().min(1),
  test_basis: z.string().min(1),
  clause: z.string().nullable().optional(),
  definition_reference: z.string().nullable().optional(),
  definition_provided: z.boolean().default(false),
});

export const EffectiveCovenantStateSchema = z.object({
  metric: z.string().min(1),
  operator: CovenantOperatorSchema.nullable(),
  threshold: z.number().nullable(),
  unit: z.string().min(1),
  source_document: z.string().min(1),
  amendment_applied: z.boolean().default(false),
  is_temporary: z.boolean().default(false),
  effective_from: IsoDateSchema.nullable().optional(),
  effective_until: IsoDateSchema.nullable().optional(),
});

export const EffectiveCovenantSnapshotSchema = z.object({
  as_of_date: IsoDateSchema,
  covenants: z.array(EffectiveCovenantStateSchema),
});

export const CollateralItemSchema = z.object({
  security_type: z.string().min(1),
  description: z.string().min(1),
  ranking: z.string().nullable().optional(),
});

export const AmendmentChangeSchema = z.object({
  target_field: z.string().min(1),
  clause_referenced: z.string().min(1),
  previous_value: z.unknown().nullable().optional(),
  new_value: z.unknown().nullable().optional(),
  status: z.enum(["effective", "superseded", "ambiguous_conflict"]).default("effective"),
});

export const AmendmentRecordSchema = z.object({
  document_filename: z.string().min(1),
  amendment_date: IsoDateSchema,
  clauses_affected: z.array(z.string()),
  effective_from: IsoDateSchema.nullable(),
  effective_until: IsoDateSchema.nullable(),
  effective_test_dates: z.array(IsoDateSchema).default([]),
  is_temporary: z.boolean().default(false),
  summary: z.string().default(""),
  changes: z.array(AmendmentChangeSchema).default([]),
});

export const ValidationIssueSchema = z.object({
  code: ValidationCodeSchema,
  field_path: z.string().min(1),
  severity: z.enum(["error", "warning"]),
  reason: z.string().min(1),
});

export const ReviewFlagSchema = z.object({
  field_path: z.string().min(1),
  reason_category: z.enum([
    "ambiguity",
    "conflict",
    "missing_schedule",
    "validation_error",
    "ocr_low_confidence",
    "ungrounded_evidence",
  ]),
  must_flag: z.boolean().default(true),
});

export const DocumentMetaSchema = z.object({
  filename: z.string().min(1),
  role: DocRoleSchema,
  pdf_mode: PdfModeSchema.default("native"),
  document_date: IsoDateSchema,
  page_count: z.number().int().positive().nullable().optional(),
});

export const FacilityExtractionRecordSchema = z.object({
  borrower: z.string().min(1),
  lender: z.string().min(1),
  agreement_date: IsoDateSchema,
  facilities: z.array(FacilityTrancheSchema).min(1),
  interest: InterestTermsSchema,
  utilisation_and_maturity: UtilisationMaturitySchema,
  repayment_profile: RepaymentProfileSchema,
  financial_covenants: z.array(FinancialCovenantSchema),
  effective_covenants_snapshots: z.array(EffectiveCovenantSnapshotSchema).default([]),
  collateral_and_security: z.array(CollateralItemSchema).default([]),
  governing_law: z.string().min(1),
  amendments: z.array(AmendmentRecordSchema).default([]),
  effective_overrides: z.record(z.string(), z.unknown()).default({}),
});

export const PredictedFacilityRecordSchema: z.ZodType<PredictedFacilityRecord, z.ZodTypeDef, unknown> = z.object({
  case_id: z.string().min(1),
  record: FacilityExtractionRecordSchema,
  evidence: z.record(z.string(), EvidenceSpanSchema).default({}),
  validation_issues: z.array(ValidationIssueSchema).default([]),
  review_flags: z.array(ReviewFlagSchema).default([]),
  metadata: z
    .object({
      run_id: z.string().optional(),
      timestamp: z.string().optional(),
      model: z.string().optional(),
      latency_ms: z.number().optional(),
    })
    .optional(),
});

export const EvalCaseSchema: z.ZodType<EvalCase, z.ZodTypeDef, unknown> = z.object({
  case_id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  difficulty: z.enum(["baseline", "intermediate", "hard", "adversarial"]),
  tags: z.array(z.string()).default([]),
  documents: z.array(DocumentMetaSchema).min(1),
  expected: FacilityExtractionRecordSchema,
  expected_evidence: z.record(z.string(), EvidenceSpanSchema).default({}),
  expected_validation_issues: z.array(ValidationIssueSchema).default([]),
  expected_review_flags: z.array(ReviewFlagSchema).default([]),
  generator_seed: z.number().int().nullable().optional(),
});

export const AuditEventSchema: z.ZodType<AuditEvent, z.ZodTypeDef, unknown> = z.object({
  event_id: z.string().min(1),
  facility_id: z.string().min(1),
  event_type: z.enum([
    "document_ingested",
    "extraction_completed",
    "validation_completed",
    "routed_to_review",
    "review_accepted",
    "review_corrected",
    "amendment_applied",
  ]),
  actor: z.string().min(1),
  timestamp: z.string().datetime(),
  field_path: z.string().nullable().optional(),
  before: z.unknown().nullable().optional(),
  after: z.unknown().nullable().optional(),
  reason: z.string().min(1),
  evidence: EvidenceSpanSchema.nullable().optional(),
});
