/** Filter rules and search. The filter is a tree, so nested groups need a new editor and no data change. @module */
import type { CellValue, Column, KindId, Row } from './dataset'
import { compareValues, dayOf, displayValue, fold, writeValue, type Language } from './value_kinds'

export type Operator =
  | 'equals' | 'differs' | 'contains' | 'excludes' | 'starts' | 'ends'
  | 'less' | 'at_most' | 'greater' | 'at_least' | 'between'
  | 'is' | 'is_not' | 'is_true' | 'is_false' | 'empty' | 'filled'
export type Operand = CellValue | readonly CellValue[]
export type Rule = Readonly<{ type: 'rule'; id: string; columnId: string; operator: Operator; operand: Operand }>
export type Group = Readonly<{ type: 'group'; id: string; join: 'and' | 'or'; items: readonly (Rule | Group)[] }>

export const noFilter: Group = { type: 'group', id: 'root', join: 'and', items: [] }

export const operators: Readonly<Record<KindId, readonly Operator[]>> = {
  text: ['contains', 'excludes', 'equals', 'differs', 'starts', 'ends', 'empty', 'filled'],
  number: ['equals', 'differs', 'less', 'at_most', 'greater', 'at_least', 'between', 'empty', 'filled'],
  date: ['equals', 'less', 'at_most', 'greater', 'at_least', 'between', 'empty', 'filled'],
  time: ['equals', 'less', 'at_most', 'greater', 'at_least', 'between', 'empty', 'filled'],
  choice: ['is', 'is_not', 'empty', 'filled'],
  boolean: ['is_true', 'is_false', 'empty', 'filled'],
}

/** How many values an operator needs. `many` takes one or more choices. */
export function operandCount(operator: Operator): 0 | 1 | 2 | 'many' {
  if (['empty', 'filled', 'is_true', 'is_false'].includes(operator)) return 0
  if (operator === 'between') return 2
  return operator === 'is' || operator === 'is_not' ? 'many' : 1
}

const listOf = (operand: Operand) => Array.isArray(operand) ? operand as readonly CellValue[] : [operand as CellValue]

/** An unfinished rule is never applied, so it cannot hide rows silently. */
export function isComplete({ operator, operand }: Pick<Rule, 'operator' | 'operand'>) {
  const count = operandCount(operator)
  if (count === 0) return true
  const filled = listOf(operand).filter(item => item !== null && item !== '')
  if (count !== 2) return filled.length >= 1
  return filled.length === 2 && filled[0]! <= filled[1]!
}

/** An empty value matches only `empty` and the negative operators. It never becomes zero. */
function matches(rule: Rule, stored: CellValue): boolean {
  const operands = listOf(rule.operand), [first, second] = operands
  // A day compared with a moment means the whole day.
  const cell = typeof stored === 'number' && typeof first === 'string' ? dayOf(stored) : stored
  switch (rule.operator) {
    case 'empty': return cell === null
    case 'filled': return cell !== null
    case 'is_true': return cell === true
    case 'is_false': return cell === false
    case 'is': return operands.includes(cell)
    case 'is_not': return !operands.includes(cell)
    case 'differs': return typeof cell === 'string' ? fold(cell) !== fold(String(first)) : cell !== first
    case 'excludes': return cell === null || !fold(String(cell)).includes(fold(String(first)))
  }
  if (cell === null || first === null) return false
  if (typeof cell === 'string' && typeof first === 'string') {
    const text = fold(cell), wanted = fold(first)
    switch (rule.operator) {
      case 'equals': return text === wanted
      case 'contains': return text.includes(wanted)
      case 'starts': return text.startsWith(wanted)
      case 'ends': return text.endsWith(wanted)
    }
  }
  switch (rule.operator) {
    case 'equals': return cell === first
    case 'less': return cell < first
    case 'at_most': return cell <= first
    case 'greater': return cell > first
    case 'at_least': return cell >= first
    case 'between': return cell >= first && second !== null && cell <= second
  }
  return false
}

export function passes(item: Rule | Group, cells: Row['cells']): boolean {
  if (item.type === 'rule') return matches(item, cells[item.columnId] ?? null)
  if (!item.items.length) return true
  return item.join === 'and' ? item.items.every(part => passes(part, cells)) : item.items.some(part => passes(part, cells))
}

export function rulesOf(item: Rule | Group): readonly Rule[] {
  return item.type === 'rule' ? [item] : item.items.flatMap(rulesOf)
}

/** The filter without rules that name a missing column or a kind that no longer offers the operator. */
export function pruneFilter(filter: Group, columns: readonly Column[]): Group {
  const items = filter.items.flatMap((item): (Rule | Group)[] => {
    if (item.type === 'group') {
      const group = pruneFilter(item, columns)
      return group.items.length ? [group] : []
    }
    const column = columns.find(({ id }) => id === item.columnId)
    if (!column || !operators[column.kind].includes(item.operator)) return []
    if (column.kind !== 'choice' || operandCount(item.operator) === 0) return [item]
    const known = listOf(item.operand).filter(id => column.choices.some(choice => choice.id === id))
    return known.length ? [known.length === listOf(item.operand).length ? item : { ...item, operand: known }] : []
  })
  return items.length === filter.items.length && items.every((item, position) => item === filter.items[position])
    ? filter : { ...filter, items }
}

/** Rows that pass the whole filter and then the search, in their original order. */
export function findRows(rows: readonly Row[], filter: Group, query: string, searched: readonly Column[], language: Language) {
  const wanted = fold(query.trim())
  if (!filter.items.length && !wanted) return rows
  return rows.filter(row => passes(filter, row.cells) && (!wanted || searched.some(column => {
    const cell = row.cells[column.id] ?? null
    return cell !== null && (fold(displayValue(column, cell, language)).includes(wanted) ||
      fold(writeValue(column, cell)).includes(wanted))
  })))
}

export type SortKey = Readonly<{ column: Column; descending: boolean }>

/** Rows in order of the first key that tells them apart. Ties keep their input order and empty values stay last. */
export function orderRows(rows: readonly Row[], keys: readonly SortKey[], locale: Language['locale']): readonly Row[] {
  return [...rows].sort((a, b) => {
    for (const { column, descending } of keys) {
      const x = a.cells[column.id] ?? null, y = b.cells[column.id] ?? null
      const order = x === null || y === null ? Number(x === null) - Number(y === null) : (descending ? -1 : 1) * compareValues(column, x, y, locale)
      if (order) return order
    }
    return 0
  })
}

/** Where a query first appears in displayed text, despite case and marks. */
export function matchIn(text: string, query: string): readonly [number, number] | undefined {
  const wanted = fold(query.trim())
  if (!wanted) return
  let folded = ''
  const starts: number[] = []
  let position = 0
  for (const character of text) {
    for (const unit of fold(character)) for (let i = 0; i < unit.length; i++) starts.push(position)
    folded += fold(character)
    position += character.length
  }
  const found = folded.indexOf(wanted)
  if (found < 0) return
  const end = starts[found + wanted.length]
  return [starts[found], end ?? text.length]
}
