/** Verify AUD-PDPL-05: bounded rule/fact caps and iterative deep-freeze immutability on publishRules. @module */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { publishRules, type RuleContract, type RuleDraft } from '@a27/business-rules'

test('publishRules enforces fact/rule upper bounds and deeply freezes output iteratively', () => {
  // Given a contract exceeding MAX_CONTRACT_FACTS (128)
  const oversizedContract: RuleContract = {
    action: 'approve',
    facts: Array.from({ length: 129 }, (_, i) => ({
      id: `f${i}`,
      source: 'test',
      version: 1,
      type: 'integer' as const,
      unit: 'days',
    })),
  }
  const tooManyFacts = publishRules(oversizedContract, { id: 'v1', version: 1, mode: 'none', rules: [] })
  assert.deepEqual(tooManyFacts, { ok: false, error: 'invalid_contract' })

  // And a valid contract with a draft exceeding MAX_RULES_PER_VERSION (256)
  const validContract: RuleContract = {
    action: 'approve',
    facts: [
      { id: 'tenor', source: 'test', version: 1, type: 'integer', unit: 'days' },
      { id: 'tier', source: 'test', version: 1, type: 'choice', choices: ['a', 'b'] },
    ],
  }
  const oversizedDraft: RuleDraft = {
    id: 'v2',
    version: 1,
    mode: 'rules',
    rules: Array.from({ length: 257 }, (_, i) => ({
      id: `r${i}`,
      key: `k${i}`,
      position: i + 1,
      fact: 'tenor',
      operator: 'minimum' as const,
      value: i + 1,
    })),
  }
  const tooManyRules = publishRules(validContract, oversizedDraft)
  assert.deepEqual(tooManyRules, { ok: false, error: 'invalid_draft' })

  // And a valid draft that publishes cleanly with deeply frozen nested objects and arrays
  const validDraft: RuleDraft = {
    id: 'v3',
    version: 1,
    mode: 'rules',
    rules: [
      { id: 'r1', key: 'min_tenor', position: 1, fact: 'tenor', operator: 'minimum', value: 30, when: { fact: 'tier', is: 'a' } },
      { id: 'r2', key: 'max_tenor', position: 2, fact: 'tenor', operator: 'maximum', value: 365, when: { fact: 'tier', is: 'a' } },
    ],
  }
  const published = publishRules(validContract, validDraft)
  assert.equal(published.ok, true)
  if (!published.ok) return
  assert.equal(Object.isFrozen(published.value), true)
  assert.equal(Object.isFrozen(published.value.rules), true)
  assert.equal(Object.isFrozen(published.value.rules[0]), true)
  assert.equal(Object.isFrozen(published.value.rules[0].when), true)
  assert.equal(Object.isFrozen(published.value.contract.facts), true)
  assert.equal(Object.isFrozen(published.value.contract.facts[1]), true)
})
