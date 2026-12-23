/** The save plan on its own: record order, the source revision, and the refusals that keep a guess out of a record. @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/index'
import type { Proposal, ProposedRecord } from '#domain/engine/proposal'
import { creatingAction, decisionKey, planSave } from '#domain/engine/save_plan'
import type { Trail } from '#domain/contracts/trail'

const record = (object: string, key: string, values: Record<string, string | string[]> = {},
    links: Record<string, [string, string]> = {}): ProposedRecord => ({
  context: 'facilities', record: { object: 'object:facilities.' + object, key },
  values: Object.entries(values).map(([name, value]) => ({ target: name, value, evidence: [], confidence: 1, provenance: [] })),
  links: Object.entries(links).map(([name, [to, key]]) => ({ target: 'relationship:facilities.' + object + '.' + name,
    to: { object: 'object:facilities.' + to, key }, evidence: [], confidence: 1, provenance: [] })),
})
const proposal = (records: ProposedRecord[]): Proposal =>
  ({ revision: 'doc-r1', documentKind: 'facility_agreement', records, reviews: [], rejected: [], withdrawn: [], skipped: [] })
const ids = (name: string) => name.startsWith('object:') || name.startsWith('action:') ? 'id:' + name : undefined
const revision = ['property:facilities.agreement.document_revision']
const outcome = (result: ReturnType<typeof planSave>) => result.ok
  ? result.value.steps.map(step => [step.ref, step.actionId, step.values])
  : [result.error.code.replace('document_extraction__errors__', ''), result.error.path]

test('records follow the records they link to, and the document revision comes from the proposal', () => {
  // Given a facility listed before the agreement it links to
  const facility = record('facility', 'A', { 'property:facilities.facility.currency': 'SAR' }, { agreement: ['agreement', 'agreement'] })
  const agreement = record('agreement', 'agreement', { 'property:facilities.agreement.title': 'Agreement' })
  // When the plan is made, and again for a revision the text tries to set, a cycle, and a list of clauses
  const cases = {
    ordered: planSave(proposal([facility, agreement]), {}, ids, { sourceRevision: revision }),
    revisionFromText: planSave(proposal([record('agreement', 'agreement', { 'property:facilities.agreement.document_revision': 'r9' })]), {}, ids, { sourceRevision: revision }),
    cycle: planSave(proposal([record('covenant_limit', 'a', {}, { overrides: ['covenant_limit', 'b'] }),
      record('covenant_limit', 'b', {}, { overrides: ['covenant_limit', 'a'] })]), {}, ids),
    listValue: planSave(proposal([record('amendment', 'letter', { 'property:facilities.amendment.clauses': ['5(a)', '7'] })]), {}, ids),
    linkOutside: planSave(proposal([facility]), {}, ids),
  }
  // Then the agreement is saved first with the proposal's revision, and each problem refuses the whole plan
  Approval.verify(import.meta.url, 'rules', {
    creatingAction: creatingAction('object:facilities.covenant_limit'),
    ...Object.fromEntries(Object.entries(cases).map(([name, result]) => [name, outcome(result)])),
  })
})

test('a trail adds records in its own blueprint, linked only to records the plan hands it', () => {
  // Given an agreement and three trails: honest, writing into another blueprint, and inventing a link
  const agreement = record('agreement', 'agreement', { 'property:facilities.agreement.title': 'Agreement' })
  const trail = (make: Trail) => new Map([['facilities', { blueprint: 'facilities', trail: make }]])
  const honest: Trail = input => [{ object: 'object:facilities.term_evidence', key: 'title',
    values: { field: input.saved[0].name, confidence: 100 }, links: { agreement: input.record(input.saved[0].record)! } }]
  const foreign: Trail = () => [{ object: 'object:directory.organization', key: 'x', values: {}, links: {} }]
  const invented: Trail = () => [{ object: 'object:facilities.term_evidence', key: 'x', values: {}, links: { agreement: { target: 'target:9' } } }]
  // When each plan is made
  const plans = Object.fromEntries(Object.entries({ honest, foreign, invented }).map(([name, make]) =>
    [name, outcome(planSave(proposal([agreement]), {}, ids, { trails: trail(make) }))]))
  // Then only the honest trail's record joins the plan, after the record it links to
  Approval.verify(import.meta.url, 'trail', plans)
})

test('an imported file is saved first, and the records a context names link to it', () => {
  // Given an agreement, a facility and an evidence trail, and a file that agreements and evidence link to
  const agreement = record('agreement', 'agreement', { 'property:facilities.agreement.title': 'Agreement' })
  const facility = record('facility', 'A', {}, { agreement: ['agreement', 'agreement'] })
  const evidence: Trail = input => [{ object: 'object:facilities.term_evidence', key: 'title', values: { field: 'title' },
    links: { agreement: input.record(agreement.record)! } }]
  const source = (links: Record<string, string>) => ({
    record: { object: 'object:source_material.material', key: 'source' }, objectId: 'id:material', actionId: 'id:import_file',
    values: { title: 'Najd agreement', file: 'sha256:abc' }, links: new Map(Object.entries(links)),
  })
  const trails = new Map([['facilities', { blueprint: 'facilities', trail: evidence }]])
  const linked = { 'object:facilities.agreement': 'agreement_source', 'object:facilities.term_evidence': 'evidence_source' }
  // When the plan is made, and again for a record whose text already names the link
  const preset = record('agreement', 'agreement', { 'property:facilities.agreement.agreement_source': 'elsewhere' })
  Approval.verify(import.meta.url, 'source', {
    linked: outcome(planSave(proposal([facility, agreement]), {}, ids, { trails, source: source(linked) })),
    preset: outcome(planSave(proposal([preset]), {}, ids, { source: source(linked) })),
  })
})

test('excerpts are created per populated record with evidence and linked from term_evidence', () => {
  // Given an agreement and facility with evidence spanning pages 1 and 2
  const agreement = record('agreement', 'agreement', { 'property:facilities.agreement.title': 'Najd agreement' })
  const facility = record('facility', 'A', { 'property:facilities.facility.facility_name': 'Facility A' }, { agreement: ['agreement', 'agreement'] })
  const evidence: Trail = input => [
    { object: 'object:facilities.term_evidence', key: 'agr.title', values: { field: 'title', page: 1 },
      links: { agreement: input.record(agreement.record)!, subject: input.record(agreement.record)! } },
    { object: 'object:facilities.term_evidence', key: 'fac.name', values: { field: 'facility_name', page: 2 },
      links: { agreement: input.record(agreement.record)!, subject: input.record(facility.record)! } },
    { object: 'object:facilities.term_evidence', key: 'fac.currency', values: { field: 'currency', page: 3 },
      links: { agreement: input.record(agreement.record)!, subject: input.record(facility.record)! } },
  ]
  const trails = new Map([['facilities', { blueprint: 'facilities', trail: evidence }]])
  const file = { revision: 'doc-r1', fingerprint: 'abc', name: 'najd.pdf', mediaType: 'application/pdf', byteSize: 10, pageCount: 3, title: 'Najd agreement' }
  const plan = planSave(proposal([facility, agreement]), {}, ids, {
    trails,
    source: {
      record: { object: 'object:source_material.material', key: 'source' },
      objectId: 'id:material',
      actionId: 'id:import_file',
      values: { title: 'Najd agreement', file: 'doc-r1' },
      links: new Map([['object:facilities.agreement', 'agreement_source'], ['object:facilities.term_evidence', 'evidence_source']]),
      excerpt: {
        file,
        actionId: 'id:add_material',
        parent: 'part_of',
        evidenceObjects: new Set(['object:facilities.term_evidence']),
        values: ({ record: subject, label, startPage, endPage }) => ({
          title: `${label ?? subject.key} (p.${startPage}-${endPage})`,
          relation_to_parent: 'excerpt',
          locator_kind: 'page',
          locator_start: startPage,
          locator_end: endPage,
        }),
      },
    },
  })
  // Then each populated record with evidence gets one excerpt under s0, and its evidence links to that excerpt
  Approval.verify(import.meta.url, 'excerpts', outcome(plan))
})

test('a party is created only through a relationship the context opens, once for names that fold alike', () => {
  // Given an agreement naming its borrower and lender, and a register that may create either
  const agreement = record('agreement', 'agreement', {
    'relationship:facilities.agreement.borrower': 'Najd Logistics Holdings LLC',
    'relationship:facilities.agreement.lender': 'Najd Logistics Holdings',
    'relationship:facilities.agreement.agent': 'Gulf Agency Services',
  })
  const key = (side: string) => 'object:facilities.agreement agreement relationship:facilities.agreement.' + side
  const parties = { object: 'object:directory.organization', objectId: 'id:organization', actionId: 'id:add_organization',
    name: 'display_name', relationships: new Set(['relationship:facilities.agreement.borrower', 'relationship:facilities.agreement.lender']) }
  const plan = (borrower: unknown, lender: unknown, agent: unknown = 'agent-record', options: { parties?: typeof parties } = { parties }) =>
    outcome(planSave(proposal([agreement]), { references: { [key('borrower')]: borrower, [key('lender')]: lender, [key('agent')]: agent } as never }, ids, options))
  // When parties are created, created twice under one name, created where no register is open, or created with no name
  Approval.verify(import.meta.url, 'parties', {
    created: plan({ create: 'Najd Logistics Holdings LLC' }, 'lender-record'),
    sameName: plan({ create: 'Najd Logistics Holdings LLC' }, { create: 'najd logistics holdings' }),
    notOpen: plan('borrower-record', 'lender-record', { create: 'Gulf Agency Services' }),
    noRegister: plan({ create: 'Najd Logistics Holdings LLC' }, 'lender-record', 'agent-record', {}),
    noName: plan({ create: '  LLC ' }, 'lender-record'),
  })
})

test('a required term needs a value, an expected record can only be left open, and an answer may create a party', () => {
  // Given an agreement with no governing law or borrower, in a document that gives no covenants
  const agreement = record('agreement', 'agreement', { 'property:facilities.agreement.title': 'Agreement' })
  const review = (target: string, required: boolean) =>
    ({ record: agreement.record, target, required, gap: 'missing' as const, reasons: [], findings: [], evidence: [], provenance: [] })
  const law = 'property:facilities.agreement.governing_law', borrower = 'relationship:facilities.agreement.borrower', covenant = 'object:facilities.covenant'
  const asked = { ...proposal([agreement]), reviews: [review(law, true), review(borrower, true), review(covenant, false)] }
  const parties = { object: 'object:directory.organization', objectId: 'id:organization', actionId: 'id:add_organization',
    name: 'display_name', relationships: new Set([borrower]) }
  const followUp: Trail = input => input.open.map(term => ({ object: 'object:facilities.review_item', key: term.name,
    values: { field: term.name, issue: term.gap }, links: { agreement: input.record(term.record)! } }))
  const plan = (answers: Partial<Record<string, unknown>>) => outcome(planSave(asked, { reviews: Object.fromEntries(
    Object.entries({ [law]: 'Saudi Arabia', [borrower]: { create: 'Rimal LLC' }, [covenant]: null, ...answers })
      .map(([target, answer]) => ['object:facilities.agreement agreement ' + target, answer])) as never }, ids,
  { parties, trails: new Map([['facilities', { blueprint: 'facilities', trail: followUp }]]) }))
  // When each is answered, a required one is left empty, a covenant is typed, or the new party has no name
  // Then only the full answer makes a plan: the new party first, and an open item for the covenants
  Approval.verify(import.meta.url, 'required', {
    answered: plan({}), chosen: plan({ [borrower]: 'borrower-record' }), emptyLaw: plan({ [law]: null }),
    emptyBorrower: plan({ [borrower]: null }), typedCovenant: plan({ [covenant]: 'Leverage' }), noName: plan({ [borrower]: { create: ' ' } }),
  })
})

test('a letter saves only against the agreement it was read beside', () => {
  // Given a letter whose agreement a person names, read beside one agreement
  const letter = record('amendment', 'letter', { 'property:facilities.amendment.clauses': '5(a)' })
  const target = 'relationship:facilities.amendment.agreement', key = decisionKey(letter.record, target)
  const read = (beside?: string): Proposal => ({ ...proposal([letter]), ...(beside ? { beside } : {}),
    reviews: [{ record: letter.record, target, gap: 'missing', required: true, findings: [], reasons: [], evidence: [], provenance: [] }] })
  const save = (from: Proposal, agreement: string) => outcome(planSave(from, { reviews: { [key]: agreement } }, ids, { comparedWith: [target] }))
  // When it is saved against that agreement, against another, and without having been read beside any
  Approval.verify(import.meta.url, 'compared', {
    same: save(read('agreement-1'), 'agreement-1'), another: save(read('agreement-1'), 'agreement-2'), never: save(read(), 'agreement-1') })
})
