/** Reject authoring errors before any definition becomes available for execution. @module */
import { test } from 'node:test'
import { Approval } from '#tests/harness/index'
import { sources } from '#sources'
import { bundledRelease } from '@a27/suites/bundled'
import { inspectManifest } from '@a27/suites/manifest'
import { validateSuite } from '@a27/suites/validate'

test('a binding must target an implementation of its declared interface', () => {
  // Given an Address Book that tries to use a social account as a party
  const path = 'core/modules/address_book.yaml'
  const files = sources().map(file => file.path === path
    ? { path, text: file.text.replace('directory.person', 'directory.social_account') } : file)
  // When the author validates the dependency set
  const result = validateSuite(files)
  // Then the error belongs to the binding and the invalid graph stays private
  const issue = result.ok ? undefined : result.errors.find(error => error.code === 'invalid_binding')
  Approval.verify(import.meta.url, 'binding', issue ? { code: issue.code, path: issue.path, line: issue.line } : null)
})

test('a binding stated once for the Suite holds in every module that does not bind the link itself', () => {
  // Given Credit Management, which says once that every party to an agreement is an organization
  const management = 'private_credit/modules/credit_management.yaml'
  const operations = 'private_credit/modules/credit_operations.yaml'
  const wide = '    suite_wide: true\n'
  function check(edits: Record<string, (text: string) => string>) {
    const result = validateSuite(sources().map(file => edits[file.path] ? { ...file, text: edits[file.path](file.text) } : file))
    if (!result.ok) return result.errors.map(({ code, path, message }) => ({ code, path, message }))
    return result.value.graph.edges.filter(edge => edge.from.startsWith('binding:credit_operations.facilities.agreement_party')
      && edge.kind === 'binds').map(edge => edge.to)
  }
  // When Credit Operations relies on it, binds the link itself, also claims it for the Suite, or nobody claims it
  const own = (text: string) => text.replace('relationships:\n', 'bindings:\n  - relationship: facilities.agreement_party.party\n' +
    '    targets: [directory.organization]\n' + 'relationships:\n')
  // Then the inherited binding is the same binding, a second claim is refused, and an unclaimed link must be bound
  Approval.verify(import.meta.url, 'suite_wide', {
    inherited: check({}),
    ownBinding: check({ [operations]: own }),
    secondClaim: check({ [operations]: text => own(text).replace('targets: [directory.organization]\nrelationships:',
      'targets: [directory.organization]\n' + wide + 'relationships:') }),
    unclaimed: check({ [management]: text => text.replace(wide, '') }),
  })
})

test('a record belongs to at most one other record, through one required link, never to itself', () => {
  // Given Facilities, where a margin step belongs to its price and a price to its agreement
  const path = 'private_credit/blueprints/facilities.yaml'
  function check(update: (text: string) => string) {
    const result = validateSuite(sources().map(file => file.path === path ? { ...file, text: update(file.text) } : file))
    return result.ok ? 'valid' : result.errors.map(({ code, message }) => ({ code, message }))
  }
  const step = '      pricing_term: {target: pricing_term, cardinality: many_to_one, contains: true, aggregate: true}'
  // When a step also belongs to its agreement, belongs through an optional link, or a price belongs to its own step
  Approval.verify(import.meta.url, 'containment', {
    declared: check(text => text),
    twice: check(text => text.replace(step, step + '\n      agreement: {target: agreement, cardinality: many_to_one, contains: true}')),
    optional: check(text => text.replace(step, step.replace('contains: true', 'optional: true, contains: true'))),
    cycle: check(text => text.replace('      agreement: {target: agreement, cardinality: many_to_one, contains: true, aggregate: true}\n      facility: {target: facility',
      '      agreement: {target: agreement, cardinality: many_to_one}\n      step: {target: margin_step, cardinality: many_to_one, contains: true}\n      facility: {target: facility')),
  })
})

