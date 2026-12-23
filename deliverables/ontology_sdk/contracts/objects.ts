/**
 * Business objects at the ontology boundary: what exists, what a caller may see, and what it may do.
 *
 * Rules:
 * - Objects, fields, links, states, choices and Actions use the names the Suites declare. A name is the same in every
 *   language. Only `label`, `meaning`, `alsoCalled` and `title` follow the locale.
 * - A caller sees only what its grants allow. A name it may not see and a name that does not exist give the same answer.
 * - An interface, such as `party`, can be searched like an object. It returns only the fields the interface declares.
 * @module
 */
import type { ActionResult, Locale, Result, Value } from '#contracts/ontology_reader'
import type { RecordId } from '#values/domain_types'

/** An exact value, any of several values, part of a text, or an inclusive range of dates or numbers. */
export type Match = string | number | boolean | null | readonly (string | number | boolean)[] |
  Readonly<{ contains: string }> | Readonly<{ from?: string | number; to?: string | number }>

/** Conditions that must all hold. A link takes record IDs, or conditions that at least one linked record meets. */
export type Filter = { readonly [name: string]: Match | Filter | undefined }

export type FindObjects = {
  installationId: string; locale: Locale; object: string
  where?: Filter
  /** Fields of the object itself. Records without the value come last. */ order?: { by: string; descending?: boolean }
  /** Omit it to read every match. */ limit?: number
  offset?: number
}
export type GetObject = { installationId: string; locale: Locale; object: string; id: string }

export type ObjectRecord = {
  /** The object the record belongs to, even when an interface was searched. */ object: string
  id: string
  /** Send it back with an Action, so a change made in between is refused. */ revision: string | null
  title: string
  state: string | null
  /** A field the caller may not read is absent. An empty one is null. */ values: Record<string, Value>
  /** Visible linked records only. */ links: Record<string, string | null | string[]>
  /** Additional permitted uses of this record in this installation. Absence grants none. */ readPermissions?: string[]
  /** Actions the caller may ask for in this state. The Action itself still decides on the facts. */ actions: string[]
}
export type FoundObjects = { objects: ObjectRecord[]; total: number }

export type NamedLabel = { name: string; label: string }
/** What it means in the business, in the caller's language. The label alone can be ambiguous. */
export type Described = { meaning: string }
/** An object or shared concept, with the other words people use for it. */
export type ConceptInfo = Described & { label: string; alsoCalled?: string[] }
/**
 * The kind of personal data a field holds, as its Suite declares it. A scrubber masks such a value before it leaves
 * for an outside service. A field without one may still hold personal data a person typed, so it is scanned too.
 */
export type PiiCategory = 'person' | 'org' | 'id' | 'iban' | 'email' | 'phone' | 'secret' | 'sensitive_field'
export type PropertyInfo = NamedLabel & Described & {
  type: string; unit?: string; many?: true; optional?: true; choices?: NamedLabel[]
  /** Personal data. Mask the value before sending it to an outside service. */ pii?: PiiCategory
}
export type LinkInfo = NamedLabel & Described & {
  /** Every object the link can reach. */ to: string[]
  /** The shared concept it points to. */ interface?: string
  many?: true; optional?: true
  /** Declared on the other object. */ inverse?: true
}
export type ObjectActionInfo = NamedLabel & {
  creates?: true; from?: string[]; to?: string[]
  /** Fields and links the caller supplies. */ inputs: string[]
  /** Fields the business rules calculate. */ calculated?: string[]
  /** What the business rules require before accepting it. */ requires?: string[]
}
/** Supported input types for an agent-callable business fact. */
export type FactInputType = 'date' | 'text' | 'decimal' | 'integer' | 'boolean' | 'record'
/** An answer the business rules work out on request. It changes nothing. */
export type FactInfo = NamedLabel & Described & {
  /** Present when the fact answers about the visible collection of an object rather than one record. */
  scope?: 'collection'
  /** What the caller supplies. Required unless `optional` is true. */
  inputs: (NamedLabel & Described & { type: FactInputType; object?: string; optional?: true })[]
  /** The values in the answer. `field` is the Suite field that defines each one. */ returns: (PropertyInfo & { field: string })[]
}
export type ObjectInfo = ConceptInfo & {
  object: string; objectTypeId: string; tableId: string
  implements: string[]
  /** Objects a record usually has at least one of. A record without them is valid, but ask before assuming there are none. */
  expects?: string[]
  properties: PropertyInfo[]; links: LinkInfo[]
  /**
   * Fields that hold one value together, such as an amount and a currency as `money`. `parts` gives the field for each
   * part. Write them together: they are all filled or all empty, and the value's class must accept them.
   */
  values?: { name: string; type: string; parts: Record<string, string> }[]
  states: (NamedLabel & { group: string })[]
  actions: ObjectActionInfo[]
  facts: FactInfo[]
}
/** A screen section as the same conditions a caller could write itself. */
export type SectionInfo = NamedLabel & { blockId: string; object: string; where: Filter }
export type ApplicationInfo = NamedLabel & {
  installationId: string; suite: string; module: string
  objects: ObjectInfo[]; sections: SectionInfo[]
  /** Shared concepts the caller can search, with the objects that provide them. */
  interfaces: (ConceptInfo & { name: string; properties: string[]; objects: string[] })[]
}
export type ObjectModel = { applications: ApplicationInfo[] }

