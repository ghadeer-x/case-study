/** Contract and unit tests for @a27/ontology-sdk value types (Money, decimal, validDay) and in-process transport isolation. @module */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { Money, MONEY_ROUNDING, compareDecimals, currencyPlaces, isCurrencyCode, isDecimal, validDay } from '../values/public_api.ts'
import { exchange } from '../transport/in_process.ts'
import { appErrorToRefusal, refusalToAppError, toAppResult, toOntologyResult } from '../contracts/result_bridge.ts'

test('Money enforces currency precision, half-to-even multiplication, exact allocation, and currency safety', () => {
  assert.equal(MONEY_ROUNDING, 'money.rounding@1')
  assert.equal(currencyPlaces('SAR'), 2)
  assert.equal(currencyPlaces('KWD'), 3)
  assert.equal(currencyPlaces('JPY'), 0)
  assert.equal(isCurrencyCode('SAR'), true)
  assert.equal(isCurrencyCode('XXX'), false)

  // Excess decimal places and unknown currencies are refused rather than silently rounded
  assert.equal(Money.of('10.125', 'SAR'), undefined)
  assert.equal(Money.of('10.125', 'KWD')?.minor, 10125n)
  assert.equal(Money.of('10.5', 'JPY'), undefined)
  assert.equal(Money.of('10', 'UNKNOWN'), undefined)

  // Arithmetic and cross-currency protection
  const a = Money.of('100.50', 'SAR')!
  const b = Money.of('24.50', 'SAR')!
  assert.equal(a.plus(b).amount, '125.00')
  assert.equal(a.minus(b).amount, '76.00')
  assert.equal(a.negate().amount, '-100.50')
  assert.equal(a.compare(b), 1)
  assert.equal(a.equals(Money.ofMinor(10050n, 'SAR')), true)
  assert.throws(() => a.plus(Money.of('1.00', 'USD')!), TypeError)

  // Half-to-even rounding on times()
  assert.equal(Money.of('0.25', 'SAR')!.times('0.5').amount, '0.12')
  assert.equal(Money.of('0.27', 'SAR')!.times('0.5').amount, '0.14')
  assert.equal(Money.of('-0.25', 'SAR')!.times('0.5').amount, '-0.12')

  // Allocation splits with zero minor-unit loss (earliest part wins remainder tie)
  const parts = Money.of('100.00', 'SAR')!.allocate([1n, 1n, 1n])
  assert.deepEqual(parts.map(p => p.amount), ['33.34', '33.33', '33.33'])
  assert.equal(parts.reduce((acc, p) => acc.plus(p), Money.zero('SAR')).amount, '100.00')
  assert.throws(() => Money.of('10.00', 'SAR')!.allocate([0n, 0n]), TypeError)
  assert.throws(() => Money.of('10.00', 'SAR')!.allocate([-1n, 2n]), TypeError)
})

test('decimal comparisons and validDay enforce exact text precision and real calendar dates', () => {
  assert.equal(isDecimal('4.00'), true)
  assert.equal(isDecimal('-0.125'), true)
  assert.equal(isDecimal('01.5'), false)
  assert.equal(compareDecimals('1.5', '1.25'), 1)
  assert.equal(compareDecimals('4.0', '4.00'), 0)
  assert.equal(compareDecimals('-2.5', '1.0'), -1)
  assert.throws(() => compareDecimals('abc', '1'), TypeError)

  assert.equal(validDay('2024-02-29'), true)
  assert.equal(validDay('2025-02-29'), false)
  assert.equal(validDay('2025-04-31'), false)
  assert.equal(validDay('0000-01-01'), false)
})

test('in-process exchange isolates mutable snapshots, rejects circular/class payloads, and maps host errors', async () => {
  // Deep snapshot isolation on both input and output
  const input = { nested: { list: [1, 2], empty: null as string | null } }
  const hostState = { items: ['a'] }
  const res = await exchange(input, async received => {
    received.nested.list.push(99)
    return { ok: true, value: hostState }
  })
  assert.deepEqual(input.nested.list, [1, 2])
  assert.equal(res.ok, true)
  if (!res.ok) return
  res.value.items.push('mutated-by-caller')
  assert.deepEqual(hostState.items, ['a'])

  // Circular objects and class instances are refused as 'invalid'
  const circular: Record<string, unknown> = {}
  circular.self = circular
  assert.deepEqual(await exchange(circular, async () => ({ ok: true, value: 1 })), { ok: false, error: 'invalid' })
  assert.deepEqual(await exchange(new Date(), async () => ({ ok: true, value: 1 })), { ok: false, error: 'invalid' })

  // Host exceptions map to 'unavailable' without leaking stack or message
  const boom = await exchange({ id: '1' }, async () => { throw new Error('secret host failure') })
  assert.deepEqual(boom, { ok: false, error: 'unavailable' })
})

test('Result bridge converts AppError and Refused losslessly across package boundaries', () => {
  assert.deepEqual(appErrorToRefusal({ code: 'integrations__errors__stale' }), { ok: false, error: 'stale' })
  assert.deepEqual(appErrorToRefusal({ code: 'work__errors__denied' }), { ok: false, error: 'denied' })
  assert.deepEqual(appErrorToRefusal({ code: 'unknown__code' }), { ok: false, error: 'unavailable' })

  const reasons = [{ key: 'limit_exceeded', label: { en: 'Limit exceeded', ar: 'تم تجاوز الحد' } }] as const
  assert.deepEqual(refusalToAppError({ ok: false, error: 'invalid', reasons }, 'credit'), {
    code: 'credit__errors__invalid',
    cause: reasons,
  })
  assert.deepEqual(toOntologyResult({ ok: true, value: 42 }), { ok: true, value: 42 })
  assert.deepEqual(toOntologyResult({ ok: false, error: { code: 'x__errors__unsupported' } }), { ok: false, error: 'unsupported' })
  assert.deepEqual(toAppResult({ ok: true, value: 'ok' }), { ok: true, value: 'ok' })
  assert.deepEqual(toAppResult({ ok: false, error: 'denied' }, 'database'), {
    ok: false,
    error: { code: 'database__errors__denied' },
  })
})

test('ontology-sdk values/ layer carries zero imports from #generated/suite_objects', () => {
  const valuesDir = fileURLToPath(new URL('../values/', import.meta.url))
  const files = readdirSync(valuesDir).filter(name => name.endsWith('.ts'))
  assert.ok(files.length > 0)
  for (const file of files) {
    const source = readFileSync(valuesDir + file, 'utf8')
    assert.equal(source.includes('#generated/suite_objects'), false, `values/${file} must not depend on generated suite_objects`)
  }
})
