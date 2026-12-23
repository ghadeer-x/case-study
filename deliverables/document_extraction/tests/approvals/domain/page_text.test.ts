/** A page's text and layout built from positioned runs, and the highlight of a cited passage. @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/index'
import { assemblePage, languageOf, type TextRun } from '#domain/text/assemble_page'
import { highlightOf } from '#domain/text/page_layout'

const run = (text: string, x: number, y: number, extra: Partial<TextRun> = {}): TextRun =>
  ({ text, x, y, width: text.length * 6, height: 10, ...extra })

test('runs become lines and words, each with a box over exactly its characters', () => {
  // Given two runs on one line with a gap, a run touching the next, a marked line end and a lower line
  const runs = [run('The Margin', 72, 100), run('is', 140, 100), run('3.25', 154, 100), run('%', 178, 100, { endsLine: true }),
    run('per annum.', 72, 114), run('', 0, 0, { endsLine: true }), run('Schedule 2', 72, 140)]
  // When the page is assembled and a passage is cut from it
  const page = assemblePage(runs)
  const quote = { start: page.text.indexOf('3.25%'), end: page.text.indexOf('3.25%') + 5 }
  const layout = [{ number: 1, width: 612, height: 792, boxes: page.boxes }]
  // Then the text reads in order, each box quotes its own characters, and the passage covers both runs
  Approval.verify(import.meta.url, 'runs', {
    text: page.text,
    boxes: page.boxes.map(box => [page.text.slice(box.start, box.end), box.x, box.y]),
    highlight: highlightOf(layout, { page: 1, ...quote }),
    partial: highlightOf(layout, { page: 1, start: 4, end: 10 }),
    rtl: highlightOf([{ number: 1, width: 612, height: 792, boxes: [{ start: 0, end: 10, x: 100, y: 0, width: 100, height: 10, rtl: true }] }],
      { page: 1, start: 0, end: 2 }),
    otherPage: highlightOf(layout, { page: 2, ...quote }),
  })
})

test('the language is the one most letters are written in', () => {
  Approval.verify(import.meta.url, 'language', {
    english: languageOf('FACILITY AGREEMENT dated 14 March 2025'),
    arabic: languageOf('اتفاقية تسهيلات ائتمانية بتاريخ 14 مارس 2025 SAR'),
  })
})

test('an OCR retry preserves the first reading and its exact location after Arabic normalization', () => {
  // Given a presentation-form ligature and a rate with a missing percent sign
  const runs = [
    run('ﻻ', 110, 20, { confidence: 90, rtl: true }),
    run(')2(', 72, 20, { confidence: 47, retry: { text: '(%2)', confidence: 82 }, rtl: true }),
  ]
  // When the original text is assembled for citation
  const page = assemblePage(runs)
  // Then both readings refer to the same source, without replacing the original characters
  Approval.verify(import.meta.url, 'ocr', {
    text: page.text,
    readings: page.ocr?.map(({ start, end, confidence, retry }) =>
      [page.text.slice(start, end), start, end, confidence, retry?.text ?? null, retry?.confidence ?? null]) ?? [],
    native: assemblePage([run('25', 0, 0)]).ocr ?? null,
  })
})

test('measured character edges place a highlight where a proportional font draws it', () => {
  // Given "Wil" where the W is as wide as the other two letters together
  const page = assemblePage([run('Wil', 0, 0, { width: 30, stops: [0, 0.5, 0.75, 1] }), run('ill', 0, 20, { width: 30, stops: [0, 1] })])
  const layout = [{ number: 1, width: 100, height: 100, boxes: page.boxes }]
  // When the "il" and a stopless run are highlighted
  Approval.verify(import.meta.url, 'measured', {
    measured: highlightOf(layout, { page: 1, start: 1, end: 3 }),
    // A run whose edges do not match its characters falls back to equal widths.
    unmeasured: highlightOf(layout, { page: 1, start: 5, end: 7 }),
  })
})
