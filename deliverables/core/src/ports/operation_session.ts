/** Authority and receipt handling lent to one operation by the transaction host. @module */
import type { Actor, Identity } from '../primitives/actor.js'
import type { IdempotencyStatus } from '../primitives/idempotency.js'

export type Refusal = { ok:false; error:'invalid'|'denied'|'stale'|'unavailable' }
export type Outcome = {ok:true; value:unknown} | {ok:false; error:unknown}

export interface OperationSession<P extends Identity> {
  readonly principal: P & Actor
  /** Call after authorizing the operation. The receipt claim and the write share the current transaction. */
  once<
    I extends { requestId:string },
    R extends { request_hash:string; status?: IdempotencyStatus },
    Saved extends Outcome,
    Fresh extends Outcome,
  >(
    request:I,
    find:(actor:string,id:string) => Promise<R | undefined>,
    replay:(receipt:R) => Saved,
    perform:(requestHash:string) => Promise<Fresh>,
    claim?:(actor:string,id:string,requestHash:string) => Promise<void>,
  ): Promise<Saved | Fresh | Refusal>
}
