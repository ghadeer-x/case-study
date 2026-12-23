/**
 * Compile-time verified Dexie/logical tables for the Credit Funds Suite (`investments` and `accounting`).
 * @module
 */
import type { SuiteObjects } from '@a27/ontology-sdk/suite'

type ObjectKey = Extract<keyof SuiteObjects, `${string}.${string}`>
type SplitKey<K extends ObjectKey> = K extends `${infer B}.${infer O}` ? { blueprint: B; object: O } : never
type ColumnKey<K extends ObjectKey> =
  | Extract<keyof SuiteObjects[K]['properties'], string>
  | Extract<keyof SuiteObjects[K]['links'], string>
  | ([SuiteObjects[K]['states']] extends [never] ? never : 'state')
type SingleLinkKey<K extends ObjectKey> = {
  [L in Extract<keyof SuiteObjects[K]['links'], string>]: SuiteObjects[K]['links'][L] extends { many: false } ? L : never
}[Extract<keyof SuiteObjects[K]['links'], string>]

type VerifiedForeignKey<K extends ObjectKey> = Readonly<{
  column: SingleLinkKey<K>
  cardinality: 'one_to_one' | 'many_to_one'
  targets: readonly ObjectKey[]
  diagramLinks?: boolean
}>

type VerifiedDomainTable = {
  [K in ObjectKey]: Readonly<SplitKey<K> & {
    table: K
    perUser?: boolean
    stateful?: [SuiteObjects[K]['states']] extends [never] ? never : true
    indexes: readonly ColumnKey<K>[]
    fks: readonly VerifiedForeignKey<K>[]
  }>
}[ObjectKey]

export const creditFundsTables = {
  domain: [
    {
      blueprint: 'investments',
      object: 'fund',
      table: 'investments.fund',
      stateful: true,
      indexes: ['state', 'currency', 'fund_start_date', 'fund_end_date', 'external_ref'],
      fks: [],
    },
    {
      blueprint: 'investments',
      object: 'portfolio',
      table: 'investments.portfolio',
      indexes: ['fund', 'strategy', 'currency', 'external_ref'],
      fks: [{ column: 'fund', cardinality: 'many_to_one', targets: ['investments.fund'] }],
    },
    {
      blueprint: 'investments',
      object: 'portfolio_acquisition',
      table: 'investments.portfolio_acquisition',
      indexes: ['portfolio', 'acquisition_originator', 'acquisition_servicer', 'acquisition_date', 'effective_date', 'currency'],
      fks: [
        { column: 'portfolio', cardinality: 'many_to_one', targets: ['investments.portfolio'] },
        { column: 'acquisition_originator', cardinality: 'many_to_one', targets: ['directory.organization'] },
        { column: 'acquisition_servicer', cardinality: 'many_to_one', targets: ['directory.organization'] },
        { column: 'acquisition_source', cardinality: 'many_to_one', targets: ['source_material.material'] },
      ],
    },
    {
      blueprint: 'investments',
      object: 'investment_position',
      table: 'investments.investment_position',
      stateful: true,
      indexes: ['state', 'portfolio', 'acquisition', 'acquisition_mode', 'effective_date', 'currency'],
      fks: [
        { column: 'portfolio', cardinality: 'many_to_one', targets: ['investments.portfolio'] },
        { column: 'acquisition', cardinality: 'many_to_one', targets: ['investments.portfolio_acquisition'] },
      ],
    },
    {
      blueprint: 'investments',
      object: 'position_right',
      table: 'investments.position_right',
      indexes: ['position', 'right_contract', 'effective_date', 'end_date'],
      fks: [
        { column: 'position', cardinality: 'many_to_one', targets: ['investments.investment_position'] },
        { column: 'right_contract', cardinality: 'many_to_one', targets: ['financing_servicing.financing_contract'] },
      ],
    },
    {
      blueprint: 'investments',
      object: 'position_valuation',
      table: 'investments.position_valuation',
      indexes: ['position', 'as_of', 'currency', 'ifrs9_stage', 'valuation_method'],
      fks: [
        { column: 'position', cardinality: 'many_to_one', targets: ['investments.investment_position'] },
      ],
    },
    {
      blueprint: 'accounting',
      object: 'accounting_book',
      table: 'accounting.accounting_book',
      indexes: ['book_fund', 'book_entity', 'currency', 'accounting_standard'],
      fks: [
        { column: 'book_fund', cardinality: 'many_to_one', targets: ['investments.fund'] },
        { column: 'book_entity', cardinality: 'many_to_one', targets: ['directory.organization'] },
      ],
    },
    {
      blueprint: 'accounting',
      object: 'account',
      table: 'accounting.account',
      indexes: ['book', 'account_code', 'account_class', 'normal_balance'],
      fks: [{ column: 'book', cardinality: 'many_to_one', targets: ['accounting.accounting_book'] }],
    },
    {
      blueprint: 'accounting',
      object: 'journal_entry',
      table: 'accounting.journal_entry',
      stateful: true,
      indexes: ['state', 'book', 'reverses', 'accounting_date', 'effective_date', 'currency', 'posting_contract', 'posting_receipt', 'posting_acquisition', 'posting_valuation'],
      fks: [
        { column: 'book', cardinality: 'many_to_one', targets: ['accounting.accounting_book'] },
        { column: 'reverses', cardinality: 'many_to_one', targets: ['accounting.journal_entry'] },
        { column: 'posting_contract', cardinality: 'many_to_one', targets: ['financing_servicing.financing_contract'] },
        { column: 'posting_receipt', cardinality: 'many_to_one', targets: ['financing_servicing.receipt'] },
        { column: 'posting_acquisition', cardinality: 'many_to_one', targets: ['investments.portfolio_acquisition'] },
        { column: 'posting_valuation', cardinality: 'many_to_one', targets: ['investments.position_valuation'] },
      ],
    },
    {
      blueprint: 'accounting',
      object: 'journal_line',
      table: 'accounting.journal_line',
      indexes: ['entry', 'account', 'side', 'currency'],
      fks: [
        { column: 'entry', cardinality: 'many_to_one', targets: ['accounting.journal_entry'] },
        { column: 'account', cardinality: 'many_to_one', targets: ['accounting.account'] },
      ],
    },
  ],
  joins: [],
} as const satisfies Readonly<{ domain: readonly VerifiedDomainTable[]; joins: readonly never[] }>
