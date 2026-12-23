/** Cards never overlap, groups sit side by side, and Arabic mirrors the ranks. @module */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Approval } from '#tests/harness/approval'
import { connection, layoutDiagram, type LayoutCard, type LayoutLine } from '#foundation/diagram/diagram_layout'

const card = (id: string, height = 36): LayoutCard => ({ id, width: 200, height })
const line = (from: string, to: string): LayoutLine => ({ id: `${from}>${to}`, from, to })
const overlaps = (positions: Record<string, { x: number; y: number }>, cards: readonly LayoutCard[]) => cards.flatMap((a, at) => cards.slice(at + 1)
  .filter(b => Math.abs(positions[a.id].x - positions[b.id].x) < a.width && Math.abs(positions[a.id].y - positions[b.id].y) < Math.max(a.height, b.height))
  .map(b => a.id + '/' + b.id))

test('linked cards follow their lines, and separate groups sit side by side', () => {
  // Given two connected groups, a card alone, a line to itself and a line to a card that is not drawn
  const cards = [card('changes', 76), card('pages'), card('pageEvents', 56), card('outbox', 56), card('settings'), card('roles'), card('permissions', 56)]
  const lines = [line('changes', 'pages'), line('pageEvents', 'changes'), line('outbox', 'changes'), line('permissions', 'roles'), line('roles', 'roles'), line('roles', 'missing')]
  // When it lays them out from left to right and from right to left
  const ltr = layoutDiagram(cards, lines), rtl = layoutDiagram(cards, lines, { mirror: true })
  const round = (point: { x: number; y: number }) => [Math.round(point.x), Math.round(point.y)]
  // Then no two cards overlap and a source comes before its target in the reading direction
  assert.deepEqual(overlaps(ltr.positions, cards), [])
  for (const { from, to } of lines.filter(item => item.from !== item.to && item.to !== 'missing')) {
    assert.ok(ltr.positions[from].x < ltr.positions[to].x, `${from} before ${to}`)
    assert.ok(rtl.positions[from].x > rtl.positions[to].x, `${from} after ${to} in Arabic`)
  }
  for (const [id, { x, y }] of Object.entries(ltr.positions)) {
    const { width, height } = cards.find(item => item.id === id)!
    assert.ok(x >= 0 && y >= 0 && x + width <= ltr.bounds.right + 0.5 && y + height <= ltr.bounds.bottom + 0.5, id + ' inside the bounds')
  }
  Approval.verify(import.meta.url, 'groups', {
    bounds: ltr.bounds, positions: Object.fromEntries(Object.entries(ltr.positions).map(([id, at]) => [id, round(at)])),
    routed: Object.keys(ltr.routes).sort(), mirrored: Object.fromEntries(Object.entries(rtl.positions).map(([id, at]) => [id, round(at)])),
  })
})

test('the same cards and lines always give the same drawing', () => {
  const cards = Array.from({ length: 20 }, (_, at) => card('t' + at)), lines = cards.slice(1).map((item, at) => line(item.id, 't' + (at % 4)))
  assert.deepEqual(layoutDiagram(cards, lines), layoutDiagram(cards, lines))
  assert.deepEqual(layoutDiagram([], []).bounds, { left: 0, top: 0, right: 0, bottom: 0 })
})

test('a loop and two connections between the same cards have distinct label positions in both directions', () => {
  // Given one table with two references to a second table, and one reference to itself.
  const cards = [card('tasks'), card('people')]
  const lines = [
    { id: 'owner', from: 'tasks', to: 'people', label: 'Owner' },
    { id: 'reviewer', from: 'tasks', to: 'people', label: 'Reviewer' },
    { id: 'parent', from: 'tasks', to: 'tasks', label: 'Parent' },
  ]
  // When the reader switches the diagram direction.
  const left = layoutDiagram(cards, lines), right = layoutDiagram(cards, lines, { mirror: true })
  const { owner, reviewer, parent } = left.labels
  // Then each label has room outside its card, with the loop at the foot of the source.
  Approval.verify(import.meta.url, 'labels', {
    parallel: Math.abs(owner.y - reviewer.y) >= 24,
    outside: [owner, reviewer].every(at => at.x > left.positions.tasks.x + 200 && at.x < left.positions.people.x),
    loop: parent.y > left.positions.tasks.y + 36 && parent.y < left.bounds.bottom,
    mirrored: lines.every(({ id }) => left.labels[id].x + right.labels[id].x === left.bounds.right && left.labels[id].y === right.labels[id].y),
    missing: Object.keys(layoutDiagram([cards[0]], lines).labels),
  })
})

test('a drag carries the loop and keeps parallel labels in their original lanes', () => {
  // Given two labeled links and a loop.
  const cards = [card('one'), card('two')]
  const lines = [
    { id: 'a', from: 'one', to: 'two', label: 'First' },
    { id: 'b', from: 'one', to: 'two', label: 'Second' },
    { id: 'c', from: 'one', to: 'one', label: 'Loop' },
  ]
  const layout = layoutDiagram(cards, lines)
  // When the first card moves down by 10 and to the right by 20.
  const from = { ...cards[0], x: layout.positions.one.x + 20, y: layout.positions.one.y + 10 }
  const to = { ...cards[1], ...layout.positions.two }
  const [a, b, c] = lines.map(line => connection(line, layout, from, line.to === 'one' ? from : to, false))
  // Then the loop stays attached, and the upper path stays above the lower one.
  Approval.verify(import.meta.url, 'moving', {
    loop: { dx: c.center.x - layout.labels.c.x, dy: c.center.y - layout.labels.c.y },
    separate: a.d !== b.d && Math.abs(a.center.y - b.center.y) >= 24,
    sameOrder: (a.center.y < b.center.y) === (layout.labels.a.y < layout.labels.b.y),
  })
})
