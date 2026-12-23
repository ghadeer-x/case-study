/**
 * Write the TypeScript shape of every object and interface in the compiled Suites.
 * Rules:
 * - The output depends on the definitions alone, so the build can tell when it is out of date.
 * - A Module's relationships belong to the object they extend. Two Modules may not give one name two meanings.
 * - Each object, field and link carries its English meaning, so a developer reads the business definition in the editor.
 * - Identifiers and declared units emit branded types so callers cannot mix record IDs or incompatible units.
 * @module
 */
import type {
  ChangeRule as Action,
  CompiledSuite,
  ObjectRules,
  PropertyRule as Property,
  RelationshipRule as Relationship,
} from '@a27/ontology-sdk/release'

type ValueTypeRule = { parts: Record<string, { type: string; unit?: string }> }
type Link = { to: string; many: boolean; key: string }
/** The static object of one Action, as code imports it. */
function actionObject(object: string, name: string, action: Action) {
  const fields = [`object: '${object}'`, `action: '${name}'`, `from: ${JSON.stringify(list(action.from))}`,
    `to: ${JSON.stringify(list(action.to))}`, `writes: ${JSON.stringify(action.writes ?? [])}`,
    `derives: ${JSON.stringify(action.derives ?? [])}`, `follows: ${JSON.stringify(list(action.requires_action))}`]
  return `${name}: { ${fields.join(', ')} }`
}
type Shape = { key: string; rules: ObjectRules; links: Map<string, Link>; writes: Map<string, Relationship & { extends: string[] }> }

const list = (value?: string | string[]) => value === undefined ? [] : [value].flat()
const union = (names: string[]) => names.length ? names.map(name => `'${name}'`).join(' | ') : 'never'

const unitTypes: Readonly<Record<string, string>> = {
  currency_code: 'CurrencyCode',
  percent: 'Percent',
  byte: 'ByteSize',
  pixel: 'PixelCount',
}

function valueType({ type, unit, many, choices }: Property) {
  const scalar = type === 'choice' ? union(Object.keys(choices ?? {}))
    : unit && unitTypes[unit] ? unitTypes[unit]
    : type === 'date' ? 'CalendarDay'
    : type === 'date_time' ? 'Timestamp'
    : type === 'integer' ? 'number'
    : type === 'decimal' ? '`${number}`'
    : type === 'boolean' ? 'boolean'
    : 'string'
  return many ? (type === 'choice' ? `(${scalar})[]` : scalar + '[]') : scalar
}

/** `target` names one object, or several joined by `|` for a link that may point at any of them. */
function linkValueType(target: string, cardinality: string) {
  const id = `RecordId<${union(target.split('|'))}>`
  return cardinality === 'many_to_many' ? `${id}[]` : id
}

function block(entries: string[], indent: string) {
  return entries.length ? `{\n${entries.map(entry => indent + '  ' + entry).join('\n')}\n${indent}}` : '{}'
}

/** Editors show this comment beside the name it explains. */
const comment = (meaning?: string, gap = ' ') => meaning ? `/** ${meaning.replaceAll('*/', '* /')} */${gap}` : ''

function property([name, rule]: [string, Property], meaning?: string) {
  return `${comment(meaning)}${name}: ${valueType(rule)}${rule.optional && !rule.many ? ' | null' : ''}`
}

function link(shape: Shape, owner: string, name: string, value: Link) {
  if (shape.rules.properties?.[name]) throw Error(`${owner}.${name} is both a property and a relationship`)
  const previous = shape.links.get(name)
  if (previous && (previous.to !== value.to || previous.many !== value.many)) {
    throw Error(`${owner}.${name} has two meanings: ${previous.to} and ${value.to}`)
  }
  shape.links.set(name, value)
}

/** The values one Action accepts. A form may still leave out a field that the caller's grants or a rule exclude. */
function inputs(shape: Shape, name: string, action: Action, unitOf: (field: string) => string | undefined) {
  const { properties = {}, states = {} } = shape.rules
  const creates = list(action.from).includes('new')
  const required = new Set(list(action.to).flatMap(state => states[state]?.required ?? []))
  const values = (action.writes ?? []).filter(key => !action.derives?.includes(key)).map(key => {
    const rule = properties[key]
    const relationship = shape.writes.get(key)
    const target = shape.links.get(key)?.to
    if (!rule && !relationship) throw Error(`Unknown field ${key} in ${name}`)
    const type = rule ? valueType({ ...rule, unit: unitOf(key) ?? rule.unit }) : linkValueType(target!, relationship!.cardinality)
    const optional = rule?.optional ?? relationship?.optional ?? false
    const needed = creates && (required.has(key) || !optional && rule?.default === undefined)
    return `${key}${needed ? '' : '?'}: ${type}${optional ? ' | null' : ''}`
  })
  for (const [key, relationship] of shape.writes) {
    if (relationship.extends.includes(name)) {
      const target = shape.links.get(key)?.to
      values.push(`${key}?: ${linkValueType(target!, relationship.cardinality)}${relationship.optional ? ' | null' : ''}`)
    }
  }
  return `${name}: ${values.length ? `{ ${values.join('; ')} }` : 'Record<string, never>'}`
}

