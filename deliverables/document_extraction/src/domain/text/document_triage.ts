/**
 * Whole-document ingestion triage: page quality summary, clean language detection, non-contract/grant intake
 * gating, and compound/multi-agreement boundary detection.
 *
 * Rules:
 * - Never invent terms for unreadable, corrupted, non-contract, or compound PDFs: surface an explicit intake status.
 * - Pure and deterministic over `DocumentText`, using the same `assessPageText` rules as PDF reading.
 * @module
 */
import type { DocumentText, Language } from '#domain/text/document_text'
import {
  assessPageText, detectLanguage, normalizeArabicPdf, stripBoilerplate,
  type PageAssessment,
} from '#domain/text/page_quality'

export type IntakeStatus = 'ready' | 'unreadable' | 'non_contract' | 'compound_review'

export type NonContractSignal = Readonly<{
  detected: boolean
  kind?: 'program_document' | 'grant_proposal'
  /** True when the same document refers to the financing as both a loan and a grant. */
  instrumentConflict: boolean
  reasons: readonly string[]
}>

export type CompoundSignal = Readonly<{
  detected: boolean
  /** 1-based physical page numbers where distinct agreement or amendment covers appear. */
  coverPages: readonly number[]
}>

export type DocumentTriage = Readonly<{
  status: IntakeStatus
  language: Language | 'unknown'
  totalPages: number
  usablePages: number
  emptyPages: number
  corruptedPages: number
  ocrPages: number
  /** Pages that still require OCR or visual review after reading. */
  pagesNeedingOcr: readonly number[]
  pageAssessments: readonly Readonly<{ page: number; origin: 'native' | 'ocr'; assessment: PageAssessment }>[]
  nonContract: NonContractSignal
  compound: CompoundSignal
}>

const ENGLISH_PROGRAM = /\b(?:program\s+document|project\s+appraisal\s+document)\b/i
const ARABIC_PROGRAM = /(?:وثيقه\s+البرنامج|وثيقه\s+تمويل\s+اضافي|مقترح\s+(?:قرض|منحه|تمويل)|تمويل\s+اضافي|ملخص\s+عن\s+المنحه)/
const AR_SEP_L = String.raw`(?:^|[\s،.()«»"':؛\-/])`
const AR_SEP_R = String.raw`(?=$|[\s،.()«»"':؛\-/])`
const ARABIC_GRANT = new RegExp(String.raw`(?:قيمه\s+المنحه|مقترح\s+منحه|اتفاقيه\s+منحه|تمويل\s+المنحه|${AR_SEP_L}(?:ال|ب|و)منحه${AR_SEP_R})`)
/** Bare "منحة" (grant, with ta marbuta) is distinct from "منحه" (granting it, with ha) before ة→ه folding. */
const ARABIC_GRANT_RAW = new RegExp(String.raw`${AR_SEP_L}(?:ال|ب|و)?منحة${AR_SEP_R}`)
const ARABIC_LOAN = new RegExp(String.raw`(?:مقترح\s+قرض|مبلغ\s+القرض|${AR_SEP_L}(?:ال|ب|و)?قرض${AR_SEP_R})`)
const AGREEMENT_COVER = /\b(?:loan|credit|facility|facilities)\s+agreement\b/i
const AMENDMENT_COVER = /\b(?:amendment(?:\s+and\s+restatement)?\s+(?:letter|to\s+(?:the\s+)?(?:loan|credit|facility)\s+agreement)|agrees\s+to\s+amend\s+the\s+(?:loan|credit|facility)\s+agreement)\b/i

/** True when a short page looks like a cover sheet introducing an agreement or an amendment letter. */
function isCoverPage(clean: string, pageNumber: number): 'agreement' | 'amendment' | undefined {
  const head = clean.slice(0, 1200)
  if (pageNumber === 1 && AMENDMENT_COVER.test(head)) return 'amendment'
  // A distinct cover sheet is either short (< 900 chars) or starts with an uppercase / standalone title.
  const firstLines = clean.split('\n').slice(0, 6).join('\n')
  if (AMENDMENT_COVER.test(firstLines) && !/\b(?:amending|relating\s+to)\s+the\s+(?:loan|credit|facility)\s+agreement\b/i.test(firstLines)) {
    return 'amendment'
  }
  if (clean.length <= 900 && AGREEMENT_COVER.test(firstLines) && !/\b(?:amending|relating\s+to|purporting\s+to\s+amend)\b/i.test(firstLines)) {
    return 'agreement'
  }
  if (/^\s*(?:LOAN\s+NUMBER\b|LOAN\s+AGREEMENT\b|FACILITY\s+AGREEMENT\b|CREDIT\s+AGREEMENT\b)/m.test(firstLines)) {
    return 'agreement'
  }
  return undefined
}

