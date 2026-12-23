/**
 * The text of one document revision, page by page, as the extractors read it.
 *
 * Rules:
 * - A page keeps whether its text came from the PDF text layer or from OCR. OCR text belongs to the revision that
 *   produced it, so a citation always points at the exact text it quoted. (doc/document_extraction_plan.md)
 *
 * Not here:
 * - Word boxes for highlighting. The PDF adapter adds them beside the text.
 * @module
 */
export type Language = 'en' | 'ar'
export type TextOrigin = 'native' | 'ocr'

/** Offsets name the original text. Both confidence scores use the OCR engine's 0–100 scale. */
export type OcrReading = Readonly<{
  start: number; end: number; confidence: number
  /** A separate reading of the same pixels. It never replaces a citation. */
  retry?: Readonly<{ text: string; confidence: number }>
}>

export type PageText = Readonly<{
  number: number; text: string; origin: TextOrigin
  ocr?: readonly OcrReading[]
}>

export type DocumentText = Readonly<{
  /** The stored revision of the file and its text layer. */ revision: string
  language: Language
  pages: readonly PageText[]
}>
