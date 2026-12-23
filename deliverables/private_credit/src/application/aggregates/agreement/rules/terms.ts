/** Where a term sits: the agreement it belongs to, and every other record it names. @module */
import type { RecordId } from '@a27/ontology-sdk/values'

export type Terms = Readonly<{
  agreement: RecordId<'facilities.agreement'> | null | undefined
  /** Records the term names, which must belong to the same agreement. An empty link names nothing. */
  names: readonly (string | null | undefined)[]
}>
