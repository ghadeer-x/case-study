/** Dots spread without overlap, links pull, a held dot drags its neighbors, and a change keeps the shape. @module */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Approval } from '#tests/harness/approval'
import { degrees, DiagramPhysics, dotLine, dotRadius, type PhysicsDot, type PhysicsLine } from '#foundation/diagram/diagram_physics'

const line = (from: string, to: string): PhysicsLine => ({ from, to })
/** A hub with five tables, a chain of three, a pair and one table alone, like a small store. */
const lines = [
  line('changes', 'pages'), line('blocks', 'pages'), line('revisions', 'pages'), line('comments', 'pages'), line('outbox', 'pages'),
  line('records', 'object_types'), line('properties', 'object_types'), line('roles', 'permissions'), line('roles', 'roles'),
]
const ids = ['pages', 'changes', 'blocks', 'revisions', 'comments', 'outbox', 'object_types', 'records', 'properties', 'roles', 'permissions', 'settings']
const count = degrees(ids, lines)
const dots: PhysicsDot[] = ids.map(id => ({ id, radius: dotRadius(count[id]) }))
/** Free space kept between two settled dots, for their names. */
const ROOM = 16
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
const overlaps = (physics: DiagramPhysics) => {
  const at = physics.positions()
  return ids.flatMap((a, index) => ids.slice(index + 1).filter(b => distance(at[a], at[b]) < physics.radii[a] + physics.radii[b] + ROOM).map(b => `${a}/${b}`))
}
const rounded = (physics: DiagramPhysics) => Object.fromEntries(Object.entries(physics.positions()).map(([id, { x, y }]) => [id, [Math.round(x), Math.round(y)]]))

test('a settled drawing has no overlap and keeps linked tables near each other', () => {
  // Given twelve tables, a hub among them and a line from one table to itself
  const physics = new DiagramPhysics(dots, lines)
  // When the motion runs to its end
  physics.settle()
  // Then no two dots come closer than their room for names, the drawing has stopped, and linked dots sit closer than unlinked ones on average
  assert.deepEqual(overlaps(physics), [])
  assert.equal(physics.awake, false)
  const at = physics.positions(), joined = lines.filter(item => item.from !== item.to)
  const linked = joined.map(item => distance(at[item.from], at[item.to]))
  const apart = ids.flatMap((a, index) => ids.slice(index + 1).filter(b => !joined.some(item => [item.from, item.to].includes(a) && [item.from, item.to].includes(b))).map(b => distance(at[a], at[b])))
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
  assert.ok(mean(linked) < mean(apart) / 2, `linked ${mean(linked).toFixed(0)} against apart ${mean(apart).toFixed(0)}`)
  // And the hub is the largest dot
  assert.equal(Math.max(...Object.values(physics.radii)), physics.radii.pages)
  Approval.verify(import.meta.url, 'settled', { radii: Object.fromEntries(Object.entries(physics.radii).map(([id, radius]) => [id, Math.round(radius * 10) / 10])), positions: rounded(physics) })
})

test('the same tables and links always give the same drawing', () => {
  // Given the same input twice
  const first = new DiagramPhysics(dots, lines), second = new DiagramPhysics(dots, lines)
  // When both settle
  first.settle()
  second.settle()
  // Then the positions match exactly
  assert.deepEqual(first.positions(), second.positions())
})

test('a held dot pulls its neighbors, and a released dot settles back', () => {
  // Given a settled drawing
  const physics = new DiagramPhysics(dots, lines)
  physics.settle()
  const before = physics.positions(), far = { x: before.pages.x + 300, y: before.pages.y }
  // When the hub is held far to one side for a while
  physics.hold('pages', far)
  for (let step = 0; step < 120; step++) physics.step()
  const held = physics.positions()
  // Then it stays at the point, the drawing stays awake, and a neighbor moved toward it more than a table in another group
  assert.deepEqual(held.pages, far)
  assert.equal(physics.awake, true)
  assert.ok(held.changes.x - before.changes.x > held.records.x - before.records.x + 50, 'a neighbor follows the hub')
  // When it is let go
  physics.release('pages')
  physics.settle()
  // Then it is no longer fixed at that point, and the drawing comes to rest
  assert.notDeepEqual(physics.positions().pages, far)
  assert.equal(physics.awake, false)
})

test('a change of tables keeps the place of the tables that remain', () => {
  // Given a settled drawing
  const first = new DiagramPhysics(dots, lines)
  first.settle()
  // When a filter removes one table and adds another, linked to the hub
  const next = [...dots.filter(dot => dot.id !== 'settings'), { id: 'snapshots', radius: dotRadius(1) }]
  const second = new DiagramPhysics(next, [...lines, line('snapshots', 'pages')], first)
  // Then the tables that remain start where they were, and the new one starts near the hub
  for (const id of ids.filter(id => id !== 'settings')) assert.deepEqual(second.positions()[id], first.positions()[id])
  assert.ok(distance(second.positions().snapshots, first.positions().pages) < 60)
  assert.equal(second.awake, true)
})

test('lines stop at the edge of each dot, and a loop sits above its dot', () => {
  // Given two dots apart, two that touch and one joined to itself
  // Then a line starts and ends at the edges, touching dots join center to center, and a loop is a curve
  assert.equal(dotLine({ x: 0, y: 0 }, { x: 100, y: 0 }, 10, 20), 'M10,0 L78,0')
  assert.equal(dotLine({ x: 0, y: 0 }, { x: 20, y: 0 }, 10, 12), 'M0,0 L20,0')
  assert.match(dotLine({ x: 0, y: 0 }, { x: 0, y: 0 }, 10, 10), /^M-4.8,-8 C.* 4.8,-8$/)
})
