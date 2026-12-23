/**
 * Extraction rules for the Private Credit Facilities blueprint: facility agreements and amendment letters.
 *
 * Rules:
 * - The blueprint is named by its permanent ID from the release manifest.
 * - Supports English and Arabic facility agreements and amendment letters.
 * @module
 */
import { defineContext, normalizeArabicPdf, stripBoilerplate, type DocumentText } from '@a27/document-extraction'
import { lexiconAr } from '#extraction/lexicon_ar'
import { lexiconEn } from '#extraction/lexicon_en'
import { agreement } from '#extraction/extractors/agreement'
import { amendment } from '#extraction/extractors/amendment'
import { covenant } from '#extraction/extractors/covenant'
import { facility } from '#extraction/extractors/facility'
import { facilityTerms } from '#extraction/extractors/facility_terms'
import { pricing } from '#extraction/extractors/pricing'
import { security } from '#extraction/extractors/security'
import { absentTerms } from '#extraction/resolvers/absent_terms'
import { scanReview } from '#extraction/resolvers/scan_review'
import { hasScannedLoan, scannedLoan } from '#extraction/resolvers/scanned_loan'
import { principalRepayment } from '#extraction/resolvers/principal_repayment'
import { baseLimitDates } from '#extraction/resolvers/base_limit_dates'
import { letterAgainstAgreement } from '#extraction/resolvers/letter_against_agreement'
import { letterTerms } from '#extraction/resolvers/letter_terms'
import { object, property, relationship } from '#extraction/records'
import { reasons } from '#extraction/reasons'
import { facilitiesCitations, facilitiesTrail } from '#extraction/trail'
import { directoryOrganizations } from '#extraction/parties'

/** blueprint:facilities in packages/suites/releases/bundled.json. */
export const FACILITIES_BLUEPRINT = '55c863b7-9b78-44bf-a4da-de3f469e5a0c'

const opening = (document: DocumentText) =>
  document.pages.slice(0, 3).map(page => stripBoilerplate(page.text)).filter(Boolean).join('\n').slice(0, 2000)

const isNonContract = (text: string) =>
  /\b(?:program\s+document|project\s+appraisal\s+document)\b/i.test(text) ||
  /(?:وثيقه\s+البرنامج|مقترح\s+(?:قرض|منحه)|قيمه\s+المنحه)/.test(normalizeArabicPdf(text))

const isAmendmentOpening = (text: string) =>
  /\bAMENDMENT(?: AND [A-Z]+)? LETTER\b/.test(text) ||
  /\b(?:amendment(?:\s+and\s+restatement)?\s+to\s+(?:the\s+)?(?:loan|credit|facility)\s+agreement|agrees\s+to\s+amend\s+the\s+(?:loan|credit|facility)\s+agreement)\b/i.test(text) ||
  /(?:خطاب\s+تعديل|اتفاقيه\s+تعديل|ملحق\s+تعديل|تعديل\s+(?:على\s+)?(?:اتفاقيه\s+|عقد\s+)?(?:التسهيلات|القرض|التمويل|المرابحه))/.test(normalizeArabicPdf(text))

export const facilitiesContext = defineContext({
  key: 'facilities',
  blueprint: { id: FACILITIES_BLUEPRINT, name: 'facilities' },
  reading: {
    documents: [
      { key: 'facility_agreement', label: { en: 'Facility agreement', ar: 'اتفاقية تسهيلات' }, recognize: document => {
        const text = opening(document)
        if (isNonContract(text)) return 0
        if (/\b(?:FACILITY|FACILITIES|CREDIT|LOAN)\s+AGREEMENT\b/.test(text)) return isAmendmentOpening(text) ? 0.5 : 0.9
        if (/\b(?:facility|facilities|credit|loan)\s+agreement\b/i.test(text)) return isAmendmentOpening(text) ? 0.4 : 0.75
        const ar = normalizeArabicPdf(text)
        if (/(?:اتفاقيه\s+(?:تسهيلات|قرض|تمويل|مرابحه)|عقد\s+(?:فتح\s+اعتماد\s+مالي|قرض|تسهيلات|تمويل|مرابحه))/.test(ar)) {
          return isAmendmentOpening(text) ? 0.5 : 0.9
        }
        if (/(?:تسهيلات\s+(?:ائتمانيه|مصرفيه|تمويليه)|القرض\s+الدوار)/.test(ar)) return isAmendmentOpening(text) ? 0.4 : 0.75
        if (hasScannedLoan(document)) return isAmendmentOpening(text) ? 0.4 : 0.75
        return 0
      } },
      { key: 'amendment_letter', label: { en: 'Amendment letter', ar: 'خطاب تعديل' }, recognize: document => {
        const text = opening(document)
        if (!text || isNonContract(text)) return 0
        if (/\bAMENDMENT(?: AND [A-Z]+)? LETTER\b/.test(text)) return 0.9
        if (isAmendmentOpening(text)) return 0.85
        if (/\bamendment\b/i.test(text) && !/\b(?:FACILITY|FACILITIES|CREDIT|LOAN)\s+AGREEMENT\b/.test(text)) return 0.4
        return 0
      } },
    ],
    lexicon: { en: lexiconEn, ar: lexiconAr },
    extractors: [agreement, facility, facilityTerms, pricing, covenant, security, amendment],
    resolvers: [baseLimitDates, letterTerms, letterAgainstAgreement, scannedLoan, principalRepayment, absentTerms, scanReview],
    reasons,
    // An amendment letter is read again beside the agreement a person says it changes.
    refersTo: {
      relationship: relationship('amendment', 'agreement'), object: object('agreement'),
      with: { [object('covenant')]: 'agreement' },
    },
  },
  saving: {
    sourceRevision: [property('agreement', 'document_revision'), property('amendment', 'document_revision')],
    // Module relationships in credit_management that point at the Knowledge material.
    sourceLink: {
      [object('agreement')]: 'agreement_source',
      [object('amendment')]: 'amendment_source',
      'object:facilities.term_evidence': 'evidence_source',
    },
    // Any party no Directory record matches is created as an organization. The Suite binding refuses
    // anything else in this relationship, such as a person, whatever is chosen here.
    parties: { register: directoryOrganizations, relationships: [relationship('agreement_party', 'party')] },
    trail: facilitiesTrail,
    citations: facilitiesCitations,
  },
})
