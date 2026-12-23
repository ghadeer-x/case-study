/** Verify read-only Digital Page projection and inline citation highlighting against exact page offsets. @module */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Approval } from '#tests/harness/index'
import { buildDigitalPage, segmentDigitalText } from '#domain/text/digital_page'
import type { DocumentText } from '#domain/text/document_text'
import type { Span } from '#domain/text/span'
import { najdAgreement } from '#tests/fixtures/najd'

test('builds a read-only digital page from the Najd agreement while preserving exact source offsets', () => {
  // Given the Najd facility agreement text
  // When building its digital page
  const page = buildDigitalPage(najdAgreement)

  // Every block must slice its exact page text with zero drift
  for (const section of page.sections) {
    const raw = najdAgreement.pages.find(p => p.number === section.page)!.text
    for (const block of section.blocks) {
      assert.equal(raw.slice(block.start, block.end), block.text, `Offset drift in ${block.id}`)
    }
  }

  // Then clauses become structured headings, clauses, and subclauses ready for read-only display
  Approval.verify(import.meta.url, 'najd_structure', {
    revision: page.revision,
    sections: page.sections.map(s => ({
      page: s.page,
      origin: s.origin,
      blocks: s.blocks.map(b => ({ id: b.id, kind: b.kind, number: b.number ?? null, text: b.text })),
    })),
  })
})

test('segments overlapping selected and cited spans inline and preserves OCR page origin', () => {
  // Given a bilingual OCR page with a numbered clause and two overlapping cited spans
  const doc: DocumentText = {
    revision: 'sha256:ocr-1',
    language: 'ar',
    pages: [{
      number: 2,
      origin: 'ocr',
      text: '1. التسهيلات\nيبلغ حد التسهيل مبلغ 75,000,000 ريال سعودي ويستحق في 2029-12-31.',
    }],
  }
  const digital = buildDigitalPage(doc)
  const clauseBlock = digital.sections[0].blocks[1]
  const raw = doc.pages[0].text
  const amountText = '75,000,000 ريال سعودي'
  const dateText = '2029-12-31'
  const fullClauseSpan: Span = { page: 2, start: clauseBlock.start, end: clauseBlock.end, quote: clauseBlock.text }
  const amountSpan: Span = {
    page: 2,
    start: raw.indexOf(amountText),
    end: raw.indexOf(amountText) + amountText.length,
    quote: amountText,
  }
  const dateSpan: Span = {
    page: 2,
    start: raw.indexOf(dateText),
    end: raw.indexOf(dateText) + dateText.length,
    quote: dateText,
  }

  // When segmenting with one selected span and an overlapping ambient cited span
  const runs = segmentDigitalText(clauseBlock, [amountSpan], [fullClauseSpan, dateSpan])
  assert.equal(runs.map(r => r.text).join(''), clauseBlock.text, 'Segmented runs must preserve exact text')

  // Then selected takes priority over cited, OCR origin is preserved, and non-overlapping cited text stays marked
  Approval.verify(import.meta.url, 'ocr_highlights', {
    origin: digital.sections[0].origin,
    blocks: digital.sections[0].blocks.map(b => ({ id: b.id, kind: b.kind, text: b.text })),
    runs,
  })
})
