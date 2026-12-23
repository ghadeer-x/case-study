/**
 * @module
 * Builds pure legal document specifications for generated facility agreements and amendment letters.
 */

import type { LegalDocumentSpec } from "../document_spec.js";
import { FACILITY_TYPE_LABELS, REPAYMENT_LABELS } from "./pools.js";
import { fmtDateLegal } from "./rng.js";

export interface BaseAgreementTemplateInput {
  caseId: string;
  agrDate: string;
  borrower: string;
  lender: string;
  facAType: string;
  facBType: string;
  facADisplay: string;
  facBDisplay: string;
  rateType: "interest" | "profit_rate";
  benchmark: string;
  baseMargin: number;
  stepMargin: number;
  stepLeverage: number;
  isRelativeMaturity: boolean;
  utilDate: string | null;
  matDate: string | null;
  tenorMonths: number;
  repFreq: string;
  scheduleMissing: boolean;
  covTestFreq: string;
  baseLev: number;
  baseDscr: number;
  propDesc: string;
  governingLaw: string;
}

export interface AmendmentTemplateInput {
  caseId: string;
  agrDate: string;
  amdDate: string;
  borrower: string;
  lender: string;
  amendmentParagraph: string;
  governingLaw: string;
}

export function buildBaseAgreementSpec(input: BaseAgreementTemplateInput): LegalDocumentSpec {
  const rateHeading = input.rateType === "profit_rate" ? "3. Profit Rate" : "3. Interest";
  const rateVerb = input.rateType === "profit_rate" ? "Profit accrues" : "Interest accrues";

  const utilClause = input.isRelativeMaturity
    ? "Facility A shall be drawn in a single amount on the Utilisation Date, being the date the Lender confirms satisfaction of all conditions precedent."
    : `Facility A shall be drawn in a single amount on the Utilisation Date, scheduled for ${fmtDateLegal(input.utilDate!)}.`;

  const repaymentTail = input.scheduleMissing
    ? `${REPAYMENT_LABELS[input.repFreq]} as set out in Schedule 2.`
    : `equal ${REPAYMENT_LABELS[input.repFreq]} commencing six months after Utilisation.`;

  const matClause = input.isRelativeMaturity
    ? `Facility A matures ${input.tenorMonths} months after the Utilisation Date and is repayable in ${repaymentTail}`
    : `Facility A matures ${input.tenorMonths} months after the Utilisation Date, falling on ${fmtDateLegal(input.matDate!)}, and is repayable in ${repaymentTail}`;

  const covDefText = input.scheduleMissing
    ? '"Leverage" and "Debt Service Cover Ratio" have the meanings given in Schedule 4.'
    : '"Leverage" means Consolidated Total Net Debt divided by Consolidated EBITDA; "Debt Service Cover Ratio" means Cash Flow Available for Debt Service divided by Total Debt Service.';

  return {
    kicker: `Execution Version · Synthetic Facility ${input.caseId}`,
    title: "FACILITY AGREEMENT",
    metaLine: `Dated ${fmtDateLegal(input.agrDate)} between ${input.borrower} (the "Borrower") and ${input.lender} (the "Lender").`,
    headerLabel: `${input.caseId} | Facility Agreement | ${input.borrower}`,
    borrower: input.borrower,
    lender: input.lender,
    sections: [
      {
        heading: "Summary of Facilities",
        table: {
          headers: ["Tranche", "Type", "Commitment"],
          rows: [
            ["Facility A", FACILITY_TYPE_LABELS[input.facAType]!, input.facADisplay],
            ["Facility B", FACILITY_TYPE_LABELS[input.facBType]!, input.facBDisplay],
          ],
        },
      },
      {
        heading: "1. Facilities",
        paragraphs: [
          `(a) Facility A: a ${FACILITY_TYPE_LABELS[input.facAType]} of ${input.facADisplay}. (b) Facility B: a ${FACILITY_TYPE_LABELS[input.facBType]} of ${input.facBDisplay}.`,
        ],
      },
      { heading: "2. Utilisation", paragraphs: [utilClause] },
      {
        heading: rateHeading,
        paragraphs: [
          `${rateVerb} at ${input.benchmark} plus the Margin. The Margin is ${input.baseMargin.toFixed(2)}% per annum, reducing to ${input.stepMargin.toFixed(2)}% per annum for any Interest Period commencing after delivery of a Compliance Certificate showing Leverage below ${input.stepLeverage.toFixed(2)}:1.`,
        ],
      },
      { heading: "4. Repayment", paragraphs: [matClause] },
      {
        heading: "5. Financial Covenants",
        paragraphs: [
          `The Borrower shall ensure that, tested ${input.covTestFreq.replace("_", "-")} on a rolling twelve-month basis: (a) Leverage shall not exceed ${input.baseLev.toFixed(2)}:1; and (b) Debt Service Cover Ratio shall not be less than ${input.baseDscr.toFixed(2)}:1. ${covDefText}`,
        ],
      },
      {
        heading: "6. Security",
        paragraphs: [
          `First-ranking mortgage over the Property at ${input.propDesc}, and an assignment of the Borrower's receivables under the Material Contracts.`,
        ],
      },
      {
        heading: "7. Governing Law",
        paragraphs: [
          `This Agreement and any non-contractual obligations arising out of or in connection with it are governed by ${input.governingLaw}.`,
        ],
      },
    ],
  };
}

export function buildAmendmentLetterSpec(input: AmendmentTemplateInput): LegalDocumentSpec {
  return {
    kicker: `Amendment Letter · Synthetic Facility ${input.caseId}`,
    title: "AMENDMENT LETTER",
    metaLine: `Dated ${fmtDateLegal(input.amdDate)} · Relating to the Facility Agreement dated ${fmtDateLegal(input.agrDate)} between ${input.borrower} and ${input.lender}.`,
    headerLabel: `${input.caseId} | Amendment Letter | ${input.borrower}`,
    borrower: input.borrower,
    lender: input.lender,
    sections: [
      { heading: "1. Amendment to Financial Covenants", paragraphs: [input.amendmentParagraph] },
      {
        heading: "2. Continuity & Governing Law",
        paragraphs: [
          `Save as expressly amended by this Amendment Letter, the Facility Agreement shall remain in full force and effect. This Amendment Letter is governed by ${input.governingLaw}.`,
        ],
      },
    ],
  };
}
