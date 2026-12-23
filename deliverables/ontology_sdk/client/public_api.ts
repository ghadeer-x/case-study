/**
 * A session can read only through its host's transport. Caller identity and permissions
 * belong to that transport and cannot be supplied by a command or a table.
 * @module
 */
import type { DataReader, OntologyReader, Scope, WorkClient, ActionTarget, ActionRequest } from '#contracts/ontology_reader'
import { exchange } from '#transport/in_process'

export type * from '#contracts/ontology_reader'
export {
  appErrorToRefusal,
  refusalToAppError,
  toAppResult,
  toOntologyResult,
} from '#contracts/result_bridge'

const scope = ({ locale, revision, tableId }: Scope) => ({ locale, revision, tableId })

export function createOntologyClient(transport: DataReader): DataReader
export function createOntologyClient(transport: OntologyReader): OntologyReader
export function createOntologyClient(transport: OntologyReader | DataReader): OntologyReader | DataReader {
  const reader: OntologyReader = {
    describe: ({ locale }) => exchange({ locale }, request => transport.describe(request)),
    query: input => {
      const { search, filters, order, cursor, limit } = input
      return exchange({
        ...scope(input), search, filters, order, cursor, limit, ...(input.asOf !== undefined && { asOf:input.asOf }),
      }, request => transport.query(request))
    },
    get: input => exchange({ ...scope(input), rowId: input.rowId, ...(input.asOf !== undefined && { asOf:input.asOf }) }, request => transport.get(request)),
    traverse: input => {
      const { mode, root, direction, kinds, cursor, expanded } = input
      return exchange({
        ...scope(input), mode, root, direction, kinds, cursor, expanded,
      }, request => transport.traverse(request))
    },
  }
  if (!('listTables' in transport)) return reader
  return {
    ...reader,
    listTables: ({ locale, search, limit, cursor, library }) =>
      exchange({ locale, search, limit, cursor, library }, request => transport.listTables(request)),
    describeTable: ({ locale, tableId }) => exchange({ locale, tableId }, request => transport.describeTable(request)),
  }
}

/** Work commands never take a caller-provided principal, clock or tenant. */
export function createWorkClient(transport: WorkClient): WorkClient {
  const target = ({ installationId, objectTypeId, recordId }: ActionTarget): ActionTarget =>
    ({ installationId, objectTypeId, ...(recordId !== undefined && { recordId }) })
  const action = (input: ActionRequest): ActionRequest => ({
    ...target(input), actionId: input.actionId, values: input.values,
    expectedRevision: input.expectedRevision, requestId: input.requestId,
  })
  return {
    work: ({ blockId, installationId, locale }) =>
      exchange({ blockId, installationId, locale }, request => transport.work(request)),
    availableActions: input => exchange({ ...target(input), locale: input.locale },
      request => transport.availableActions(request)),
    blockedActions: input => exchange({ ...target(input), locale: input.locale },
      request => transport.blockedActions(request)),
    executeAction: input => exchange(action(input), request => transport.executeAction(request)),
    advance: input => exchange({
      target: target(input.target), workflowId: input.workflowId, step: input.step,
      version: input.version, decision: input.decision, ...(input.action && { action: action(input.action) }),
    }, request => transport.advance(request)),
  }
}
