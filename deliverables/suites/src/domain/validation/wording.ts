/**
 * Every business concept has a name and a meaning in English and Arabic, and no concept is modeled twice.
 *
 * Rules:
 * - A declared name needs a label. An object, a field, a link and a shared concept also need a meaning, which has to say
 *   more than the label does. A rule's label is what a person is told when a change breaks it.
 * - A catalog key that names nothing is refused, so a renamed field cannot leave its old wording behind.
 * - An object may list the other words people use for it under `also_called`. Another object that takes one of those
 *   words, or the same name or label, describes a concept that already exists.
 * - Two fields of one object cannot share a label or a meaning, because neither a person nor an agent could tell them apart.
 * - A text field cannot carry an object's name. It has to be a link to that object.
 * @module
 */
import { entries, list, mapping, pointer, type Mapping, type Report, type SuiteDocument } from '#domain/model'

type Word = Readonly<{ key: string, at: string, meaning?: true, optional?: true }>
type Locale = 'en' | 'ar'
type Concept = Readonly<{ id: string, name: string, key: string, doc: SuiteDocument, at: string }>

const locales: readonly Locale[] = ['en', 'ar']
const suiteOf = (doc: SuiteDocument) => doc.path.split('/')[0]
const keyOf = (doc: SuiteDocument) => suiteOf(doc) + '.' + doc.name

/** One spelling per word: case, separators, Arabic vowel marks and the elongation mark make no difference. */
const plain = (text: string) => text.normalize('NFKD').replace(/[\p{M}\u0640]/gu, '').toLowerCase()
  .replace(/[\s_]+/g, ' ').trim()
const split = (text = '') => text.split(/[,،]/).map(item => item.trim()).filter(Boolean)

function fieldWords(owner: string, at: string, data: Mapping): Word[] {
  return [
    ...entries(data.properties).flatMap(([name, rule]): Word[] => {
      const key = owner + '.properties.' + name
      const place = at + pointer('properties', name)
      return [{ key, at: place, meaning: true },
        ...entries(rule.choices).map(([choice]) => ({ key: key + '.choices.' + choice, at: place + pointer('choices', choice) }))]
    }),
    ...entries(data.relationships).flatMap(([name, rule]): Word[] => {
      const key = owner + '.relationships.' + name
      const place = at + pointer('relationships', name)
      return [{ key, at: place, meaning: true },
        ...(rule.inverse ? [{ key: key + '.inverse', at: place + '/inverse', meaning: true as const }] : []),
        ...fieldWords(key, place, { properties: rule.properties })]
    }),
  ]
}

/** The names one definition declares, in declared order. */
function words(doc: SuiteDocument): Word[] {
  const root = keyOf(doc)
  const named = (group: string, owner = root, at = '', data = doc.data): Word[] => entries(data[group])
    .map(([name]) => ({ key: owner + '.' + group + '.' + name, at: at + pointer(group, name) }))
  const found: Word[] = doc.kind === 'shared' ? [] : [{ key: root, at: pointer(doc.kind) }]
  for (const [name, rules] of entries(doc.data.objects)) {
    const key = root + '.' + name
    const at = pointer('objects', name)
    found.push({ key, at, meaning: true }, ...fieldWords(key, at, rules),
      ...['states', 'actions'].flatMap(group => named(group, key, at, rules)))
  }
  if (doc.kind === 'module') {
    found.push(...fieldWords(root, '', { relationships: doc.data.relationships }))
  }
  for (const [name] of entries(doc.data.interfaces)) {
    found.push({ key: root + '.interfaces.' + name, at: pointer('interfaces', name), meaning: true })
  }
  for (const [name] of entries(doc.data.value_types)) {
    found.push({ key: root + '.value_types.' + name, at: pointer('value_types', name), meaning: true })
  }
  found.push(...['data_sources', 'state_groups', 'roles', 'profiles'].flatMap(group => named(group)))
  return found
}

function concepts(doc: SuiteDocument): Concept[] {
  return [
    ...entries(doc.data.objects).map(([name]) => ({ id: doc.name + '.' + name, name, doc,
      key: keyOf(doc) + '.' + name, at: pointer('objects', name) })),
    ...entries(doc.data.interfaces).map(([name]) => ({ id: name, name, doc,
      key: keyOf(doc) + '.interfaces.' + name, at: pointer('interfaces', name) })),
  ]
}

