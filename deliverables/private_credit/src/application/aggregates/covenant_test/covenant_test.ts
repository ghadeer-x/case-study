/** A covenant test: provisional, then final against the released terms, then cleared or reviewed. @module */
import type { ActionCommand, ActionOutcome, ActionQuery, ActionRequest, GeneratedAction, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { suite } from '@a27/ontology-sdk/suite'
import { clearTest, finalizeTest, refinalizeTest, reviewTest, type AssessedTest } from '#policies/covenant_test'
import type { CreditPolicy } from '#policies/policy'
import { covenantTests, type CovenantTests } from '#application/aggregates/covenant_test/covenant_tests'
import { resultNeedsEvidence } from '#application/aggregates/covenant_test/rules/result_needs_evidence'
import { testsACovenant } from '#application/aggregates/covenant_test/rules/tests_a_covenant'

type K = 'covenant_monitoring.covenant_test'
const { actions } = suite.covenant_monitoring.covenant_test
const invalid = { ok: false, error: 'invalid' } as const
const done = { ok: true, value: undefined } as const

/** Records a provisional test of a ratio covenant. */
class AddTest implements ActionCommand<K, 'add_test'> {
  readonly action = actions.add_test
  private readonly tests: CovenantTests

  constructor(tests: CovenantTests) {
    this.tests = tests
  }

  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const ratio = this.tests.ratio(view, proposed)
    return ratio.ok ? { ok: true, value: {} } : ratio
  }
}

/** Measures a provisional test against the released terms and the certificate it rests on. */
class FinalizeTest implements ActionCommand<K, 'finalize_test'> {
  readonly action = actions.finalize_test
  readonly policy = finalizeTest
  readonly derives = true
  private readonly tests: CovenantTests

  constructor(tests: CovenantTests) {
    this.tests = tests
  }

  canExecute({ scope: { view, current } }: ActionQuery<K>): Result<void> {
    if (current?.values.provisional !== true) return invalid
    const terms = this.tests.released(view, current)
    return terms.ok ? done : terms
  }

  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const terms = this.tests.released(view, proposed)
    const measured = terms.ok ? terms.value.assess(proposed) : terms
    return measured.ok ? { ok: true, value: { values: measured.value } } : measured
  }
}

/** Looks up the limit of a final result again. The recorded certificate and ratio stay as they were. */
class RefinalizeTest implements ActionCommand<K, 'refinalize_test'> {
  readonly action = actions.refinalize_test
  readonly policy = refinalizeTest
  readonly derives = true
  private readonly tests: CovenantTests

  constructor(tests: CovenantTests) {
    this.tests = tests
  }

  canExecute({ scope: { view, current } }: ActionQuery<K>): Result<void> {
    const terms = current ? this.tests.outdated(view, current) : invalid
    return terms.ok ? done : terms
  }

  execute({ proposed, scope: { view, current } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    if (!current) return invalid
    const terms = this.tests.released(view, proposed)
    const measured = terms.ok ? terms.value.assess(proposed) : terms
    if (!measured.ok) return measured
    const { outcome, applied_limit } = measured.value
    const breached_before = current.values.breached_before || current.values.outcome === 'exception'
    return { ok: true, value: { values: { outcome, applied_limit, breached_before } } }
  }
}

/** Clears or reviews a result that still matches the terms in force. */
class ConfirmTest<A extends 'clear_test' | 'record_review'> implements ActionCommand<K, A> {
  readonly action: GeneratedAction<K, A>
  readonly policy: CreditPolicy<AssessedTest>
  private readonly tests: CovenantTests

  constructor(action: GeneratedAction<K, A>, policy: CreditPolicy<AssessedTest>, tests: CovenantTests) {
    this.action = action
    this.policy = policy
    this.tests = tests
  }

  canExecute({ scope }: ActionQuery<K>): Result<void> {
    return this.tests.confirmed(this.policy, scope)
  }

  execute(): Result<ActionOutcome<K>> {
    return { ok: true, value: {} }
  }
}

export const covenantTest = {
  object: suite.covenant_monitoring.covenant_test,
  attests: 'reviewer',
  across: [testsACovenant, resultNeedsEvidence],
  commands: {
    add_test: new AddTest(covenantTests),
    finalize_test: new FinalizeTest(covenantTests),
    refinalize_test: new RefinalizeTest(covenantTests),
    clear_test: new ConfirmTest(actions.clear_test, clearTest, covenantTests),
    record_review: new ConfirmTest(actions.record_review, reviewTest, covenantTests),
  },
} satisfies ObjectBinding<K>
