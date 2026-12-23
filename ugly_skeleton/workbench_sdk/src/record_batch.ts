/** A batch creates related records in one transaction. @module */
import type { ActionResult, Reason, Value } from '@a27/ontology-sdk'

/** A value, or the record that an earlier step of the same batch creates. */
export type StepValue = Value | Readonly<{ ref: string }>

export type BatchStep = Readonly<{
  /** Names the created record for later steps and in a refusal. Unique within the batch. */
  ref: string
  installationId: string
  objectTypeId: string
  actionId: string
  values: Readonly<Record<string, StepValue>>
}>

export type BatchRequest = Readonly<{ requestId: string; steps: readonly BatchStep[] }>

export type BatchResult =
  | { ok: true; value: Record<string, ActionResult> }
  /** `step` names the refused step, or is absent when the batch itself is malformed. */
  | { ok: false; error: string; step?: string; /** Why a business rule refused that step. */ reasons?: readonly Reason[] }
