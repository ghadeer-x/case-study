/** Page text-quality assessment, language detection, Arabic normalization and document intake triage. @module */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assemblePage } from '#domain/text/assemble_page'
import { assessPageText, detectLanguage, normalizeArabicPdf, stripBoilerplate } from '#domain/text/page_quality'
import { triageDocument } from '#domain/text/document_triage'

test('assemblePage preserves spaces between RTL Arabic OCR words on the same line', () => {
  const page = assemblePage([
    { text: 'وثيقة', x: 300, y: 100, width: 40, height: 12, rtl: true },
    { text: 'البرنامج', x: 240, y: 100, width: 50, height: 12, rtl: true, endsLine: true },
    { text: 'قيمة', x: 300, y: 120, width: 30, height: 12, rtl: true },
    { text: 'المنحة:', x: 240, y: 120, width: 45, height: 12, rtl: true },
    { text: '41', x: 215, y: 120, width: 15, height: 12, endsLine: true },
  ])
  assert.equal(page.text, 'وثيقة البرنامج\nقيمة المنحة: 41')
})

test('assessPageText distinguishes usable pages from watermarks, scans, broken CMaps and garbled OCR', () => {
  // Clean English & Arabic pages are usable without OCR
  assert.deepEqual(assessPageText('FACILITY AGREEMENT dated 14 March 2025 between Borrower and Lender.'), {
    status: 'usable', meaningfulChars: 57, needsOcr: false,
  })
  assert.equal(assessPageText('وثيقة البرنامج بخصوص مقترح قرض بمبلغ 500 مليون دولار لفائدة الجمهورية التونسية').status, 'usable')

  // Repeated disclosure stamp on a scanned cover page triggers OCR instead of counting as native text
  const stamped = 'Public Disclosure Authorized\nPublic Disclosure Authorized\nPublic Disclosure Authorized'
  assert.equal(stripBoilerplate(stamped), '')
  assert.deepEqual(assessPageText(stamped), {
    status: 'empty', reason: 'boilerplate_only', meaningfulChars: 0, needsOcr: true,
  })
  assert.equal(detectLanguage(stamped), 'unknown')

  // Empty scanned page triggers OCR
  assert.deepEqual(assessPageText('iii'), {
    status: 'empty', reason: 'too_little_text', meaningfulChars: 3, needsOcr: true,
  })

  // Broken Arabic CMap text triggers OCR and does not misclassify as English
  const brokenCmap = '˜ž- EG\nžž ˜˜˜˜˜˜˜˜˜˜˜˜˜˜˜ł\n˜–˜ž˜ ˇ˜˜˜˜ž˜˜žž˛ −łžž˜˜\nPublic Disclosure Authorized'
  assert.equal(assessPageText(brokenCmap).status, 'corrupted')
  assert.equal(assessPageText(brokenCmap).reason, 'broken_cmap')
  assert.equal(assessPageText(brokenCmap).needsOcr, true)
  assert.equal(detectLanguage(brokenCmap), 'unknown')

  // Garbled embedded OCR text layer with high char count triggers OCR fallback
  const garbled = [
    'Deceember 29, 2020 I lonorable Carlos )oininuiez Secretary Departient of I im nce',
    'DI Bul-ilding. BSP Comple\\ Roxas Blv d., Maani a Philippnlles V\\xcellecy:c',
    'Set tion 1. B ot Schedule 2 to Ilie 1 oaXn Agreeienit shall be annended to add n nc\\ paragraph',
    'Vaccine Deli%ery and Distribution M1anual \\\\ ilhout liiationi on pararaph l uf this Secion',
  ].join('\n')
  assert.equal(assessPageText(garbled).status, 'corrupted')
  assert.equal(assessPageText(garbled).reason, 'garbled_ocr')
  assert.equal(assessPageText(garbled).needsOcr, true)
})

test('normalizeArabicPdf folds PDF visual-order Lam-Alif splits without altering raw spans', () => {
  assert.equal(normalizeArabicPdf('بمبلغ 500 مليون دوالر لالستخدام الرسمي فقط'), 'بمبلغ 500 مليون دولار للاستخدام الرسمي فقط')
})

test('triageDocument flags non-contract Arabic proposals, loan/grant conflicts, unreadable scans and compound PDFs', () => {
  const arabicConflict = triageDocument({
    revision: 'tunisia.pdf',
    language: 'ar',
    pages: [
      { number: 1, origin: 'native', text: 'وثيقة البرنامج بخصوص مقترح قرض بمبلغ 500 مليون دوالر لفائدة الجمهورية التونسية' },
      { number: 2, origin: 'native', text: 'تمثل هذه المنحة دعماً لبرنامج الإصلاحات الاقتصادية في تونس' },
    ],
  })
  assert.equal(arabicConflict.status, 'non_contract')
  assert.equal(arabicConflict.language, 'ar')
  assert.equal(arabicConflict.nonContract.instrumentConflict, true)

  const scanned = triageDocument({
    revision: 'scan.pdf',
    language: 'en',
    pages: [
      { number: 1, origin: 'native', text: 'Public Disclosure Authorized\nPublic Disclosure Authorized' },
      { number: 2, origin: 'native', text: '' },
    ],
  })
  assert.equal(scanned.status, 'unreadable')
  assert.deepEqual(scanned.pagesNeedingOcr, [1, 2])

  const compound = triageDocument({
    revision: 'restatement.pdf',
    language: 'en',
    pages: [
      { number: 1, origin: 'native', text: 'December 23, 2020\nThe Bank hereby agrees to amend the Loan Agreement as per the attachment.' },
      { number: 2, origin: 'native', text: 'Please confirm your agreement by signing below.' },
      { number: 5, origin: 'native', text: 'LOAN NUMBER 8575-BR\nLoan Agreement\nbetween State of Piaui and IBRD' },
    ],
  })
  assert.equal(compound.status, 'compound_review')
  assert.deepEqual(compound.compound.coverPages, [1, 5])
})
