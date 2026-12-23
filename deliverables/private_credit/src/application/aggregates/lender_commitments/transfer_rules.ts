/**
 * Transfer rule contract and outbound port binding Private Credit transfers to Rules Management.
 * All 17 ledger guards run first. Configurable business rules can only restrict an otherwise valid transfer.
 * Object names, actions, choices, and read sets are compile-time verified against generated `SuiteObjects`.
 * This file is an ugly skeleton built only to practice the idea of configurable tenant limits for Stage 4 transfers.
 * @module
 */
import type { RuleContract, RuleVersion } from '@a27/business-rules'
import type { SuiteObjects } from '@a27/ontology-sdk/suite'
import { isCurrencyCode, type CurrencyCode } from '@a27/ontology-sdk/values'

type TransferObject = 'lender_commitments.commitment_transfer' & keyof SuiteObjects
type FacilityObject = 'facilities.facility' & keyof SuiteObjects
type TransferAction = Extract<keyof SuiteObjects[TransferObject]['actions'], 'transfer_commitment'>
type TransferField = Extract<keyof SuiteObjects[TransferObject]['properties'] | keyof SuiteObjects[TransferObject]['links'], string>
type FacilityField = Extract<keyof SuiteObjects[FacilityObject]['properties'] | keyof SuiteObjects[FacilityObject]['links'], string>
type DrawStructureChoice = NonNullable<SuiteObjects[FacilityObject]['properties']['draw_structure']>

const TRANSFER_OBJECT: TransferObject = 'lender_commitments.commitment_transfer'
const TRANSFER_ACTION: TransferAction = 'transfer_commitment'
const FACILITY_OBJECT: FacilityObject = 'facilities.facility'
const DRAW_STRUCTURE_CHOICES: readonly DrawStructureChoice[] = Object.freeze(['term', 'revolving'] as const)
const TRANSFER_READS: readonly TransferField[] = Object.freeze(['amount', 'currency', 'effective_date', 'source_commitment'] as const)
const FACILITY_READS: readonly FacilityField[] = Object.freeze(['draw_structure'] as const)

export const TRANSFER_RULE_ACTION = `${TRANSFER_OBJECT}.${TRANSFER_ACTION}` as const

export type AssignedTransferRule = Readonly<{
  id: string
  version: number
  from: string
  published: RuleVersion
}>

export interface TransferRuleResolver {
  resolve(facilityId: string, on: string): AssignedTransferRule | undefined
}

/** Build the typed business-rules contract for a commitment transfer denominated in `currency`. */
export function transferRuleContract(currency: CurrencyCode): RuleContract {
  return {
    action: TRANSFER_RULE_ACTION,
    facts: [
      { id: 'transferred', source: `${TRANSFER_OBJECT}.transferred`, version: 1, type: 'money', currency },
      { id: 'draw_structure', source: `${FACILITY_OBJECT}.draw_structure`, version: 1, type: 'choice', choices: DRAW_STRUCTURE_CHOICES },
    ],
  }
}

/** Declarative metadata validated by Suite Management at release activation and reopen. */
export const transferRuleDescriptor = Object.freeze({
  object: TRANSFER_OBJECT,
  action: TRANSFER_ACTION,
  application: 'application:servicing_desk',
  subject: Object.freeze({
    blueprint: 'facilities',
    object: 'facility',
    currencyProperty: 'currency' satisfies FacilityField,
    qualifierProperty: 'draw_structure' satisfies FacilityField,
  }),
  facts: Object.freeze([
    Object.freeze({ id: 'transferred', source: `${TRANSFER_OBJECT}.transferred`, version: 1, type: 'money' as const }),
    Object.freeze({ id: 'draw_structure', source: `${FACILITY_OBJECT}.draw_structure`, version: 1, type: 'choice' as const, choices: DRAW_STRUCTURE_CHOICES }),
  ]),
  reads: Object.freeze({
    [TRANSFER_OBJECT]: TRANSFER_READS,
    [FACILITY_OBJECT]: FACILITY_READS,
  }),
  contractFor(currency: string): RuleContract | undefined {
    return isCurrencyCode(currency) ? transferRuleContract(currency) : undefined
  },
})