test('a record joins one aggregate, through one required link, and every aggregate ends at a root', () => {
  // Given the facility ledger, which crosses modules, and the agreement terms
  const files = { module: 'private_credit/modules/credit_operations.yaml', servicing: 'private_credit/blueprints/financing_servicing.yaml',
    facilities: 'private_credit/blueprints/facilities.yaml' } as const
  function check(edits: Partial<Record<keyof typeof files, (text: string) => string>>) {
    const result = validateSuite(sources().map(file => {
      const key = (Object.keys(files) as (keyof typeof files)[]).find(name => files[name] === file.path)
      return key && edits[key] ? { ...file, text: edits[key]!(file.text) } : file
    }))
    return result.ok ? 'valid' : result.errors.map(({ code, message }) => ({ code, message }))
  }
  const receiptLink = '      financing_contract: {target: financing_contract, cardinality: many_to_one, aggregate: true}\n      reverses:'
  // When a receipt joins two aggregates or through an optional link, or a contract joins through its own receipt
  Approval.verify(import.meta.url, 'aggregates', {
    declared: check({}),
    twice: check({ servicing: text => text.replace(receiptLink,
      '      financing_contract: {target: financing_contract, cardinality: many_to_one, aggregate: true}\n      also: {target: financing_contract, cardinality: many_to_one, aggregate: true}\n      reverses:') }),
    optional: check({ servicing: text => text.replace(receiptLink, receiptLink.replace('aggregate: true', 'optional: true, aggregate: true')) }),
    loop: check({ module: text => text.replace('    object: financing_servicing.financing_contract\n    target: facilities.facility\n    cardinality: many_to_one',
      '    object: financing_servicing.financing_contract\n    target: financing_servicing.receipt\n    cardinality: many_to_one\n    aggregate: true') }),
  })
})

test('a profile reaches records only through a party link whose record belongs to another', () => {
  // Given the portal profile that reaches agreements through their beneficiary parties
  const path = 'private_credit/modules/credit_management.yaml'
  const through = 'through: {link: facilities.agreement_party.party, when: {role: [beneficiary]}, shows: [facilities.agreement_party.party]}'
  function check(update: string) {
    const result = validateSuite(sources().map(file => file.path === path ? { path, text: file.text.replace(through, update) } : file))
    return result.ok ? 'valid' : result.errors.map(({ code, path: at, message }) => ({ code, at, message }))
  }
  // When it names an unknown link, a link whose record belongs to nothing, a role the party has not got,
  // or shows a link from a record it never reaches
  Approval.verify(import.meta.url, 'reach', {
    declared: check(through),
    unknown: check('through: {link: facilities.agreement_party.signatory}'),
    belongsNowhere: check('through: {link: directory.affiliation.institution}'),
    unknownRole: check('through: {link: facilities.agreement_party.party, when: {role: [observer]}}'),
    showsUnreached: check('through: {link: facilities.agreement_party.party, shows: [directory.affiliation.institution]}'),
  })
})

test('a concept can list Library materials only in the module that binds them', () => {
  // Given the Knowledge application whose concepts can list their materials
  const files = sources()
  const application = 'knowledge/applications/classifications.yaml'
  const module = 'knowledge/modules/knowledge.yaml'
  // When a module tries to shadow a field
  function check(path: string, update: (text: string) => string) {
    const result = validateSuite(files.map(file => file.path === path ? { path, text: update(file.text) } : file))
    return result.ok ? result.value.graph.edges.find(edge => edge.kind === 'inverse_of' &&
      edge.to === 'relationship:knowledge.classifications')?.from : result.errors.map(issue => issue.code)
  }
  // Then only the valid binding supplies the inverse, which cannot mask a concept's own fields
  Approval.verify(import.meta.url, 'inverse', {
    bound: check(application, text => text),
    shadowed: check(module, text => text.replace('inverse: materials', 'inverse: label_en')),
  })
})

