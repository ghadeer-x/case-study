/**
 * The contracts a Suite's UI builds against, so a Suite ships as packages and never as app code.
 * Rules:
 * - Types only. The host implements every contract and authorizes every read before a Suite sees it.
 * - Nothing here names an app area. The app's composition turns a Suite package's exports into its plugin entries.
 * @module
 */
export type { BatchRequest, BatchResult, BatchStep, StepValue } from '#sdk/record_batch'
export type { Screen, ScreenSection, ScreenText } from '#sdk/screens'
export type { Citation, SearchScope, StructuredResult } from '#sdk/search'
export type { PolicySample, PolicySampleContributor } from '#sdk/policy_samples'
export type { DomainTable, ForeignKey, JoinTable, SuiteTables } from '#sdk/tables'
