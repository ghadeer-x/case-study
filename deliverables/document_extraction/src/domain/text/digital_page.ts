/**
 * Derive a read-only, clause-structured Digital Page from a stored `DocumentText`.
 *
 * Rules:
 * - Every block preserves exact `{ page, start, end }` offsets into the immutable `DocumentText`,
 *   so evidence citations highlight identically in the Digital Page and the PDF viewer.
 * - Never rewrites or edits the source words: `page.text.slice(block.start, block.end) === block.text`.
 * - Preserves page boundaries and each page's `origin` (`text` vs `ocr`) so OCR pages stay clearly marked.
 * @module
 */
import { splitClauses } from '#domain/clauses/clause_tree'
import type { Clause } from '#domain/contracts/clause'
import type { DocumentText, Language, TextOrigin } from '#domain/text/document_text'
import type { Span } from '#domain/text/span'

export type DigitalBlockKind = 'heading' | 'clause' | 'subclause' | 'paragraph'

export type DigitalBlock = Readonly<{
  id: string
  kind: DigitalBlockKind
  number?: string
  page: number
  start: number
  end: number
  text: string
}>

export type DigitalPageSection = Readonly<{
  page: number
  origin: TextOrigin
  blocks: readonly DigitalBlock[]
}>

export type DigitalPage = Readonly<{
  revision: string
  language?: Language
  sections: readonly DigitalPageSection[]
}>

export type DigitalTextRun = Readonly<{
  text: string
  mark?: 'selected' | 'cited'
}>

export function buildDigitalPage(document: DocumentText): DigitalPage {
  const allClauses = splitClauses(document)
  const byPage = new Map<number, Clause[]>()
  for (const clause of allClauses) {
    const list = byPage.get(clause.span.page) ?? []
    list.push(clause)
    byPage.set(clause.span.page, list)
  }

  const sections: DigitalPageSection[] = document.pages.map(page => {
    const pageClauses = byPage.get(page.number) ?? []
    const childrenByParent = new Map<string, Clause[]>()
    const roots: Clause[] = []
    for (const clause of pageClauses) {
      if (clause.parent) {
        const list = childrenByParent.get(clause.parent) ?? []
        list.push(clause)
        childrenByParent.set(clause.parent, list)
      } else {
        roots.push(clause)
      }
    }

    const blocks: DigitalBlock[] = []
    for (const root of roots) {
      const children = childrenByParent.get(root.id) ?? []
      let bodyOffset = root.span.start

      if (root.bodyStart !== undefined) {
        const headingText = root.text.slice(0, root.bodyStart).trimEnd()
        if (headingText) {
          blocks.push({
            id: `p${page.number}:${root.id}/heading`,
            kind: 'heading',
            ...(root.number ? { number: root.number } : {}),
            page: page.number,
            start: root.span.start,
            end: root.span.start + headingText.length,
            text: headingText,
          })
        }
        bodyOffset = root.span.start + root.bodyStart
      }

      if (!children.length) {
        if (root.bodyStart !== undefined) {
          let start = bodyOffset
          while (start < root.span.end && /\s/.test(page.text[start])) start++
          if (start < root.span.end) {
            blocks.push({
              id: `p${page.number}:${root.id}`,
              kind: 'clause',
              ...(root.number ? { number: root.number } : {}),
              page: page.number,
              start,
              end: root.span.end,
              text: page.text.slice(start, root.span.end),
            })
          }
        } else {
          const isHeading = !root.number && !!root.heading && root.text.trim() === root.heading.trim()
          blocks.push({
            id: `p${page.number}:${root.id}`,
            kind: isHeading ? 'heading' : root.number ? 'clause' : 'paragraph',
            ...(root.number ? { number: root.number } : {}),
            page: page.number,
            start: root.span.start,
            end: root.span.end,
            text: root.text,
          })
        }
        continue
      }

      for (const child of children) {
        if (child.id.endsWith('/lead')) {
          let start = Math.max(child.span.start, bodyOffset)
          while (start < child.span.end && /\s/.test(page.text[start])) start++
          if (start < child.span.end) {
            blocks.push({
              id: `p${page.number}:${child.id}`,
              kind: root.number ? 'clause' : 'paragraph',
              ...(root.number ? { number: root.number } : {}),
              page: page.number,
              start,
              end: child.span.end,
              text: page.text.slice(start, child.span.end),
            })
          }
        } else if (child.id.endsWith('/tail')) {
          blocks.push({
            id: `p${page.number}:${child.id}`,
            kind: 'paragraph',
            page: page.number,
            start: child.span.start,
            end: child.span.end,
            text: child.text,
          })
        } else {
          blocks.push({
            id: `p${page.number}:${child.id}`,
            kind: 'subclause',
            ...(child.number ? { number: child.number } : {}),
            page: page.number,
            start: child.span.start,
            end: child.span.end,
            text: child.text,
          })
        }
      }
    }

    return { page: page.number, origin: page.origin, blocks }
  })

  return {
    revision: document.revision,
    ...(document.language ? { language: document.language } : {}),
    sections,
  }
}

type LocalRange = Readonly<{ start: number; end: number }>

function clampToBlock(block: DigitalBlock, spans: readonly Span[]): LocalRange[] {
  const ranges: LocalRange[] = []
  for (const span of spans) {
    if (span.page !== block.page) continue
    if (span.end <= block.start || span.start >= block.end) continue
    const start = Math.max(0, span.start - block.start)
    const end = Math.min(block.text.length, span.end - block.start)
    if (end > start) ranges.push({ start, end })
  }
  return ranges
}

/**
 * Split a block's text into plain, cited, and selected inline runs using exact page offsets.
 * Selected spans take priority over ambient cited spans; output concatenates to `block.text`.
 */
export function segmentDigitalText(
  block: DigitalBlock,
  selected: readonly Span[],
  cited: readonly Span[] = [],
): readonly DigitalTextRun[] {
  const active = clampToBlock(block, selected)
  const ambient = clampToBlock(block, cited)
  if (!active.length && !ambient.length) return [{ text: block.text }]

  const points = new Set<number>([0, block.text.length])
  for (const range of active) { points.add(range.start); points.add(range.end) }
  for (const range of ambient) { points.add(range.start); points.add(range.end) }
  const sorted = [...points].sort((a, b) => a - b)

  const runs: DigitalTextRun[] = []
  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i], end = sorted[i + 1]
    if (end <= start) continue
    const mark: DigitalTextRun['mark'] = active.some(r => r.start <= start && r.end >= end)
      ? 'selected'
      : ambient.some(r => r.start <= start && r.end >= end)
        ? 'cited'
        : undefined
    const text = block.text.slice(start, end)
    const prev = runs.at(-1)
    if (prev && prev.mark === mark) {
      runs[runs.length - 1] = mark ? { text: prev.text + text, mark } : { text: prev.text + text }
    } else {
      runs.push(mark ? { text, mark } : { text })
    }
  }
  return runs
}