test('money is a value of two fields, and a unit nobody defined is refused', () => {
  // Given a financing contract whose purchase_cost_money groups its purchase_cost and currency into one money value
  const path = 'private_credit/blueprints/financing_servicing.yaml'
  function check(...edits: [string, string][]) {
    const result = validateSuite(sources().map(file => file.path === path
      ? { path, text: edits.reduce((text, [from, to]) => text.replace(from, to), file.text) } : file))
    return result.ok ? 'valid' : result.errors.map(({ code, path: at, message }) => ({ code, at, message }))
  }
  const amount = 'purchase_cost: {type: decimal}'
  // Then the group must bind each part once to a field of the part's type, and say what the fields mean itself
  Approval.verify(import.meta.url, 'units', {
    declared: check(),
    text: check([amount, 'purchase_cost: {type: text}']),
    missing: check(['purchase_cost_money: {type: money, amount: purchase_cost, currency: currency}', 'purchase_cost_money: {type: money, amount: purchase_cost, price: currency}']),
    extra: check(['purchase_cost_money: {type: money, amount: purchase_cost, currency: currency}', 'purchase_cost_money: {type: money, amount: purchase_cost, currency: currency, rate: title}']),
    unknownType: check(['purchase_cost_money: {type: money,', 'purchase_cost_money: {type: price,']),
    half: check([amount, 'purchase_cost: {type: decimal, optional: true}']),
    unitOnPart: check(['currency: {type: text}', 'currency: {type: text, unit: currency_code}']),
    unknownUnit: check(['currency: {type: text}', 'currency: {type: text, unit: riyals}']),
    words: check([amount, 'purchase_cost: {type: decimal, default: "ten"}']),
  })
})

test('schema errors identify the source format and exact field without coercion', () => {
  // Given an invalid cardinality, a quoted optional flag and a future format
  const edits = new Map([
    ['core/blueprints/contacts.yaml', ['one_to_one', 'invalid']],
    ['private_credit/blueprints/facilities.yaml', ['utilisation_date: {type: date, optional: true}', 'utilisation_date: {type: date, optional: "true"}']],
    ['core/blueprints/calendar.yaml', ['format: 1', 'format: 9']],
  ])
  const files = sources().map(file => {
    const edit = edits.get(file.path)
    return edit ? { ...file, text: file.text.replace(edit[0], edit[1]) } : file
  })
  // When the author validates the source set
  const result = validateSuite(files)
  // Then each malformed document is reported before attempting reference resolution
  Approval.verify(import.meta.url, 'formats', result.ok ? [] :
    result.errors.map(({code, pointer}) => ({code, pointer})))
})

test('a copied permanent ID cannot identify two different actions', () => {
  // Given the same permanent ID in Facilities and Financing Servicing
  const {suite, manifest} = bundledRelease()
  const ids = {...manifest.ids,'action:facilities.agreement.mark_ready':manifest.ids['action:financing_servicing.financing_contract.approve_contract']}
  // When the packager checks the durable identities
  const issue = inspectManifest({suite,manifest:{...manifest,ids}})
  // Then the conflict blocks publication of the release
  Approval.verify(import.meta.url, 'identity', issue)
})

test('the author can locate a missing translation in a paired catalog', () => {
  // Given an English message without an Arabic equivalent
  const files = sources().map(file => file.path === 'core/messages/en.json'
    ? { ...file, text: JSON.stringify({ ...JSON.parse(file.text), 'core.missing': 'Title' }) } : file)
  // When the complete source set is validated
  const result = validateSuite(files)
  // Then the author sees the unmatched key
  Approval.verify(import.meta.url, 'translation', result.ok ? [] :
    result.errors.map(({code, pointer}) => ({code, pointer})))
})

/** Judge the real Suites after an author changes one definition and the wording that goes with it. */
function reword(file: string, before: string, after: string, words: Record<string, readonly [string, string] | null> = {}) {
  const files = sources()
  if (!files.some(item => item.path.endsWith('/' + file) && item.text.includes(before))) throw Error('Fixture failure ' + file)
  const result = validateSuite(files.map(item => {
    if (item.path.endsWith('/' + file)) return { ...item, text: item.text.replace(before, after) }
    const [, suite, locale] = /^(\w+)\/messages\/(en|ar)\.json$/.exec(item.path) ?? []
    if (!suite) return item
    const catalog = JSON.parse(item.text)
    for (const [key, pair] of Object.entries(words)) {
      if (!key.startsWith(suite + '.')) continue
      if (pair) catalog[key] = pair[locale === 'en' ? 0 : 1]
      else delete catalog[key]
    }
    return { ...item, text: JSON.stringify(catalog) }
  }))
  return result.ok ? 'valid' : result.errors.map(({ code, message }) => code + ' ' + message)
}

