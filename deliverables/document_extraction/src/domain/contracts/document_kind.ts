/**
 * A type of document a context can read, such as a facility agreement or an amendment letter.
 *
 * Rules:
 * - Recognition only scores the document. A person confirms the type before any extractor runs.
 * @module
 */
import type { DocumentText } from '#domain/text/document_text'

export type DocumentKind = Readonly<{
  key: string
  /** What a person calls this type, in each language the app speaks. */ label: Readonly<Record<'en' | 'ar', string>>
  /** How strongly the text looks like this type, from 0 to 1. */ recognize(document: DocumentText): number
}>
