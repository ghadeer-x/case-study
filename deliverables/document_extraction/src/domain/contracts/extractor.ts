/**
 * One extraction rule: it reads a clause and proposes values for the targets it declares.
 *
 * Rules:
 * - Name each target as the release manifest does: "property:", "relationship:" or "object:" followed by
 *   blueprint.object[.member]. The registry resolves it against the installed blueprint. (suite_implementation_plan.md)
 * - Change the version whenever the output can change. Stored evidence keeps the version that produced it.
 * - A rule is a pure function of its inputs. It reads no storage, clock or network.
 * - It sees one document. Comparing that document with saved records is a resolver's work. (contracts/resolver.ts)
 * @module
 */
import type { Candidate } from '#domain/contracts/candidate'
import type { Clause } from '#domain/contracts/clause'
import type { Lexicon } from '#domain/contracts/lexicon'

export type ExtractorInput = Readonly<{
  lexicon: Lexicon
  /** Another clause of the same document, such as the parent whose lead-in sets the test frequency. */
  clause(id: string): Clause | undefined
  /** Whether the document includes an attachment it refers to, such as "Schedule 2". (text/attachments.ts) */
  attached(reference: string): boolean
}>

export type Extractor = Readonly<{
  key: string
  version: number
  /** Document kinds this rule reads. Every kind of its context when absent. */ documents?: readonly string[]
  targets: readonly string[]
  run(clause: Clause, input: ExtractorInput): readonly Candidate[]
}>

export const defineExtractor = (extractor: Extractor) => extractor
