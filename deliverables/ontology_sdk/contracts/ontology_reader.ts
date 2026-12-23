/** Read-only projections shared by Database and Ontology consumers. @module */
export type Locale = 'en' | 'ar'
export type Issue = 'denied' | 'unsupported' | 'stale' | 'unavailable' | 'invalid'
/** Why a business rule refuses, in the area's own words. The key stays the same when the wording changes. */
export type Reason = Readonly<{ key: string; label: Readonly<Record<Locale, string>> }>
export type Refused = { ok: false; error: Issue; /** Absent when the refusal is not a business rule's. */ reasons?: readonly Reason[] }
export type Result<T> = { ok: true; value: T } | Refused
export type ModelKind = 'objects' | 'properties' | 'relationships' | 'actions' | 'states'
export type Column = {
  id: string
  label: string
  kind: 'text' | 'number' | 'boolean' | 'date' | 'collection'
  /** Permitted graph node IDs in projection order. */
  path?: string[]
  filterable?: boolean
  sortable?: boolean
}
export type Descriptor = {
  id: string
  installationId: string
  application: string
  suite: string
  kind: ModelKind | 'block' | 'type'
  label: string
  columns: Column[]
  modelRoot?: string
  /** Authorized form discovery for this block. A calculated row cannot identify an editable record. */
  actionTarget?: { objectTypeId: string; rows: boolean }
  /** A dated projection accepts a reporting date. */
  asOf?: boolean
  /** Qualified action (e.g. 'blueprint.object.action') that captures a dated snapshot from rows of this table. */
  capture?: string
}
/** A permitted application block in authored Page order. Unsupported viewers omit tableId. */
export type ApplicationSection = { blockId: string; label: string; layout: string; tableId?: string; linkedTables?: string[]; work?: WorkView }
export type ApplicationPage = {
  suiteId: string
  suite: string
  applicationId: string
  application: string
  installationId: string
  sections: ApplicationSection[]
}
export type Catalog = { revision: string; tables: Descriptor[]; applications: ApplicationPage[] }
export type Value = string | boolean | number | null | Value[] | { [key: string]: Value }
/** Authorized declaration labels only. A criterion never contains a record evaluation. */
export type ActionCriterion = {
  label: string; rationale?: string
}
export type ActionDetails = {
  from: string[]; to: string[]
  /** Roles that declare the permission. No membership or effective grants are implied. */
  roles: string[]
  writes: string[]; derived: string[]
  criteria: ActionCriterion[]
  calculation?: string
  requiresAction?: string[]
}
/** An ordered, permitted field. Only direct properties can match a named Action input. */
export type RecordPageField = {
  id: string
  name?: string
  label: string
  kind: Column['kind'] | 'relationship'
  value: Value
  /** The value already appears as the heading. */
  title?: true
}
/** A projection of the original record. The installation scopes access to this read. */
export type RecordPage = {
  installationId: string
  objectTypeId: string
  recordId: string
  revision: string | null
  objectType: string
  heading: string
  state?: string
  fields: RecordPageField[]
}
export type Row = {
  id: string
  cells: Record<string, Value>
  /** Read-only facts about the record's accepted revisions. Times are milliseconds since the epoch. */
  system?: {
    createdAt?: number; createdBy?: string; createdFrom?: string
    updatedAt?: number; lastEditedBy?: string
  }
  /** Returned only by get for an authorized model action in this installation. */
  actionDetails?: ActionDetails
  /** Returned only by get for a record belonging to the authorized table. */
  recordPage?: RecordPage
  /** Direct property IDs in this grid. Recheck the action and revision before editing. */
  edit?: { actionId: string; objectTypeId: string; expectedRevision: string | null; columns: string[] }
  /** Optional destinations for the model graph and an authorized record table. */
  modelRoot?: string
  tableId?: string
}
export type Page = { rows: Row[]; total?: number; cursor?: string }
export type GraphNode = {
  id: string
  label: string
  lines?: string[]
  tableId?: string
  rowId?: string
}
export type Marker = 'none' | 'arrow' | 'one' | 'many' | 'zero_or_one' | 'zero_or_many' | 'one_or_many'
export type GraphEdge = {
  id: string
  from: string
  to: string
  label: string
  kind: string
  start?: Marker
  end?: Marker
}
export type Graph = { nodes: GraphNode[]; edges: GraphEdge[]; cursor?: string }
export type Describe = { locale: Locale }
export type Scope = Describe & { revision: string; tableId: string }
export type FilterOp = 'is' | 'is_not' | 'contains' | 'lt' | 'gt' | 'lte' | 'gte' | 'is_empty' | 'is_not_empty'
export type QueryFilter = {
  columnId: string
  op?: FilterOp
  value: string | number | boolean | null | { amount: string; currency: string }
}
export type Query = Scope & {
  asOf?: string
  search?: string
  filters?: QueryFilter[]
  order?: { columnId: string; descending?: boolean }
  cursor?: string
  limit?: number
}
export type Get = Scope & { rowId: string; asOf?: string }
export type Traverse = Scope & {
  mode: 'model' | 'record'
  /** Model node ID or record ID. */
  root: string
  direction?: 'in' | 'out' | 'both'
  kinds?: string[]
  cursor?: string
  expanded?: boolean
}
export interface OntologyReader {
  describe(input: Describe): Promise<Result<Catalog>>
  query(input: Query): Promise<Result<Page>>
  get(input: Get): Promise<Result<Row>>
  traverse(input: Traverse): Promise<Result<Graph>>
}

