/**
 * The typed tables of the Private Credit Suite: facilities, monitoring, servicing, commitments and credit risk.
 * Every table name, blueprint/object pair, stateful flag, indexed column, FK column/target, and join relationship
 * is compile-time verified against generated `SuiteObjects`.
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
type ManyLinkKey<K extends ObjectKey> = {
  [L in Extract<keyof SuiteObjects[K]['links'], string>]: SuiteObjects[K]['links'][L] extends { many: true } ? L : never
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

type VerifiedJoinTable = {
  [K in ObjectKey]: [ManyLinkKey<K>] extends [never] ? never : Readonly<{
    table: string
    sourceTable: K
    relationship: ManyLinkKey<K>
    targetTables: readonly ObjectKey[]
    properties?: readonly string[]
  }>
}[ObjectKey]

export const creditTables = {
  domain: [
    {
      blueprint: 'facilities',
      object: 'agreement',
      table: 'facilities.agreement',
      stateful: true,
      indexes: ['state', 'agreement_source', 'agreement_date', 'document_revision'],
      fks: [{ column: 'agreement_source', cardinality: 'many_to_one', targets: ['source_material.material'] }],
    },
    {
      blueprint: 'facilities',
      object: 'agreement_party',
      table: 'facilities.agreement_party',
      stateful: true,
      indexes: ['state', 'agreement', 'party', 'role'],
      fks: [
        { column: 'agreement', cardinality: 'many_to_one', targets: ['facilities.agreement'] },
        { column: 'party', cardinality: 'many_to_one', targets: ['directory.organization'] },
      ],
    },
    {
      blueprint: 'facilities',
      object: 'facility',
      table: 'facilities.facility',
      stateful: true,
      indexes: ['state', 'agreement', 'draw_structure', 'currency', 'maturity_date'],
      fks: [{ column: 'agreement', cardinality: 'many_to_one', targets: ['facilities.agreement'] }],
    },
    {
      blueprint: 'facilities',
      object: 'pricing_term',
      table: 'facilities.pricing_term',
      indexes: ['agreement', 'facility', 'rate_type'],
      fks: [
        { column: 'agreement', cardinality: 'many_to_one', targets: ['facilities.agreement'] },
        { column: 'facility', cardinality: 'many_to_one', targets: ['facilities.facility'] },
      ],
    },
    {
      blueprint: 'facilities',
      object: 'margin_step',
      table: 'facilities.margin_step',
      indexes: ['pricing_term'],
      fks: [{ column: 'pricing_term', cardinality: 'many_to_one', targets: ['facilities.pricing_term'] }],
    },
    {
      blueprint: 'facilities',
      object: 'covenant',
      table: 'facilities.covenant',
      indexes: ['agreement', 'facility', 'metric', 'operator', 'frequency'],
      fks: [
        { column: 'agreement', cardinality: 'many_to_one', targets: ['facilities.agreement'] },
        { column: 'facility', cardinality: 'many_to_one', targets: ['facilities.facility'] },
      ],
    },
    {
      blueprint: 'facilities',
      object: 'covenant_limit',
      table: 'facilities.covenant_limit',
      indexes: ['covenant', 'amendment', 'overrides', 'effective_date', 'end_date'],
      fks: [
        { column: 'covenant', cardinality: 'many_to_one', targets: ['facilities.covenant'] },
        { column: 'amendment', cardinality: 'many_to_one', targets: ['facilities.amendment'] },
        { column: 'overrides', cardinality: 'many_to_one', targets: ['facilities.covenant_limit'] },
      ],
    },
    {
      blueprint: 'facilities',
      object: 'security',
      table: 'facilities.security',
      indexes: ['agreement', 'facility', 'security_type'],
      fks: [
        { column: 'agreement', cardinality: 'many_to_one', targets: ['facilities.agreement'] },
        { column: 'facility', cardinality: 'many_to_one', targets: ['facilities.facility'] },
      ],
    },
    {
      blueprint: 'facilities',
      object: 'amendment',
      table: 'facilities.amendment',
      indexes: ['agreement', 'amendment_source', 'letter_date', 'effective_date', 'end_date', 'document_revision'],
      fks: [
        { column: 'agreement', cardinality: 'many_to_one', targets: ['facilities.agreement'] },
        { column: 'amendment_source', cardinality: 'many_to_one', targets: ['source_material.material'] },
      ],
    },
    {
      blueprint: 'facilities',
      object: 'term_change',
      table: 'facilities.term_change',
      indexes: ['amendment', 'pricing_term', 'facility', 'changed_term', 'effective_date', 'end_date'],
      fks: [
        { column: 'amendment', cardinality: 'many_to_one', targets: ['facilities.amendment'] },
        { column: 'pricing_term', cardinality: 'many_to_one', targets: ['facilities.pricing_term'] },
        { column: 'facility', cardinality: 'many_to_one', targets: ['facilities.facility'] },
      ],
    },
    {
      blueprint: 'facilities',
      object: 'term_evidence',
      table: 'facilities.term_evidence',
      indexes: ['agreement', 'amendment', 'evidence_source', 'subject', 'field', 'page', 'document_revision'],
      fks: [
        { column: 'agreement', cardinality: 'many_to_one', targets: ['facilities.agreement'] },
        { column: 'amendment', cardinality: 'many_to_one', targets: ['facilities.amendment'] },
        { column: 'evidence_source', cardinality: 'many_to_one', targets: ['source_material.material'] },
        {
          column: 'subject',
          cardinality: 'many_to_one',
          diagramLinks: false,
          targets: [
            'facilities.agreement', 'facilities.agreement_party', 'facilities.facility',
            'facilities.pricing_term', 'facilities.margin_step', 'facilities.covenant',
            'facilities.covenant_limit', 'facilities.security', 'facilities.amendment', 'facilities.term_change',
          ],
        },
      ],
    },
    {
      blueprint: 'facilities',
      object: 'review_item',
      table: 'facilities.review_item',
      stateful: true,
      indexes: ['state', 'agreement', 'facility', 'evidence', 'subject', 'decision', 'reviewer'],
      fks: [
        { column: 'agreement', cardinality: 'many_to_one', targets: ['facilities.agreement'] },
        { column: 'facility', cardinality: 'many_to_one', targets: ['facilities.facility'] },
        { column: 'evidence', cardinality: 'many_to_one', targets: ['facilities.term_evidence'] },
        {
          column: 'subject',
          cardinality: 'many_to_one',
          diagramLinks: false,
          targets: [
            'facilities.agreement', 'facilities.agreement_party', 'facilities.facility',
            'facilities.pricing_term', 'facilities.margin_step', 'facilities.covenant',
            'facilities.covenant_limit', 'facilities.security', 'facilities.amendment', 'facilities.term_change',
          ],
        },
      ],
    },
    {
      blueprint: 'covenant_monitoring',
      object: 'compliance_certificate',
      table: 'covenant_monitoring.compliance_certificate',
      indexes: ['certificate_agreement', 'period_end', 'document_revision'],
      fks: [{ column: 'certificate_agreement', cardinality: 'many_to_one', targets: ['facilities.agreement'] }],
    },
    {
      blueprint: 'covenant_monitoring',
      object: 'covenant_test',
      table: 'covenant_monitoring.covenant_test',
      stateful: true,
      indexes: ['state', 'certificate', 'tested_covenant', 'applied_limit', 'test_date', 'outcome'],
      fks: [
        { column: 'certificate', cardinality: 'many_to_one', targets: ['covenant_monitoring.compliance_certificate'] },
        { column: 'tested_covenant', cardinality: 'many_to_one', targets: ['facilities.covenant'] },
        { column: 'applied_limit', cardinality: 'many_to_one', targets: ['facilities.covenant_limit'] },
      ],
    },
    {
      blueprint: 'financing_servicing',
      object: 'financing_contract',
      table: 'financing_servicing.financing_contract',
      stateful: true,
      indexes: ['state', 'contract_facility', 'financing_form', 'origin_mode', 'currency', 'value_date', 'maturity_date', 'external_ref'],
      fks: [{ column: 'contract_facility', cardinality: 'many_to_one', targets: ['facilities.facility'] }],
    },
    {
      blueprint: 'financing_servicing',
      object: 'asset_transaction',
      table: 'financing_servicing.asset_transaction',
      indexes: ['financing_contract', 'purchase_ref', 'possession_ref', 'sale_ref', 'supplier', 'facilitator', 'purchase_agent'],
      fks: [
        { column: 'financing_contract', cardinality: 'many_to_one', targets: ['financing_servicing.financing_contract'] },
        { column: 'supplier', cardinality: 'many_to_one', targets: ['directory.organization'] },
        { column: 'facilitator', cardinality: 'many_to_one', targets: ['directory.organization'] },
        { column: 'purchase_agent', cardinality: 'many_to_one', targets: ['directory.organization'] },
      ],
    },
    {
      blueprint: 'financing_servicing',
      object: 'obligation',
      table: 'financing_servicing.obligation',
      stateful: true,
      indexes: ['state', 'financing_contract', 'sequence', 'due_date', 'currency'],
      fks: [{ column: 'financing_contract', cardinality: 'many_to_one', targets: ['financing_servicing.financing_contract'] }],
    },
    {
      blueprint: 'financing_servicing',
      object: 'receipt',
      table: 'financing_servicing.receipt',
      stateful: true,
      indexes: ['state', 'financing_contract', 'reverses', 'currency', 'value_date', 'external_ref'],
      fks: [
        { column: 'financing_contract', cardinality: 'many_to_one', targets: ['financing_servicing.financing_contract'] },
        { column: 'reverses', cardinality: 'many_to_one', targets: ['financing_servicing.receipt'] },
      ],
    },
    {
      blueprint: 'financing_servicing',
      object: 'allocation',
      table: 'financing_servicing.allocation',
      indexes: ['receipt', 'obligation', 'currency'],
      fks: [
        { column: 'receipt', cardinality: 'many_to_one', targets: ['financing_servicing.receipt'] },
        { column: 'obligation', cardinality: 'many_to_one', targets: ['financing_servicing.obligation'] },
      ],
    },
    {
      blueprint: 'lender_commitments',
      object: 'lender_commitment',
      table: 'lender_commitments.lender_commitment',
      indexes: ['commitment_facility', 'commitment_lender', 'currency', 'effective_date'],
      fks: [
        { column: 'commitment_facility', cardinality: 'many_to_one', targets: ['facilities.facility'] },
        { column: 'commitment_lender', cardinality: 'many_to_one', targets: ['facilities.agreement_party'] },
      ],
    },
    {
      blueprint: 'lender_commitments',
      object: 'commitment_transfer',
      table: 'lender_commitments.commitment_transfer',
      indexes: ['source_commitment', 'target_commitment', 'currency', 'effective_date'],
      fks: [
        { column: 'source_commitment', cardinality: 'many_to_one', targets: ['lender_commitments.lender_commitment'] },
        { column: 'target_commitment', cardinality: 'many_to_one', targets: ['lender_commitments.lender_commitment'] },
      ],
    },
    {
      blueprint: 'credit_risk',
      object: 'obligor_group',
      table: 'credit_risk.obligor_group',
      indexes: ['group_name', 'external_ref'],
      fks: [],
    },
    {
      blueprint: 'credit_risk',
      object: 'obligor_group_member',
      table: 'credit_risk.obligor_group_member',
      stateful: true,
      indexes: ['state', 'obligor_group', 'organization', 'relationship_kind'],
      fks: [
        { column: 'obligor_group', cardinality: 'many_to_one', targets: ['credit_risk.obligor_group'] },
        { column: 'organization', cardinality: 'many_to_one', targets: ['directory.organization'] },
      ],
    },
    {
      blueprint: 'credit_risk',
      object: 'borrower_limit',
      table: 'credit_risk.borrower_limit',
      indexes: ['borrower', 'obligor_group', 'currency', 'effective_date', 'end_date'],
      fks: [
        { column: 'borrower', cardinality: 'many_to_one', targets: ['directory.organization'] },
        { column: 'obligor_group', cardinality: 'many_to_one', targets: ['credit_risk.obligor_group'] },
      ],
    },
    {
      blueprint: 'credit_risk',
      object: 'exposure_check',
      table: 'credit_risk.exposure_check',
      indexes: ['borrower_limit', 'as_of', 'outcome'],
      fks: [{ column: 'borrower_limit', cardinality: 'many_to_one', targets: ['credit_risk.borrower_limit'] }],
    },
  ],
  joins: [
    {
      table: 'portfolio_risk.exposure_check_assessed_facilities',
      sourceTable: 'credit_risk.exposure_check',
      relationship: 'assessed_facilities',
      targetTables: ['facilities.facility'],
    },
  ],
} as const satisfies Readonly<{ domain: readonly VerifiedDomainTable[]; joins: readonly VerifiedJoinTable[] }>
