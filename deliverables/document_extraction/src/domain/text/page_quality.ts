/**
 * Assess whether a PDF page's native text layer is usable, empty (scanned or watermark-only), or corrupted
 * (broken CMap encoding or garbled embedded OCR).
 *
 * Rules:
 * - Archive disclosure watermarks (such as repeated "Public Disclosure Authorized") are not document text.
 * - Corrupted CMap glyphs or garbled OCR text layers trigger OCR fallback even when character counts are high.
 * - Pure and deterministic: shared by both the browser PDF reader and headless CLI ingestion.
 * @module
 */
import type { Language } from '#domain/text/document_text'

export type PageQualityStatus = 'usable' | 'empty' | 'corrupted'
export type PageQualityReason = 'too_little_text' | 'boilerplate_only' | 'broken_cmap' | 'garbled_ocr'

export type PageAssessment = Readonly<{
  status: PageQualityStatus
  reason?: PageQualityReason
  meaningfulChars: number
  needsOcr: boolean
}>

export const MIN_NATIVE_CHARS = 16

const ARCHIVE_STAMP = /^(?:public\s+disclosure\s+authorized(?:\s+public\s+disclosure\s+authorized)*|for\s+official\s+use\s+only|official\s+use\s+only|للاستخدام\s+الرسمي\s+فقط|لالستخدام\s+الرسمي\s+فقط)$/i
const MEANINGFUL = /[A-Za-z0-9\u0600-\u06FF\u0660-\u0669\uFB50-\uFDFF\uFE70-\uFEFF]/g
const ARABIC_LETTERS = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/g
/** Spacing modifiers, replacement chars, private-use glyphs and control/extended noise typical of broken PDF CMaps. */
const CMAP_NOISE = /[\u02B0-\u02FF\uFFFD\uE000-\uF8FF\u0080-\u009F\u0140-\u017F]/g
/** Token-level artifacts typical of a corrupted embedded OCR layer (stray backslashes, symbol-inside-word, mid-word case jumps). */
const GARBLED_TOKEN = /\\|[A-Za-z][%@^~|][A-Za-z]|[)\]}][a-z]{2,}|[a-z]{2,}:[a-z]|[a-z]{2,}[A-Z][a-z]/
const STRAY_SINGLE = /^[bcdfghjklmnpqrtuvwyz]$/

/** Remove known archive disclosure watermarks and lines repeated 3+ times as page stamps. */
export function stripBoilerplate(text: string): string {
  const lines = text.split('\n')
  const counts = new Map<string, number>()
  for (const raw of lines) {
    const key = raw.trim().toLowerCase().replace(/\s+/g, ' ')
    if (key.length > 0 && key.length <= 48) counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return lines.filter(raw => {
    const trimmed = raw.trim()
    if (!trimmed) return false
    if (ARCHIVE_STAMP.test(trimmed)) return false
    const key = trimmed.toLowerCase().replace(/\s+/g, ' ')
    if (key.length <= 48 && (counts.get(key) ?? 0) >= 3 && /^[a-z\s.-]+$/i.test(trimmed)) return false
    return true
  }).join('\n')
}

/** Assess one page's extracted text layer to decide whether it is usable or requires OCR / visual review. */
export function assessPageText(text: string): PageAssessment {
  const rawMeaningful = text.match(MEANINGFUL)?.length ?? 0
  const cleaned = stripBoilerplate(text)
  const meaningfulChars = cleaned.match(MEANINGFUL)?.length ?? 0
  const nonWs = cleaned.replace(/\s+/g, '').length
  const cmapNoise = cleaned.match(CMAP_NOISE)?.length ?? 0

  if (nonWs >= MIN_NATIVE_CHARS && ((cmapNoise >= 6 && cmapNoise / nonWs >= 0.08) || (nonWs >= 40 && meaningfulChars / nonWs < 0.45))) {
    return { status: 'corrupted', reason: 'broken_cmap', meaningfulChars, needsOcr: true }
  }

  if (meaningfulChars < MIN_NATIVE_CHARS) {
    return {
      status: 'empty',
      reason: rawMeaningful >= MIN_NATIVE_CHARS ? 'boilerplate_only' : 'too_little_text',
      meaningfulChars,
      needsOcr: true,
    }
  }

  const arabic = cleaned.match(ARABIC_LETTERS)?.length ?? 0
  const latin = cleaned.match(/[A-Za-z]/g)?.length ?? 0
  if (latin >= arabic) {
    const tokens = cleaned.split(/\s+/).filter(Boolean)
    if (tokens.length >= 20) {
      let noisy = 0
      for (const token of tokens) {
        if (GARBLED_TOKEN.test(token) || STRAY_SINGLE.test(token)) noisy++
      }
      if (noisy >= 4 && noisy / tokens.length >= 0.03) {
        return { status: 'corrupted', reason: 'garbled_ocr', meaningfulChars, needsOcr: true }
      }
    }
  }

  return { status: 'usable', meaningfulChars, needsOcr: false }
}

/** Detect the dominant script over clean, non-boilerplate text, or 'unknown' when no reliable script is present. */
export function detectLanguage(text: string): Language | 'unknown' {
  const cleaned = stripBoilerplate(text)
  const nonWs = cleaned.replace(/\s+/g, '').length
  if (nonWs === 0) return 'unknown'
  const cmapNoise = cleaned.match(CMAP_NOISE)?.length ?? 0
  if (cmapNoise >= 6 && cmapNoise / nonWs >= 0.08) return 'unknown'
  const arabic = cleaned.match(ARABIC_LETTERS)?.length ?? 0
  const latin = cleaned.match(/[A-Za-z]/g)?.length ?? 0
  if (arabic + latin < MIN_NATIVE_CHARS) return 'unknown'
  return arabic > latin ? 'ar' : 'en'
}

/**
 * Normalize common PDF Arabic presentation-form and visual-order Lam-Alif artifacts (e.g. `دوالر` -> `دولار`,
 * `لالستخدام` -> `للاستخدام`) for matching/classification while leaving raw page text untouched for exact spans.
 */
export function normalizeArabicPdf(text: string): string {
  return text.normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/دوالر/g, 'دولار')
    .replace(/لالستخدام/g, 'للاستخدام')
    .replace(/لإلنشاء/g, 'للإنشاء')
    .replace(/األ/g, 'الأ')
    .replace(/اإل/g, 'الإ')
    .replace(/[إأآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
}