export function validateWording(documents: readonly SuiteDocument[], report: Report): void {
  const catalogs = new Map(documents.filter(doc => doc.kind === 'messages').map(doc => [doc.name, doc]))
  const definitions = documents.filter(doc => doc.kind !== 'messages')
  const text = (doc: SuiteDocument, locale: Locale, key: string) =>
    catalogs.get(suiteOf(doc) + '.' + locale)?.data[key] as string | undefined
  const known = new Map<string, Set<string>>()

  for (const doc of definitions) {
    const suite = suiteOf(doc)
    const keys = known.get(suite) ?? new Set([suite])
    known.set(suite, keys)
    // An application or Blueprint may introduce itself in a sentence.
    if (doc.kind !== 'shared') keys.add(keyOf(doc) + '.description')
    const objects = new Set(concepts(doc).map(item => item.key))
    for (const { key, at, meaning } of words(doc)) {
      keys.add(key)
      if (meaning) keys.add(key + '.meaning')
      if (objects.has(key)) keys.add(key + '.also_called')
      for (const locale of locales) {
        const label = text(doc, locale, key)
        if (!label) report(doc, at, 'missing_label', `${key} has no label in ${suite}/messages/${locale}.json`)
        if (!meaning) continue
        const says = text(doc, locale, key + '.meaning')
        if (!says) report(doc, at, 'missing_meaning', `${key}.meaning is not in ${suite}/messages/${locale}.json`)
        else if (label && plain(says) === plain(label)) {
          report(doc, at, 'missing_meaning', `${key}.meaning only repeats the label in ${suite}/messages/${locale}.json`)
        }
      }
    }
  }
  for (const [name, doc] of catalogs) {
    const keys = known.get(name.split('.')[0])
    for (const key of Object.keys(doc.data)) {
      if (!keys?.has(key)) report(doc, pointer(key), 'unknown_label', key + ' names nothing the Suites declare')
    }
  }
  const owners = refuseDuplicateConcepts(definitions.flatMap(concepts), text, report)
  for (const doc of definitions) refuseAmbiguousFields(doc, owners, text, report)
}

type Text = (doc: SuiteDocument, locale: Locale, key: string) => string | undefined

/** @returns The concept that owns each word in each language. */
function refuseDuplicateConcepts(all: readonly Concept[], text: Text, report: Report) {
  const owners = new Map<string, Concept>()
  for (const concept of all) {
    const { doc, key, at } = concept
    // A concept that clashes in both languages is still one mistake.
    let clash: string | undefined
    const claims = locales.flatMap(locale => [
      ...(locale === 'en' ? [concept.name] : []), text(doc, locale, key) ?? '',
      ...split(text(doc, locale, key + '.also_called')),
    ].map(word => ({ word, claim: locale + ':' + plain(word) })))
    const meanings = locales.map(locale => text(doc, locale, key + '.meaning') ?? '')
      .map(word => ({ word, claim: 'meaning:' + plain(word) }))
    for (const { word, claim } of [...claims, ...meanings]) {
      if (!word) continue
      const owner = owners.get(claim)
      if (owner && owner !== concept) clash ??= `${concept.id} repeats ${owner.id}, which already means “${word}”`
      else owners.set(claim, concept)
    }
    if (clash) report(doc, at, 'duplicate_concept', clash)
  }
  return owners
}

function refuseAmbiguousFields(doc: SuiteDocument, owners: ReadonlyMap<string, Concept>, text: Text, report: Report) {
  for (const [name, rules] of entries(doc.data.objects)) {
    const owner = keyOf(doc) + '.' + name
    const used = new Map<string, string>()
    for (const group of ['properties', 'relationships'] as const) {
      for (const [field, rule] of entries(rules[group])) {
        const key = owner + '.' + group + '.' + field
        const at = pointer('objects', name, group, field)
        let twin: string | undefined
        let concept: Concept | undefined
        for (const locale of locales) {
          const label = text(doc, locale, key) ?? ''
          for (const [kind, words] of [['label', label], ['meaning', text(doc, locale, key + '.meaning') ?? '']]) {
            if (!words) continue
            const claim = locale + ':' + kind + ':' + plain(words)
            twin ??= used.get(claim)
            if (!used.has(claim)) used.set(claim, field)
          }
          if (group === 'properties' && rule.type === 'text') concept ??= owners.get(locale + ':' + plain(label))
        }
        if (group === 'properties' && rule.type === 'text') concept ??= owners.get('en:' + plain(field))
        if (twin) report(doc, at, 'duplicate_field', `${field} reads the same as ${twin} on ${name}`)
        if (concept) report(doc, at, 'concept_as_text', `${field} holds the name of ${concept.id}. Declare a relationship to it`)
      }
    }
  }
}