test('every name has a label, and every object, field and link says what it means', () => {
  // Given the real Tasks and their wording
  const task = 'core.tasks.task'
  const field = task + '.properties.estimate'
  const add = (words = {}) => reword('tasks.yaml', 'title: {type: text}', 'title: {type: text}\n      estimate: {type: integer, optional: true}', words)
  const label = { [field]: ['Estimate', 'التقدير'] as const }
  // When an author adds a field with some, all or none of its wording, or leaves old wording behind
  // Then only complete wording in both languages can be published
  Approval.verify(import.meta.url, 'wording', {
    unlabeled: add(),
    unexplained: add(label),
    repeated: add({ ...label, [field + '.meaning']: ['estimate', 'التَّقدير'] }),
    complete: add({ ...label, [field + '.meaning']: ['How many hours the work should take', 'عدد الساعات المتوقعة للعمل'] }),
    leftover: reword('tasks.yaml', 'title: {type: text}', 'title: {type: text}', { [field]: ['Estimate', 'التقدير'] }),
    linkMeaning: reword('contacts.yaml', 'inverse: contact_points', 'inverse: contact_points',
      { 'core.contacts.contact_point.relationships.contact.inverse.meaning': null }),
  })
})

test('a concept that already exists cannot be modeled again', () => {
  // Given an author who does not know that the Directory already has organizations
  const object = (name: string, english: string, arabic: string, meaning: readonly [string, string], more = {}) =>
    reword('tasks.yaml', 'objects:\n', `objects:\n  ${name}:\n    properties: {code: {type: integer}}\n`, {
      [`core.tasks.${name}`]: [english, arabic], [`core.tasks.${name}.meaning`]: meaning,
      [`core.tasks.${name}.properties.code`]: ['Code', 'الرمز'],
      [`core.tasks.${name}.properties.code.meaning`]: ['The number used to find it', 'الرقم المستخدم للعثور عليه'], ...more })
  const fresh = ['A group of tasks with one goal', 'مجموعة مهام لها هدف واحد'] as const
  const text = (field: string, english: string, arabic: string) =>
    reword('tasks.yaml', 'title: {type: text}', `title: {type: text}\n      ${field}: {type: text, optional: true}`, {
      [`core.tasks.task.properties.${field}`]: [english, arabic],
      [`core.tasks.task.properties.${field}.meaning`]: ['Who the work is for', 'المستفيد من العمل'] })
  // When the author adds one under the same name, another common word or the same meaning, or types it into a text field
  // Then the message names the concept to use, and only a new concept is accepted
  Approval.verify(import.meta.url, 'concepts', {
    sameName: object('organization', 'Client', 'عميل', fresh),
    commonWord: object('company', 'Client', 'عميل', fresh),
    sameArabicLabel: object('client', 'Client', 'شركة', fresh),
    sameMeaning: object('client', 'Client', 'عميل', ['A human being. A person can be a contact or a lender, but never the borrower on a credit agreement.', 'عميل المنشأة']),
    claimedWord: object('client', 'Client', 'عميل', fresh, { 'core.tasks.client.also_called': ['customer, firm', 'زبون'] }),
    typedAsText: text('company', 'Client', 'العميل'),
    twinField: text('heading', 'Title', 'الاسم'),
    newConcept: object('project', 'Project', 'مشروع', fresh),
  })
})

test('workflow routes and user assignments cannot be embedded in a Suite', () => {
  // Given a module that embeds a workflow and an application with a sample assignment
  const files = sources().map(file => {
    if (file.path.endsWith('/my_contacts.yaml')) return {
      ...file, text: file.text.replace('sources:', 'assignments: [{user: test, profile: book_manager}]\nsources:'),
    }
    if (file.path.endsWith('/credit_management.yaml')) return {
      ...file, text: file.text + '\nworkflows: [review_facility_terms]\n',
    }
    return file
  })
  // When the author validates the source set
  const result = validateSuite(files)
  // Then the errors identify both invalid declarations before they can enter a release
  Approval.verify(import.meta.url, 'authority', result.ok ? [] : result.errors.map(issue => issue.code + ' ' + issue.pointer))
})
