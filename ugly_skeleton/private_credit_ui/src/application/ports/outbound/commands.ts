/** Commands requested by the Private Credit controls. The host owns authorization and the write transaction. @module */
import type { ActionRequest, Reason } from '@a27/ontology-sdk'

type Commitment = Pick<ActionRequest, 'installationId' | 'objectTypeId' | 'actionId' | 'values'> & { ref: string }
export type AllocationRequest = Readonly<{ requestId: string; steps: readonly Commitment[] }>
export type AllocationResult = { ok: true } | { ok: false; error: string; reasons?: readonly Reason[] }
export type AllocateCommitments = (request: AllocationRequest) => Promise<AllocationResult>