export function triageDocument(document: DocumentText): DocumentTriage {
  const pageAssessments = document.pages.map(page => ({
    page: page.number,
    origin: page.origin,
    assessment: assessPageText(page.text),
  }))

  let usablePages = 0, emptyPages = 0, corruptedPages = 0, ocrPages = 0
  const pagesNeedingOcr: number[] = []
  const usableTexts: string[] = []

  for (const row of pageAssessments) {
    if (row.origin === 'ocr') ocrPages++
    if (row.assessment.status === 'usable') {
      usablePages++
      usableTexts.push(document.pages[row.page - 1]?.text ?? '')
    } else if (row.assessment.status === 'empty') {
      emptyPages++
      if (row.origin !== 'ocr') pagesNeedingOcr.push(row.page)
    } else {
      corruptedPages++
      if (row.origin !== 'ocr') pagesNeedingOcr.push(row.page)
    }
  }

  const language = detectLanguage(usableTexts.join('\n'))
  const openingClean = document.pages.slice(0, 8).map(p => stripBoilerplate(p.text)).join('\n')
  const openingAr = normalizeArabicPdf(openingClean)

  const reasons: string[] = []
  const isProgram = ENGLISH_PROGRAM.test(openingClean) || ARABIC_PROGRAM.test(openingAr)
  const hasArabicGrant = ARABIC_GRANT.test(openingAr) || ARABIC_GRANT_RAW.test(openingClean)
  const hasArabicLoan = ARABIC_LOAN.test(openingAr)
  const instrumentConflict = hasArabicGrant && hasArabicLoan
  if (isProgram) reasons.push('program_document_wording')
  if (hasArabicGrant && !hasArabicLoan) reasons.push('grant_instrument_wording')
  if (instrumentConflict) reasons.push('loan_and_grant_conflict')

  const nonContract: NonContractSignal = {
    detected: isProgram || (hasArabicGrant && !hasArabicLoan),
    ...(isProgram ? { kind: 'program_document' as const } : hasArabicGrant ? { kind: 'grant_proposal' as const } : {}),
    instrumentConflict,
    reasons,
  }

  // Detect distinct agreement/amendment covers across pages (skipping adjacent duplicate cover sheets on pp. 1-2).
  const covers: { page: number; kind: 'agreement' | 'amendment' }[] = []
  for (const page of document.pages) {
    const clean = stripBoilerplate(page.text)
    if (!clean) continue
    const kind = isCoverPage(clean, page.number)
    if (!kind) continue
    const prev = covers.at(-1)
    // Two consecutive identical-kind cover pages (e.g. cover + title page on pp. 1-2) belong to the same document.
    if (prev && prev.kind === kind && page.number - prev.page <= 1) continue
    covers.push({ page: page.number, kind })
  }
  const compound: CompoundSignal = {
    detected: !nonContract.detected && covers.length >= 2,
    coverPages: covers.map(c => c.page),
  }

  const mostlyUnreadable = (document.pages.length > 0 && usablePages === 0)
    || (ocrPages === 0 && document.pages.length >= 3 && (emptyPages + corruptedPages) / document.pages.length >= 0.8)
    || (document.pages.length >= 3 && corruptedPages / document.pages.length >= 0.5)

  const status: IntakeStatus = nonContract.detected ? 'non_contract'
    : mostlyUnreadable ? 'unreadable'
    : compound.detected ? 'compound_review'
    : 'ready'

  return {
    status,
    language,
    totalPages: document.pages.length,
    usablePages,
    emptyPages,
    corruptedPages,
    ocrPages,
    pagesNeedingOcr,
    pageAssessments,
    nonContract,
    compound,
  }
}
