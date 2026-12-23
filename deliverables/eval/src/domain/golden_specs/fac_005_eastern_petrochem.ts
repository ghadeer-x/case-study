/**
 * @module
 * Defines the FAC-005 golden facility spec for Eastern Province Petrochemical Services Ltd.
 */

import type { DocumentMeta, EvalCase } from "../model.js";
import type { GeneratedFacilityBundle } from "../document_spec.js";

export function buildFac005EasternPetrochem(): GeneratedFacilityBundle {
  const caseId = "FAC-005";
  const borrower = "Eastern Province Petrochemical Services Ltd.";
  const lender = "Gulf Crescent Corporate Bank";

  const doc1: DocumentMeta = { filename: "01_facility_agreement.pdf", role: "facility_agreement", pdf_mode: "native", document_date: "2025-02-22" };

  const evalCase: EvalCase = {
    case_id: caseId,
    title: "Eastern Province Petrochemical Services Ltd. (3 Tranches & Pricing Grid)",
    description:
      "Three-tranche facility with a multi-tier tabular Margin ratchet grid, a monetary Minimum Tangible Net Worth covenant in SAR, and zero amendments.",
    difficulty: "intermediate",
    tags: ["multi_tranche", "pricing_grid", "monetary_covenant", "no_amendment", "tables", "sar"],
    documents: [doc1],
    expected: {
      borrower,
      lender,
      agreement_date: "2025-02-22",
      facilities: [
        { name: "Facility A", facility_type: "term_loan", amount: 110_000_000, currency: "SAR" },
        { name: "Facility B", facility_type: "capex_facility", amount: 45_000_000, currency: "SAR" },
        { name: "Facility C", facility_type: "revolving_credit_facility", amount: 25_000_000, currency: "SAR" },
      ],
      interest: {
        benchmark: "3-month SAIBOR",
        margin_pct: 3.4,
        rate_type: "interest",
        facility_benchmarks: {},
        step_downs: [
          { condition: "Leverage less than 3.00:1 and >= 2.00:1", margin_pct: 3.05, metric: "Leverage", operator: "<", threshold: 3.0 },
          { condition: "Leverage less than 2.00:1", margin_pct: 2.75, metric: "Leverage", operator: "<", threshold: 2.0 },
        ],
      },
      utilisation_and_maturity: {
        utilisation_date: "2025-03-15",
        utilisation_definition: "Single drawing on 15 March 2025",
        maturity_date: "2031-03-15",
        maturity_definition: "72 months after the Utilisation Date, on 15 March 2031",
        tenor_months: 72,
        maturity_basis: "fixed_date",
        applies_to_facilities: ["Facility A"],
        unstated_facilities: ["Facility B", "Facility C"],
      },
      repayment_profile: {
        frequency: "quarterly",
        summary: "20 equal quarterly instalments following a 12-month grace period.",
        schedule_reference: null,
        schedule_provided: false,
        applies_to_facilities: ["Facility A"],
      },
      financial_covenants: [
        { metric: "Leverage", operator: "<=", threshold: 3.5, unit: "ratio", test_frequency: "quarterly", test_basis: "rolling 12 months", clause: "5(a)", definition_provided: false },
        { metric: "Interest Cover Ratio", operator: ">=", threshold: 3.0, unit: "ratio", test_frequency: "quarterly", test_basis: "rolling 12 months", clause: "5(b)", definition_provided: false },
        { metric: "Minimum Tangible Net Worth", operator: ">=", threshold: 150_000_000, unit: "SAR", test_frequency: "quarterly", test_basis: "point in time", clause: "5(c)", definition_provided: false },
      ],
      effective_covenants_snapshots: [
        {
          as_of_date: "2026-03-31",
          covenants: [
            { metric: "Leverage", operator: "<=", threshold: 3.5, unit: "ratio", source_document: doc1.filename, amendment_applied: false, is_temporary: false },
            { metric: "Interest Cover Ratio", operator: ">=", threshold: 3.0, unit: "ratio", source_document: doc1.filename, amendment_applied: false, is_temporary: false },
            { metric: "Minimum Tangible Net Worth", operator: ">=", threshold: 150_000_000, unit: "SAR", source_document: doc1.filename, amendment_applied: false, is_temporary: false },
          ],
        },
      ],
      collateral_and_security: [
        { security_type: "mortgage", description: "Jubail Industrial Complex (Parcel 19, Jubail 2)", ranking: "first-ranking" },
        { security_type: "account_pledge", description: "Collection Accounts", ranking: "first-ranking" },
        { security_type: "receivables_assignment", description: "Assignment of all EPC and Offtake Material Contracts", ranking: null },
      ],
      governing_law: "The laws of the Kingdom of Saudi Arabia",
      amendments: [],
      effective_overrides: {},
    },
    expected_evidence: {
      facilities: { document_filename: doc1.filename, supporting_text: "SAR 110,000,000", clause: "1" },
      "financial_covenants.Minimum Tangible Net Worth.threshold": {
        document_filename: doc1.filename,
        supporting_text: "Minimum Tangible Net Worth shall not be less than SAR 150,000,000",
        clause: "5(c)",
      },
    },
    expected_validation_issues: [],
    expected_review_flags: [],
    generator_seed: null,
  };

  return {
    evalCase,
    documents: [
      {
        meta: doc1,
        spec: {
          kicker: `Execution Version · ${caseId}`,
          title: "SYNDICATED CREDIT FACILITY AGREEMENT",
          metaLine: `Dated 22 February 2025 between ${borrower} (the "Borrower") and ${lender} (the "Lender" / "Facility Agent").`,
          headerLabel: `${caseId} | Facility Agreement | ${borrower}`,
          borrower,
          lender,
          sections: [
            {
              heading: "1. Facilities",
              table: {
                headers: ["Tranche", "Facility Type", "Commitment"],
                rows: [
                  ["Facility A", "Term Loan", "SAR 110,000,000"],
                  ["Facility B", "Capex Facility", "SAR 45,000,000"],
                  ["Facility C", "Revolving Credit Facility", "SAR 25,000,000"],
                ],
              },
            },
            { heading: "2. Utilisation", paragraphs: ["Facility A shall be drawn in a single drawing on 15 March 2025. Facility B is available for drawing during the 18-month Availability Period."] },
            {
              heading: "3. Interest & Margin Ratchet",
              paragraphs: ["Interest accrues at 3-month SAIBOR plus the applicable Margin. The initial Margin is 3.40% per annum, adjusted quarterly according to the Leverage Pricing Grid below:"],
              table: {
                headers: ["Leverage Ratio", "Applicable Margin (% p.a.)"],
                rows: [
                  ["Greater than or equal to 3.00:1", "3.40%"],
                  ["Less than 3.00:1 and greater than or equal to 2.00:1", "3.05%"],
                  ["Less than 2.00:1", "2.75%"],
                ],
              },
            },
            { heading: "4. Repayment", paragraphs: ["Facility A matures seventy-two (72) months after the Utilisation Date, on 15 March 2031, repayable in twenty (20) equal quarterly instalments following a twelve-month grace period."] },
            { heading: "5. Financial Covenants", paragraphs: ["The Borrower shall ensure that, tested quarterly on a rolling twelve-month basis (except paragraph (c), tested at each quarter-end): (a) Leverage shall not exceed 3.50:1; (b) Interest Cover Ratio shall not be less than 3.00:1; and (c) Minimum Tangible Net Worth shall not be less than SAR 150,000,000."] },
            { heading: "6. Security", paragraphs: ["First-ranking mortgage over the Jubail Industrial Complex (Parcel 19, Jubail 2), first-ranking pledge over the Collection Accounts, and an assignment of all EPC and Offtake Material Contracts."] },
            { heading: "7. Governing Law", paragraphs: ["The laws of the Kingdom of Saudi Arabia."] },
          ],
        },
      },
    ],
  };
}
