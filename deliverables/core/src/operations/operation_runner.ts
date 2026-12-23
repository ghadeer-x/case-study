/**
 * Run an application operation against a verified actor and one Unit of Work.
 * The transaction owns rollback and audit persistence, including for nested operations.
 * A handler rechecks its grants before consulting the actor's idempotency receipt.
 * @module
 */
import type { UnitOfWork } from '../ports/unit_of_work.js'
import { sameActor, type Actor, type Identity } from '../primitives/actor.js'
import { hashRequest } from '../primitives/idempotency.js'
import type { OperationSession, Outcome, Refusal } from '../ports/operation_session.js'

const stale = {ok:false, error:'stale'} as const
const denied = {ok:false, error:'denied'} as const

// Compare identity snapshots, ignoring object key order while preserving list order.
function equal(left:unknown, right:unknown):boolean {
  if (left === right) return true
  if (Array.isArray(left)) return Array.isArray(right) && left.length === right.length &&
    left.every((entry,index) => equal(entry,right[index]))
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object' || Array.isArray(right)) return false
  const a = Object.entries(left).filter(([,value]) => value !== undefined)
  return a.length === Object.values(right).filter(value => value !== undefined).length &&
    a.every(([key,value]) => Object.hasOwn(right,key) && equal(value,Reflect.get(right,key)))
}

function session<P extends Identity>(principal:P & Actor): OperationSession<P> {
  return {
    principal,
    async once(request, find, replay, perform, claim) {
      if (typeof request.requestId !== 'string' || !request.requestId.trim()) return {ok:false,error:'invalid'} as const
      const requestHash = hashRequest(request)
      const prior = await find(principal.actorId, request.requestId)
      if (prior) {
        if (prior.request_hash !== requestHash || prior.status === 'in_progress') return stale
        return replay(prior)
      }
      if (claim) await claim(principal.actorId, request.requestId, requestHash)
      return perform(requestHash)
    },
  }
}

export function createOperationRunner<R extends { readonly actor?:Actor }, W extends R, P extends Identity>(
  unit:UnitOfWork<R,W>, current:() => P | undefined,
) {
  type Handler<C,T> = (context:C, session:OperationSession<P>) => Promise<T>
  async function run<C extends R,T extends Outcome>(
    transact:(work:(tx:C) => Promise<T | Refusal>) => Promise<T | Refusal>, handle:Handler<C,T>,
  ):Promise<T | Refusal> {
    try {
      const caller = current()
      if (!caller?.actorId) return denied
      const identity = structuredClone(caller)
      return await transact(async tx => {
        const actor = tx.actor
        if (!actor || !sameActor(actor,identity)) return denied
        if (!equal(identity,current())) return stale
        const result = await handle(tx,session({...identity,actorId:actor.actorId}))
        // A refusal here is still inside the unit of work, before its audit and commit.
        return equal(identity,current()) ? result : stale
      })
    } catch {
      return {ok:false,error:'unavailable'}
    }
  }
  return {
    execute<Input,T extends Outcome>(input:Input,
      handle:(context:W, session:OperationSession<P>, input:Input) => Promise<T>): Promise<T | Refusal> {
      // Capture nested values before waiting for the transaction. Forms may change immediately.
      let copy:Input
      try { copy = structuredClone(input) }
      catch { return Promise.resolve({ok:false,error:'invalid'}) }
      return run<W,T>(work => unit.execute(work),(tx,scope) => handle(tx,scope,copy))
    },
    read<T extends Outcome>(handle:Handler<R,T>) {
      return run<R,T>(work => unit.executeReadOnly(work),handle)
    },
  }
}