export function generateObjects({ definitions, catalogs }: Pick<CompiledSuite, 'definitions' | 'catalogs'>): string {
  const messages: Record<string, string> = Object.assign({}, ...catalogs.filter(item => item.locale === 'en').map(item => item.messages))
  const meaning = (key: string) => messages[key + '.meaning']
  const shapes = new Map<string, Shape>()
  const valueTypes = new Map<string, { key: string; rule: ValueTypeRule }>()
  const interfaces = new Map<string, { key: string; properties: Record<string, Property> }>()
  for (const { path, kind, name, data } of definitions) {
    const root = path.split('/')[0] + '.' + name
    // The shared file declares concepts every Suite can implement. A blueprint may declare its own.
    for (const [key, contract] of Object.entries((data.interfaces ?? {}) as Record<string, { properties: Record<string, Property> }>)) {
      interfaces.set(key, { key: root + '.interfaces.' + key, properties: contract.properties })
    }
    for (const [key, rule] of Object.entries((data.value_types ?? {}) as Record<string, ValueTypeRule>)) {
      valueTypes.set(key, { key: root + '.value_types.' + key, rule })
    }
    if (kind !== 'blueprint') continue
    for (const [key, rules] of Object.entries(data.objects as unknown as Record<string, ObjectRules>)) {
      shapes.set(name + '.' + key, { key: root + '.' + key, rules, links: new Map(), writes: new Map() })
    }
  }
  function relate(key: string, owner: string, name: string, target: string, relationship: Relationship, actions: string[]) {
    const shape = shapes.get(owner)
    if (!shape) throw Error('Unknown object ' + owner)
    link(shape, owner, name, { to: target, many: relationship.cardinality.endsWith('_many'), key })
    const existing = shape.writes.get(name)
    shape.writes.set(name, { ...relationship, extends: [...new Set([...existing?.extends ?? [], ...actions])] })
    if (!relationship.inverse) return
    const many = relationship.cardinality.startsWith('many_')
    // Every object that provides a shared concept can be reached backwards through it.
    const targets = shapes.has(target) ? [target]
      : [...shapes].filter(([, item]) => item.rules.implements?.includes(target)).map(([key]) => key)
    for (const item of targets) link(shapes.get(item)!, item, relationship.inverse, { to: owner, many, key: key + '.inverse' })
  }
  for (const { path, kind, name, data } of definitions) {
    const root = path.split('/')[0] + '.' + name
    if (kind === 'blueprint') {
      for (const [key, rules] of Object.entries(data.objects as unknown as Record<string, ObjectRules>)) {
        for (const [field, relationship] of Object.entries(rules.relationships ?? {})) {
          const target = relationship.target_interface ?? list(relationship.target).map(item => name + '.' + item).join('|')
          relate(root + '.' + key + '.relationships.' + field, name + '.' + key, field, target, relationship, [])
        }
      }
    } else if (kind === 'module') {
      for (const [field, relationship] of Object.entries((data.relationships ?? {}) as unknown as Record<string, Relationship>)) {
        relate(root + '.relationships.' + field, relationship.object!, field, String(relationship.target), relationship,
          (relationship.actions ?? []).map(action => action.split('.').at(-1)!))
      }
    }
  }
  /** A grouped field means what its value type's part means. */
  const partUnit = (rules: ObjectRules, field: string) => {
    for (const { type, ...parts } of Object.values(rules.groups ?? {})) {
      const part = Object.entries(parts).find(([, name]) => name === field)?.[0]
      if (part) return valueTypes.get(type)?.rule.parts[part]?.unit
    }
  }
  // Which aggregate each member joins, from its blueprint links and the module links that cross blueprints.
  const joins = new Map<string, string>()
  for (const { kind, name, data } of definitions) {
    if (kind === 'blueprint') {
      for (const [key, rules] of Object.entries(data.objects as unknown as Record<string, ObjectRules>)) {
        for (const relationship of Object.values(rules.relationships ?? {})) {
          if (relationship.aggregate && typeof relationship.target === 'string') joins.set(name + '.' + key, name + '.' + relationship.target)
        }
      }
    } else if (kind === 'module') {
      for (const relationship of Object.values((data.relationships ?? {}) as unknown as Record<string, Relationship>)) {
        if (relationship.aggregate) joins.set(relationship.object!, String(relationship.target))
      }
    }
  }
  const rootOf = (object: string) => {
    let current = object
    for (let step = 0; joins.has(current) && step < joins.size + 1; step++) current = joins.get(current)!
    return current
  }
  const output: string[] = []
  for (const [name, { key: contract, properties }] of [...interfaces].sort(([a], [b]) => a < b ? -1 : 1)) {
    const own = Object.entries(properties).filter(([key]) => !['id', 'state', 'state_group'].includes(key))
    output.push(`  ${comment(meaning(contract), '\n  ')}${name}: {\n    states: string\n    properties: ${block(own.map(entry => property(entry)), '    ')}\n    links: {}\n    actions: {}\n  }`)
  }
  for (const [name, shape] of [...shapes].sort(([a], [b]) => a < b ? -1 : 1)) {
    const { rules } = shape
    output.push([`  ${comment(meaning(shape.key), '\n  ')}'${name}': {`,
      `    states: ${union(Object.keys(rules.states ?? {}))}`,
      `    properties: ${block(Object.entries(rules.properties ?? {})
        .map(([field, rule]) => property([field, { ...rule, unit: partUnit(rules, field) ?? rule.unit }],
          meaning(shape.key + '.properties.' + field))), '    ')}`,
      `    links: ${block([...shape.links].map(([name, { to, many, key }]) => `${comment(meaning(key))}${name}: { to: ${union(to.split('|'))}; many: ${many} }`), '    ')}`,
      rules.groups ? `    groups: ${block(Object.entries(rules.groups ?? {}).map(([group, { type, ...parts }]) =>
        `${group}: { type: '${type}'; parts: { ${Object.entries(parts).map(([part, field]) => `${part}: '${field}'`).join('; ')} } }`), '    ')}` : undefined,
      `    actions: ${block(Object.entries(rules.actions ?? {}).filter(([, action]) => !action.requires_action)
        .map(([key, action]) => inputs(shape, key, action, field => partUnit(rules, field))), '    ')}`,
      '  }'].filter(line => line !== undefined).join('\n'))
  }
  // One static object per blueprint, then per object: what code binds to instead of writing names.
  const blueprints = new Map<string, string[]>()
  for (const [name, { rules }] of [...shapes].sort(([a], [b]) => a < b ? -1 : 1)) {
    const [blueprint, object] = name.split('.')
    const actions = Object.entries(rules.actions ?? {}).map(([key, action]) => '        ' + actionObject(name, key, action))
    blueprints.set(blueprint, [...blueprints.get(blueprint) ?? [], [`    ${object}: {`,
      `      object: '${name}',`, `      aggregate: '${rootOf(name)}',`,
      `      states: ${JSON.stringify(Object.keys(rules.states ?? {}))},`,
      `      actions: {`, actions.join(',\n'), '      },', '    }'].join('\n')])
  }
  const staticObjects = ['/** Every object and Action the Suites declare, as values code imports. A Suite name is never typed by hand. */',
    'export const suite = {', ...[...blueprints].map(([name, objects]) => `  ${name}: {\n${objects.join(',\n')},\n  },`), '} as const', '']
  const values = [...valueTypes].sort(([a], [b]) => a < b ? -1 : 1)
  const valueName = (name: string) => name.split('_').map(word => word[0].toUpperCase() + word.slice(1)).join('') + 'Value'
  const valueOutput = values.map(([name, { key, rule }]) => `${comment(meaning(key), '\n')}export interface ${valueName(name)} ${block(
    Object.entries(rule.parts).map(([part, item]) => property([part, item])), '')}`)
  const domainImport = `import type { ByteSize, CalendarDay, CurrencyCode, Percent, PixelCount, RecordId, Timestamp } from '#values/domain_types'`
  return ['/** Generated from the Suite definitions by `release:sync`. Change the definitions, not this file. @module */',
    domainImport, ...valueOutput,
    `/** Every value type the release declares, by name. */\nexport type SuiteValueTypes = ${block(values.map(([name]) => `${name}: ${valueName(name)}`), '')}`,
    'export type SuiteObjects = {', ...output, '}', '', ...staticObjects].join('\n')
}
