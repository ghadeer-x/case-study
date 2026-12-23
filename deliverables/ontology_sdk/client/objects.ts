/**
 * Work with business objects by the names the Suites declare. The generated types cover every bundled object.
 * A caller that learns the names at run time, such as an agent, sends the same requests through the transport.
 * @module
 */
import type { AskFact, FactShapes, ObjectClient, ObjectTransport, FindObjects, GetObject, PerformAction, Shapes } from '#contracts/objects'
import type { SuiteObjects } from '#generated/suite_objects'
import { exchange } from '#transport/in_process'

export type * from '#contracts/objects'
export type * from '#contracts/suite_registry'
export type * from '#values/domain_types'
export type { SuiteObjects } from '#generated/suite_objects'

/** Copy only the declared inputs, so a request cannot carry a caller, a tenant or a role. */
export function createObjectTransport(host: ObjectTransport): ObjectTransport {
  return {
    describe: ({ locale }) => exchange({ locale }, request => host.describe(request)),
    find: ({ installationId, locale, object, where, order, limit, offset }: FindObjects) =>
      exchange({ installationId, locale, object, where, order, limit, offset }, request => host.find(request)),
    get: ({ installationId, locale, object, id }: GetObject) =>
      exchange({ installationId, locale, object, id }, request => host.get(request)),
    ask: ({ installationId, locale, object, id, fact, inputs }: AskFact) =>
      exchange({ installationId, locale, object, ...(id !== undefined && { id }), fact, inputs }, request => host.ask(request)),
    history: ({ installationId, locale, object, id }: GetObject) =>
      exchange({ installationId, locale, object, id }, request => host.history(request)),
    perform: ({ installationId, object, action, id, expectedRevision, values, requestId }: PerformAction) =>
      exchange({ installationId, object, action, id, expectedRevision, values, requestId }, request => host.perform(request)),
  }
}

/** The host checks names and values again, because a type disappears once the code runs. */
export function createObjectClient<S extends Shapes = SuiteObjects, F extends FactShapes = Readonly<Record<never, never>>>(
  host: ObjectTransport,
): ObjectClient<S, F> {
  return createObjectTransport(host) as unknown as ObjectClient<S, F>
}