/** Authorized business tables. A Library entry uses its application's existing filtered section. */
export type DataTable = Descriptor & {
  libraryKind?: 'all_material' | 'excerpts'
  /** Authorized parent lookup for an excerpt in this installation. */
  libraryTableId?: string
}
export type TableList = Describe & { search?: string; limit?: number; cursor?: string; library?: boolean }
export type TableEntry = Pick<DataTable, 'id' | 'kind' | 'installationId' | 'label' | 'application' | 'libraryKind' | 'libraryTableId'>
export type TablePage = { revision: string; items: TableEntry[]; total: number; cursor?: string }
export interface DataReader extends OntologyReader {
  listTables(input: TableList): Promise<Result<TablePage>>
  describeTable(input: Describe & { tableId: string }): Promise<Result<{ revision: string; table: DataTable }>>
}

/** All mutation targets are scoped to one installation. The host supplies authority. */
export type ActionTarget = { installationId: string; objectTypeId: string; recordId?: string }
export type ActionField = {
  name: string; label: string; kind: string; required: boolean
  many?: boolean
  options?: { id: string; label: string }[]
  value?: Value
}
export type ActionSpec = {
  id: string; name: string; label: string; fields: ActionField[]; expectedRevision: string | null
}
/** An Action the caller may ask for on this record, that a business rule refuses for now. */
export type BlockedAction = { id: string; name: string; label: string; reasons: readonly Reason[] }
export type ActionRequest = ActionTarget & {
  actionId: string; values: Record<string, Value>; expectedRevision: string | null; requestId: string
}
export type ActionResult = {
  recordId: string; revisionId: string
  /** Another record that the same Action created, such as a review of what contradicts it. */ created?: { object: string; recordId: string }
}
export interface OntologyActions {
  availableActions(input: ActionTarget & { locale: Locale }): Promise<Result<ActionSpec[]>>
  executeAction(input: ActionRequest): Promise<Result<ActionResult>>
}

export type WorkView = 'inbox' | 'assigned_to_me' | 'today' | 'upcoming' | 'overdue' | 'completed' | 'calendar'
export type WorkStep = {
  id: string; label: string; version: number; step: string
  intent: 'start' | 'approve' | 'act' | 'waiting' | 'done' | 'rejected'
  actionId?: string; target?: ActionTarget
}
export type WorkItem = {
  target: ActionTarget; title: string; source: string; state: string; closed: boolean
  date?: string; end?: string; dateKind?: 'due' | 'scheduled' | 'date'
  assignee?: string; reminder?: 'due' | 'overdue' | 'escalated'; workflow?: WorkStep
}
export type WorkPage = { items: WorkItem[]; create?: ActionTarget; today: string; timeZone: string }
export type WorkRequest = { installationId: string; blockId: string; locale: Locale }
export type Advance = {
  target: ActionTarget; workflowId: string; version: number; step: string
  decision: 'start' | 'approve' | 'reject' | 'act'; action?: ActionRequest
}
export interface WorkClient extends OntologyActions {
  /** What the caller may do here once the reasons are settled. An Action they have no grant for is never listed. */
  blockedActions(input: ActionTarget & { locale: Locale }): Promise<Result<BlockedAction[]>>
  work(input: WorkRequest): Promise<Result<WorkPage>>
  advance(input: Advance): Promise<Result<boolean>>
}
