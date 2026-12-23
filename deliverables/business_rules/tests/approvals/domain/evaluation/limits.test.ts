/** Scenarios through the same published version boundary used by every Suite. @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/index'
import {
  evaluateRules, publishRules, validateVersion, type Rule, type RuleContract, type RuleDraft,
} from '@a27/business-rules'

const money = (amount: string) => ({ amount, currency: 'SAR' })
const contract: RuleContract = {
  action: 'lender_commitments.commitment_transfer.transfer_commitment',
  facts: [
    { id: 'transfer', source: 'commitment_transfer.transferred', type: 'money', currency: 'SAR', version: 1 },
    { id: 'structure', source: 'facility.draw_structure', type: 'choice', choices: ['term', 'revolving'], version: 1 },
  ],
}
const minimum: Rule = {
  id: 'r-7f3a', key: 'minimum_transfer', position: 1, fact: 'transfer', operator: 'minimum', value: money('1000000'),
}
function draft(...rules: Rule[]): RuleDraft {
  return { id: 'transfer', version: 2, mode: 'rules', rules }
}
function issued(source: RuleContract, input: RuleDraft) {
  const result = publishRules(source, input)
  if (!result.ok) throw Error('Fixture failure: ' + result.error)
  return result.value
}

test('money at the lower boundary passes, any loss of precision, currency or facts blocks the decision', () => {
  // Given an exact floor in the published currency
  const version = issued(contract, draft(minimum))
  // When the amount is at the boundary, invalid, unavailable or too large for float precision
  const check = (transfer: unknown) => evaluateRules(contract, version, { transfer })
  const precise = issued(contract, draft({ ...minimum, value: money('99999999999999999.99') }))
  // Then the previous minor unit is refused, and invalid values never pass or appear in a comparison
  Approval.verify(import.meta.url, 'amount', {
    low: check(money('999999.99')).status,
    equal: check(money('1000000.00')).status,
    high: check(money('1000000.01')).status,
    excessivePlaces: check(money('1000000.001')).status,
    mismatch: check({ amount: '1000000', currency: 'USD' }).status,
    missing: check(undefined).status,
    precise: evaluateRules(contract, precise, { transfer: money('99999999999999999.98') }).status,
  })
})

const revolving: Rule = {
  ...minimum, id: 'r-91c2', key: 'revolving_minimum', position: 2,
  value: money('2000000'), when: { fact: 'structure', is: 'revolving' },
}

test('the first refusal wins in declared order and an unreadable condition never counts as inapplicable', () => {
  // Given the two conditions in reverse input order
  const version = issued(contract, draft(revolving, minimum))
  // When the same amount is tested across products and with restricted reads
  const check = (structure?: string) => evaluateRules(contract, version, { transfer: money('1500000'), structure })
  const low = evaluateRules(contract, version, {
    transfer: money('500000'),
    get structure() { throw Error('Reached a choice after a refusal') },
  })
  // Then name the deciding rule and preserve only the values actually compared
  Approval.verify(import.meta.url, 'order', {
    revolving: check('revolving'),
    term: check('term').results.map(item => item.status),
    unreadable: check().results.at(-1),
    invalidChoice: check('unknown').status,
    firstFailure: [low.ruleId, low.results.length],
  })
})

test('an independent import can set a maximum in whole bytes without any credit registration', () => {
  // Given only the Knowledge import and its byte count after domain guards
  const upload: RuleContract = {
    action: 'source_material.material.import',
    facts: [{ id: 'size', source: 'material.byte_size', version: 1, type: 'integer', unit: 'bytes' }],
  }
  const version = issued(upload, {
    id: 'file', version: 1, mode: 'rules',
    rules: [{ id: 'r-size', key: 'maximum_size', position: 1, fact: 'size', operator: 'maximum', value: 10000000 }],
  })
  // When importing at the limit, above it and with unusable byte counts
  const check = (size?: unknown) => evaluateRules(upload, version, { size }).status
  // Then the inclusive limit is exact and execution requires a whole measured size
  Approval.verify(import.meta.url, 'bytes', {
    empty: check(0),
    boundary: check(10000000),
    above: check(10000001),
    missing: check(),
    fraction: check(1000.1),
    string: check('10000000'),
    unsafe: check(Number.MAX_SAFE_INTEGER + 1),
  })
})

test('only complete, typed and reachable limits can be published', () => {
  // Given a lower and an upper bound for the same amount
  const lowCap: Rule = { ...revolving, operator: 'maximum', value: money('500000') }
  const weaker = { ...revolving, value: money('900000') }
  const term = { ...minimum, when: { fact: 'structure', is: 'term' } }
  // When a draft is invalid, redundant, contradictory or in separate scopes
  function result(...rules: Rule[]) {
    const published = publishRules(contract, draft(...rules))
    return published.ok ? 'accepted' : published.error
  }
  // Then check only combinations expressible in the supported language
  Approval.verify(import.meta.url, 'publication', {
    empty: result(),
    missingFact: result({ ...minimum, fact: 'missing' }),
    wrongCurrency: result({ ...minimum, value: { amount: '1', currency: 'USD' } }),
    extraDecimals: result({ ...minimum, value: money('1.111') }),
    zero: result({ ...minimum, value: money('0') }),
    negative: result({ ...minimum, value: money('-1') }),
    wrongType: result({ ...minimum, value: 5 }),
    unknownChoice: result({ ...revolving, when: { fact: 'structure', is: 'hybrid' } }),
    unknownOperator: result({ ...minimum, operator: 'formula' } as unknown as Rule),
    script: result({ ...minimum, script: 'not a rule' } as Rule),
    duplicatedPosition: result(minimum, { ...revolving, position: 1 }),
    duplicatedId: result(minimum, { ...revolving, id: minimum.id }),
    duplicatedKey: result(minimum, { ...revolving, key: minimum.key }),
    unreachable: result(minimum, weaker),
    impossible: result(minimum, lowCap),
    differentScopes: result(term, lowCap),
  })
})

test('an explicit unrestricted version remains distinct from changed or incomplete stored rules', () => {
  // Given one publication and an explicit release without limits
  const original = structuredClone(contract)
  const input = structuredClone(draft(revolving, minimum))
  const issuedVersion = issued(original, input)
  const stored = structuredClone(issuedVersion)
  const unrestricted = issued(contract, { ...draft(), mode: 'none' })
  // When editor input changes and stored evidence is replayed against other contracts
  Reflect.set(original.facts[0], 'version', 2)
  Reflect.set(input.rules[0], 'position', 9)
  const changedFacts = contract.facts.map(f => ({ ...f, source: 'changed' }))
  const reordered = { facts: [...contract.facts].reverse(), action: contract.action }
  // Then unsupported semantics, mappings or missing rules block evaluation
  Approval.verify(import.meta.url, 'version', {
    detached: issuedVersion.rules[1].position === 2 && validateVersion(contract, issuedVersion),
    immutable: Object.isFrozen(issuedVersion) && Object.isFrozen(issuedVersion.rules[1].when)
      && Object.isFrozen(issuedVersion.contract.facts),
    reordered: validateVersion(reordered, stored),
    changedVersion: validateVersion(original, stored),
    changedSource: validateVersion({ ...contract, facts: changedFacts }, stored),
    changedAction: validateVersion({ ...contract, action: 'other' }, stored),
    incomplete: evaluateRules(contract, { ...stored, rules: [minimum] }, {}).status,
    changedSemantics: evaluateRules(contract, { ...stored, semantics: 9 }, {}).status,
    missing: evaluateRules(contract, null as unknown as typeof stored, {}).status,
    unrestricted: evaluateRules(contract, unrestricted, {}).status,
  })
})
