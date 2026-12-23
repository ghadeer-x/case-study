/**
 * The file a document was read from, as it is imported into the Library.
 *
 * Rules:
 * - A file is named by the SHA-256 of its bytes. The same bytes are the same revision, so its text, its
 *   citations and its Library entry always agree. (doc/document_extraction_plan.md)
 * @module
 */
export type SourceFile = Readonly<{
  /** `sha256:<hex>`, the revision the text and every citation belong to. */ revision: string
  /** Lowercase hexadecimal SHA-256 of the bytes. */ fingerprint: string
  name: string
  mediaType: string
  byteSize: number
  pageCount: number
  /** The title a person sees in the Library: the document's own title, or the file name. */ title: string
}>

export const revisionOf = (fingerprint: string) => 'sha256:' + fingerprint

/** A file name without its extension, as a fallback title. */
export const titleFromName = (name: string) => name.replace(/\.[^.]+$/, '').trim() || name

/** Lowercase hexadecimal SHA-256 of the bytes, the same in the browser and on a server. */
export async function sha256(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>)
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}
