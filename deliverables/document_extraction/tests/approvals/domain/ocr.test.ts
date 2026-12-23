/** The interactive reader and the evaluation runner use the same OCR page budget and evidence. @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/index'
import { ocrScale, readOcrWords } from '@a27/document-extraction'

test('a normal scan is read at 300 DPI and large sheets stay inside the raster budget', () => {
  // Given a letter, a poster and a long roll in PDF points
  const sizes = [[612, 792], [3600, 2400], [100, 12000]]
  // When choosing the render scale
  const scales = sizes.map(([width, height]) => ocrScale(width, height))
  // Then unusually shaped sheets limit the number of pixels and each edge
  Approval.verify(import.meta.url, 'scale', {
    letterDpi: Math.round(scales[0] * 72),
    bounded: sizes.every(([width, height], i) => {
      const w = Math.ceil(width * scales[i]), h = Math.ceil(height * scales[i])
      return w * h <= 10_000_000 && Math.max(w, h) <= 8192 && Math.min(w, h) > 0
    }),
  })
})

test('an Arabic figure gets its own second reading without modifying the original word', async () => {
  // Given a label and a low-confidence rate in an Arabic paragraph
  const words = [
    { text: 'فائدة', confidence: 93, bbox: { x0: 100, y0: 40, x1: 140, y1: 60 } },
    { text: ')٢(', confidence: 47, bbox: { x0: 12, y0: 40, x1: 64, y1: 60 } },
  ]
  // When the isolated rate region yields a percent sign
  const runs = await readOcrWords([{ paragraphs: [{ is_ltr: false, lines: [{ words }] }] }], 2,
    async region => ({ text: region.x === 12 && region.width === 52 ? ' (٪٢)\n' : 'unexpected', confidence: 82 }))
  // Then the native page coordinates still refer to the original evidence
  Approval.verify(import.meta.url, 'reading', {
    label: runs[0].retry ?? null, rate: runs[1].text, confidence: runs[1].confidence, retry: runs[1].retry,
    x: runs[1].x, width: runs[1].width, rtl: runs[1].rtl,
  })
})

test('dense tables keep all words but spend their retry budget on figures that fit the reader', async () => {
  // Given more than 64 row numbers, a damaged sliver, an oversized crop and a late rate
  const word = (text: string, x0: number, width: number, height: number) =>
    ({ text, confidence: 90, bbox: { x0, y0: 0, x1: x0 + width, y1: height } })
  const words = [word('2%', 0, 2, 30), word('3%', 10, 1200, 1000),
    ...Array.from({ length: 65 }, (_, i) => word(String(i + 1), 1300 + i * 20, 15, 20)),
    word('٤٪', 2700, 40, 20)]
  // When the rate crop returns no text
  const visits: number[] = []
  const runs = await readOcrWords([{ paragraphs: [{ lines: [{ words }] }] }], 1, async ({ x }) => {
    visits.push(x)
    return { text: x === 2700 ? ' ' : '1', confidence: 65 }
  })
  // Then the first reading remains available, even if there was no second reading.
  Approval.verify(import.meta.url, 'budget', {
    words: runs.length, attempts: visits.length, rateFirst: visits[0] === 2700,
    unfitCrops: visits.filter(x => x < 1300), rate: runs.at(-1)?.text, retry: runs.at(-1)?.retry ?? null,
  })
})