export type PerformAction = {
  installationId: string; object: string; action: string
  /** Omit it when the Action creates a record. */ id?: string
  expectedRevision: string | null
  values: Record<string, Value>
  requestId: string
}

export type HistoryEntry = {
  revision: string
  /** When the change was accepted, as an ISO time. */ at: string
  /**
   * Who acted. The label is absent for someone who is no longer a member or for an autonomous workload.
   * Agent calls also record `kind`, `protocol` (`'wag'` or `'mcp_oauth'`), `clientId` and `delegatedBy`.
   */
  actor: {
    id: string
    label?: string
    kind?: 'human' | 'workload'
    protocol?: 'wag' | 'mcp_oauth'
    clientId?: string
    delegatedBy?: string
  }
  action: NamedLabel
  /** The Action that created the record. */ creates?: true
  from: NamedLabel | null; to: NamedLabel | null
  /** Fields and links with a new value. Anything the caller may not read is absent. */
  changes: (NamedLabel & { before: Value; after: Value })[]
  /** The rule version that allowed it. */ policy?: { key: string; version: number }
  /** Authorized business-rule evaluation evidence captured when the Action ran. */
  ruleDecision?: {
    assignment: { id: string; version: number; from: string }
    semantics: number
    results: readonly { ruleId: string; key: string; status: string; actual?: unknown; expected?: unknown }[]
  }
  /** The record whose Action brought this change with it. */ cause?: { object: string; id: string; action: NamedLabel }
  /** The record that justified it. */ evidence?: string
}
/** Newest first. `complete` is false when the record existed before its first recorded change. */
export type ObjectHistory = { entries: HistoryEntry[]; complete: boolean }

/** Ask a governed question about one record, or omit `id` for a collection-scoped fact on `object`. */
export type AskFact = Omit<GetObject, 'id'> & { id?: string; fact: string; inputs: Record<string, Value> }
/** A rule that cannot decide says why. The caller must not fill the gap with a guess. */
export type FactAnswer =
  | { answered: true; values: Record<string, Value>; /** Every record the answer rests on. */ evidence: ObjectRecord[] }
  | { answered: false; reason: NamedLabel }

/** The boundary a host implements. It binds the caller, so a request carries no identity. */
export interface ObjectTransport {
  describe(input: { locale: Locale }): Promise<Result<ObjectModel>>
  find(input: FindObjects): Promise<Result<FoundObjects>>
  get(input: GetObject): Promise<Result<ObjectRecord>>
  ask(input: AskFact): Promise<Result<FactAnswer>>
  history(input: GetObject): Promise<Result<ObjectHistory>>
  perform(input: PerformAction): Promise<Result<ActionResult>>
}

/** The shape generated from the Suites for one object or interface. */
export type ObjectShape = {
  states: string
  properties: object
  /** The object or interface each link reaches. */ links: { [name: string]: { to: string; many: boolean } }
  /** The values each Action accepts. */ actions: object
}
export type Shapes = Record<string, ObjectShape>

