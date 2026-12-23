/**
 * What a Suite adds to Knowledge search: the searches it offers and the exact answers they return.
 * Rules:
 * - A search runs through the reader's authorized object client, so it returns only records and facts the reader may see.
 * - A citation names the stored revision and the exact span, so the reader can open the passage it came from.
 * @module
 */
import type { Result } from '@a27/ontology-sdk'
import type { ApplicationInfo, FactAnswer, ObjectHistory } from '@a27/ontology-sdk/objects'

/** The exact span of a stored document revision that supports an answer. */
export type Citation = Readonly<{revision:string; page:number; start:number; end:number; quote:string}>

type Match = { id: string; object: string; title: string; detail?: string }

/** Matching records, one dated fact with its support, or a record's history. */
export type StructuredResult = Result<
  | { kind: 'records'; records: Match[] }
  | { kind: 'fact'; answer: FactAnswer; display:string; support:string[]; citation?:Citation }
  | { kind: 'history'; history: ObjectHistory }
>

type Lookup = Promise<StructuredResult>

/** One search a reader can choose. Its form decides which inputs the search screen asks for. */
export type SearchScope<ObjectKey extends string = string> = { key:string; label:string; app:ApplicationInfo } & (
  | { form:'text'; run(name:string):Lookup; relatedLabel:string; related(id:string):Lookup }
  | { form:'amount'; run(currency:string,max:string):Lookup }
  | { form:'range'; run(from:string,to:string):Lookup }
  | { form:'date'; object:string; run(id:string,on:string):Lookup }
  | { form:'history'; run(object:ObjectKey,id:string):Lookup }
)

