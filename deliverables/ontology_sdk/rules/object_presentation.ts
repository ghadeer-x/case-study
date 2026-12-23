/**
 * Presentation and UI affordance contracts for Suite objects: form option narrowing, titles, frozen receipts,
 * calculated tables and capture capabilities. Kept separate from core domain rules so business logic stays UI-free.
 * @module
 */
import type { ActionField, Result } from '#contracts/ontology_reader'
import type { ObjectRecord } from '#contracts/objects'
import type { SuiteObjects } from '#generated/suite_objects'
import type { ReportContract } from '#rules/action_policy'
import type { ObjectName, ObjectView, RuleScope, SuiteRecord } from '#rules/object_rules'

type LinkName<K extends ObjectName> = Extract<keyof SuiteObjects[K]['links'], string>
type FieldName<K extends ObjectName> = Extract<keyof SuiteObjects[K]['properties'], string>
type ActionName<K extends ObjectName> = Extract<keyof SuiteObjects[K]['actions'], string>
type Target<K extends ObjectName, L extends LinkName<K>> =
  SuiteObjects[K]['links'][L] extends { to: infer T extends ObjectName } ? SuiteRecord<T> : never

/** The form of one object. The engine applies it on submission too, so a choice it does not offer is refused. */
export type ObjectAffordance<K extends ObjectName> = Readonly<{
  /** Which records a form may offer for each link. The same choice is checked again on submission. */
  offers?: { [L in LinkName<K>]?: (target: Target<K, L>, current: SuiteRecord<K> | undefined) => boolean }
  /** Narrow or reshape the form fields for an action. Undefined withdraws it with no reason. */
  form?(scope: RuleScope<K>, fields: ActionField[], discovering: boolean): ActionField[] | undefined
}>

export type ObjectAffordances = { readonly [K in ObjectName]?: ObjectAffordance<K> }

/** Values shown as they were when an Action calculated them, whatever happened to the records since. */
export type Frozen = Readonly<{
  id: string
  values: ObjectRecord['values']
  links?: Readonly<Record<string, Frozen>>
}>

/** A dated table an area calculates in place of stored rows. */
export type ObjectReport = Readonly<{
  contract: ReportContract
  /** Columns the calculation adds, named by a word of the interface. */
  adds: readonly Readonly<{ id: string; label: string; kind: 'text' | 'date' }>[]
  available(view: ObjectView): boolean
  /** Cells by the paths of the contract and the names of the added columns. */
  rows(view: ObjectView, asOf: string): Result<{ id: string; cells: Record<string, string> }[]>
}>

/** A dated snapshot capture capability anchored to a root object's table. */
export type CaptureCapability = Readonly<{
  /** Qualified action name (e.g. 'credit_risk.exposure_check.measure_exposure'). */
  action: string
  available(view: ObjectView): boolean
}>

/** How an area presents its own objects, completely separate from domain business rules. */
export type ObjectDisplay = Readonly<{
  suite: string
  /**
   * What names an object without a title of its own, in order: its fields, and links by the name of the record they
   * reach. A part the person may not read is left out.
   */
  titles?: { [K in ObjectName]?: readonly (FieldName<K> | LinkName<K>)[] }
  /** Records shown from their receipt. One without a valid receipt is never shown. */
  frozen?: { [K in ObjectName]?: Readonly<{ action: ActionName<K>; read(evidence: unknown, id: string): Frozen | undefined }> }
  reports?: readonly ObjectReport[]
  /** Root objects from which an authorized snapshot-capture action can be launched. */
  captures?: { [K in ObjectName]?: CaptureCapability }
  /** Which choices and fields each form offers, per object. Checked again on submission. */
  affordances: ObjectAffordances
}>