/** Optional compile-time shapes of governed facts declared by an area, keyed by object and fact name. */
export type FactShape = Readonly<{ scope: 'record' | 'collection'; inputs: Readonly<Record<string, Value>> }>
export type FactShapes = Readonly<Record<string, Readonly<Record<string, FactShape>>>>

type Links<S extends Shapes, K extends keyof S> = S[K]['links']
type RangeOf<T> = T extends boolean ? never : ({ from: T; to?: T } | { from?: T; to: T }) | (T extends `${number}` ? never : T extends string ? { contains: string } : never)
type MatchOf<T> = T extends readonly (infer Item)[] ? Item | readonly Item[]
  : T | readonly T[] | null | RangeOf<T>

/** Conditions checked against the Suites while coding, through links to any depth. */
export type Where<S extends Shapes, K extends keyof S> = {
  id?: RecordId<Extract<K, string>> | readonly RecordId<Extract<K, string>>[]
  state?: S[K]['states'] | readonly S[K]['states'][]
  state_group?: string
} & { [P in keyof S[K]['properties']]?: MatchOf<NonNullable<S[K]['properties'][P]>> } &
  { [L in keyof Links<S, K>]?: RecordId<Links<S, K>[L]['to']> | readonly RecordId<Links<S, K>[L]['to']>[] | null | Where<S, Links<S, K>[L]['to'] & keyof S> }

export type TypedRecord<S extends Shapes, K extends keyof S> = Omit<ObjectRecord, 'id' | 'state' | 'values' | 'links' | 'actions'> & {
  id: RecordId<Extract<K, string>>
  state: S[K]['states'] | null
  values: { [P in keyof S[K]['properties']]?: S[K]['properties'][P] }
  links: { [L in keyof Links<S, K>]?: Links<S, K>[L]['many'] extends true ? RecordId<Links<S, K>[L]['to']>[] : RecordId<Links<S, K>[L]['to']> | null }
  actions: Extract<keyof S[K]['actions'], string>[]
}

type AskInput<S extends Shapes, F extends FactShapes> = keyof F extends never
  ? { [K in Extract<keyof S, string>]: Omit<AskFact, 'object' | 'id'> & { object: K; id?: RecordId<K> } }[Extract<keyof S, string>]
  : { [K in Extract<keyof F, keyof S & string>]: {
      [N in Extract<keyof F[K], string>]:
        F[K][N]['scope'] extends 'collection'
          ? { installationId: string; locale: Locale; object: K; fact: N; inputs: F[K][N]['inputs'] }
          : { installationId: string; locale: Locale; object: K; id: RecordId<K>; fact: N; inputs: F[K][N]['inputs'] }
    }[Extract<keyof F[K], string>] }[Extract<keyof F, keyof S & string>]

/** The objects of the installed Suites. A renamed field or a changed type fails to compile wherever it is used. */
export interface ObjectClient<S extends Shapes, F extends FactShapes = Readonly<Record<never, never>>> {
  describe(input: { locale: Locale }): Promise<Result<ObjectModel>>
  find<K extends Extract<keyof S, string>>(input: Omit<FindObjects, 'object' | 'where' | 'order'> & {
    object: K; where?: Where<S, NoInfer<K>>
    order?: { by: Extract<keyof S[NoInfer<K>]['properties'], string>; descending?: boolean }
  }): Promise<Result<{ objects: TypedRecord<S, K>[]; total: number }>>
  get<K extends Extract<keyof S, string>>(input: Omit<GetObject, 'object' | 'id'> & { object: K; id: RecordId<NoInfer<K>> }): Promise<Result<TypedRecord<S, K>>>
  ask(input: AskInput<S, F>): Promise<Result<FactAnswer>>
  history<K extends Extract<keyof S, string>>(input: Omit<GetObject, 'object' | 'id'> & { object: K; id: RecordId<NoInfer<K>> }): Promise<Result<ObjectHistory>>
  perform<K extends Extract<keyof S, string>, A extends Extract<keyof S[NoInfer<K>]['actions'], string>>(
    input: Omit<PerformAction, 'object' | 'action' | 'id' | 'values'> & { object: K; action: A; id?: RecordId<NoInfer<K>>; values: S[NoInfer<K>]['actions'][A] },
  ): Promise<Result<ActionResult>>
}
