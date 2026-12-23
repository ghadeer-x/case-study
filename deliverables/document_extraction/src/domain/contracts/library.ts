/**
 * Where an imported document is kept as a source: the blueprint, object and Action that file it, and the values
 * the file gives that record.
 *
 * Rules:
 * - Name the blueprint by permanent ID. (suite_implementation_plan.md)
 * - The host checks permission to import the file separately from permission to create records.
 *   A refused import cancels the whole batch.
 * @module
 */
import type { RecordKey } from '#domain/contracts/candidate'
import type { SourceFile } from '#domain/text/source_file'

export type ExcerptInput = Readonly<{
  file: SourceFile
  /** The populated record whose passages this excerpt holds. */ record: RecordKey
  /** A short label read from the populated record, when available. */ label?: string
  /** First and last page of the cited passages for this record (1-based). */ startPage: number
  endPage: number
}>

export type LibraryExcerpt = Readonly<{
  /** The Action that creates an excerpt record, such as `action:source_material.material.add_material`. */ action: string
  /** The relationship on the excerpt pointing to the imported parent material, such as `part_of`. */ parent: string
  /** Properties for the excerpt record. The parent relationship is filled by the save plan. */
  values(input: ExcerptInput): Readonly<Record<string, string | number>>
}>

export type Library = Readonly<{
  blueprint: Readonly<{ id: string; name: string }>
  /** The object that holds the file, such as `object:source_material.material`. */ object: string
  /** The Action that creates it, such as `action:source_material.material.import_file`. */ action: string
  /** The property that names the stored file's revision. */ revision: string
  values(file: SourceFile): Readonly<Record<string, string | number>>
  /** Optional mapping to create one Library excerpt per populated record with cited passages. */ excerpt?: LibraryExcerpt
}>

export const defineLibrary = (library: Library) => library
