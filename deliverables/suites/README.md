# Suite authoring

Edit [Core](definitions/core/), [Knowledge](definitions/knowledge/) or [Private Credit](definitions/private_credit/) and run `pnpm validate:suites` from the repository root. The command reads the bundled definitions, compiles them in memory and reports the graph size. Failures include the path, line, column, code and JSON Pointer. No command here writes to IndexedDB, issues grants, invokes handlers or activates a release.

## Bundled release

The [release manifest](releases/bundled.json) owns declaration UUIDs, definition versions and application installation IDs. Leave these out of YAML. Run the following command from the repository root after adding declarations.

```sh
pnpm --filter @a27/suites run release:sync
```

The command compiles the sources, assigns IDs to new graph nodes, choices and application installations, and starts each new definition at version 1. It validates the full result before replacing the manifest. Repeating it with unchanged sources leaves the file untouched. Review the manifest diff alongside the source changes.

Versions follow the definitions by themselves. The manifest keeps a fingerprint of each definition's structure. When a definition's structure, Page order or names change, the command gives it its next version, once per change. Nobody names the version. The build refuses a definition that changed after its version was set, until the command runs.

For a wording change, edit the message catalogs and run `release:sync`. Wording is not part of the fingerprint, so the versions stay as they are. The command copies the English meanings into the [SDK types](../ontology_sdk/generated/suite_objects.ts), where developers read them. Activation updates the affected wording on the active catalog.

For a rename, update the source files and their references, then supply the old and new keys together. This example preserves the Triage (`my_work`) installation and all unchanged block IDs. The renamed application gets its next version.

```sh
pnpm --filter @a27/suites run release:sync \
  --rename application:my_work=application:my_agenda
```

Repeat `--rename` for independently renamed members. The command refuses missing declarations, occupied destinations and cross-kind renames. An intentional deletion requires an explicit review of the corresponding manifest entries.

The [Node loader](scripts/bundled.ts) validates the sources and manifest for the CLI and Vite. A missing identity, conflicting version or unowned translation prevents packaging. The app receives a data module and uses [Suite Management](../../ugly_skeleton/app/src/areas/suite_management/public_api.ts) to persist it after opening the database. Building, compiling or validating in isolation never changes a workspace.

## What a Suite may say

**Format 1 is frozen for new ontology features.** Use the existing vocabulary. Keep a proposed capability in the plan until it has a working consumer. Publish an action with its execution path and a test of the grant and refusal. An automatic effect needs a test of its triggering action.

A Suite describes what exists: fields and their types, labels, states, relationships, roles and permissions. It holds no screens or views: layout is presentation, and the app owns it. A field is optional or not, and a state lists the fields it needs and the fields it locks.

It never states a rule. The lowest or highest value a field may hold, which values may stand together, what must be unique, what may not loop, and every policy, comparison or calculation are written in code by the area that owns the records, each in one place. The schema has no `rules` or `conditions`. See [Core rules](../../ugly_skeleton/app/src/areas/core/_index.md), [Knowledge rules](../../ugly_skeleton/app/src/areas/knowledge/_index.md) and [Private Credit policies](../private_credit/README.md#where-a-change-goes).

| Declaration | Meaning |
| --- | --- |
| `read_permissions: [quote, discover, index]` | [Library](definitions/knowledge/blueprints/source_material.yaml) roles can grant additional uses of a readable record. The SDK reports them for each record. These grants do not execute actions or permit edits. |
| `expects: [covenant, security]` | A record of this object usually has at least one of each, linked to it. A record without them is valid. An import that finds none asks a person. [Facilities](definitions/private_credit/blueprints/facilities.yaml) uses it. |
| `derives: [outcome]` | Nobody can type this field. Activation requires code that calculates it. |

## Name and explain each concept once

The build refuses a Suite whose vocabulary is incomplete or says the same thing twice. The [wording check](src/domain/validation/wording.ts) reads both catalogs after the structure is valid.

| Key in both catalogs | Needed for | Example |
| --- | --- | --- |
| The name itself | Everything a person or agent can see | `core.directory.organization` is “Organization”. |
| The name with `.meaning` | Each object, field, link, reverse link and shared interface | What it is, when it is empty, and which value the business rules calculate |
| The name with `.also_called` | Optional, on an object or shared interface | `company, firm`, separated by commas |

| Refusal | Cause |
| --- | --- |
| `missing_label` | A declared name has no wording in one of the languages. |
| `missing_meaning` | The meaning is absent or only repeats the label. |
| `unknown_label` | The wording belongs to a name that no longer exists. |
| `duplicate_concept` | An object takes the name, label, meaning or other word of an existing one. The message says which concept to use. |
| `duplicate_field` | Two fields or links that one object declares read the same. |
| `concept_as_text` | A text field carries the name of an object. Declare a relationship to that object. |

The check compares words. It cannot tell that two concepts described in entirely different words are the same, so add every common word for a concept under `.also_called`.

## Use the package

The public functions accept an explicit array of `{ path, text }` entries. Each call starts with those sources. This lets an editor check unsaved changes without a filesystem adapter. The CLI has a separate [file reader](scripts/sources.ts).

```ts
import { compileSuite, type SuiteSource } from '@a27/suites'

const files: SuiteSource[] = [
  { path: 'core/shared.yaml', text: 'format: 1\ndata_sources:\n  shared: {}\n' },
  { path: 'core/messages/en.json', text: '{"core.shared.data_sources.shared": "Shared data"}' },
  { path: 'core/messages/ar.json', text: '{"core.shared.data_sources.shared": "بيانات مشتركة"}' },
]
const result = compileSuite(files)
if (result.ok) {
  console.log(result.value.graph.nodes.map(node => node.id))
} else {
  console.error(result.errors)
}
```

| Function | Success value | Failure example |
| --- | --- | --- |
| [parseSuite](src/application/parse_suite.ts) | Ordered documents with JSON Pointer locations | A duplicate YAML key points at its second declaration. |
| [validateSuite](src/application/validate_suite.ts) | Source documents and resolved authoring graph | A binding targets an object that lacks its required interface. |
| [compileSuite](src/application/compile_suite.ts) | A deeply frozen [CompiledSuite](../ontology_sdk/release/compiled_suite.ts) with definitions, catalogs and a graph | A role that grants an unknown action prevents compilation. |

Each function returns `{ ok: true, value }` or `{ ok: false, errors }`. Source locations use one-based lines and columns. The subpaths `@a27/suites/parse`, `@a27/suites/validate` and `@a27/suites/compile` expose each stage individually.

## Supply the dependency set

Keep [definitions/](definitions/) free of rules. YAML describes business objects, permissions, states and the applications that install them. It lays out no screen. JSON supplies labels and meanings in English and Arabic. The host enforces permissions and applies its own policies.

Every Suite is one folder in [definitions/](definitions/), and the folder's name is the Suite's name. Add a Suite by adding its folder. The compiler sees paths that start with that name and reads nothing from the application. Use paths relative to the Suite folders, with an optional `definitions/` prefix. Include referenced Core declarations. The reader accepts `<suite>/shared.yaml`, YAML in `blueprints/`, `modules/` and `applications/`, and paired `messages/en.json` and `messages/ar.json`. It never follows an include or scans Python, HTML or ontology examples. The package exports the source files for callers that supply their own loader.

The reader accepts one YAML 1.2 mapping per file, rejects duplicate keys, tags, anchors and aliases, and checks strict JSON syntax for catalogs. Limits are 1,024 files, 1,048,576 UTF-16 code units per file, 8,388,608 per batch, 64 levels and 100,000 value nodes per file.

Every YAML definition must declare `format: 1`. Ajv validates it against the [Suite schema](schemas/v1/suite.schema.json). Release validation checks the format of both the compiled definition and its payload.

## Shared interfaces

[Core shared declarations](definitions/core/shared.yaml) use Format 1 to declare the type of each field. Each field below is required and holds one value.

| Interface | Built-in fields | Blueprint properties |
| --- | --- | --- |
| `party` | `id` (UUID) | `display_name` (text) |
| `work_item` | `id` and `state` (UUID), `state_group` (text) | `title` (text) |
| `schedule` | `id` (UUID) | `title` (text), `scheduled_start` and `scheduled_end` (date_time) |

A blueprint may also declare an interface for its own objects. [Facilities](definitions/private_credit/blueprints/facilities.yaml) declares `agreement_term`, which ten of its objects implement. Evidence and reviews link to it, so the list of terms lives in one place and an agent finds it in the model.

For example, a person and an organization both supply one required display name. An optional name, a list of names or a Boolean fails compilation. An object implementing `work_item` also needs a lifecycle to supply its state and state group.

The compiler and Suite Management use the same [field rules](../ontology_sdk/release/interface_field.ts). Each interface declares its fields in a mapping with an explicit type per field. Built-in identifiers have no stored property ID. The UUID type is reserved for them.

## Project work across applications

[Triage](definitions/core/applications/my_work.yaml) (`core.my_work`) uses the [task list](definitions/core/blueprints/tasks.yaml) as its root. Its [screen in code](../../ugly_skeleton/app/src/areas/core/application/queries/core_screens.ts) has six sections. The `work` selector on a section chooses a projection of the current person's authorized `work_item` records across installations. An item keeps its source record, permissions and actions.

An object can declare which of its properties supply an assignee or time. The compiler follows each binding to a single property on the object.

| Declaration | Meaning |
| --- | --- |
| `work: {assignee: assignee, due: due_at}` | A task can name a tenant actor in a text field and a deadline in a `date_time` field. Assignment alone grants no access. |
| `work: {date: test_date}` | A [covenant test](definitions/private_credit/blueprints/covenant_monitoring.yaml) has a contractual date. It can appear on the calendar without becoming overdue. |
| `implements: [work_item, schedule]` | An [appointment](definitions/core/blueprints/calendar.yaml) spans a start and end time. |

Choose one timing convention per object. An unrelated financial value date has no effect on the calendar. My Calendar's screen opts into the combined calendar with `work: calendar`. Its separate table still shows appointments only. Work lists use the six named selectors. The calendar can filter its appointments by a list of lifecycle states. Activation refuses other work filters, and columns, reports or actions on a work section.

## Values made of several fields

Some values only make sense as a pair, such as an amount and its currency. The [shared file](definitions/core/shared.yaml) declares each such value type and its parts under `value_types`. An object then groups its own fields into a value of that type:

```yaml
groups:
  principal: {type: money, amount: amount, currency: currency}
properties:
  amount: {type: decimal}
  currency: {type: text}
```

The fields stay separate in storage, so a table, a filter or an extraction still reads each one. The compiler checks that each part names one field of the part's type, that no field belongs to two values, and that the fields are all required or all optional. A grouped field states no unit: the value type says what each part means.

The rules live in code. The SDK's [`Money`](../ontology_sdk/values/money.ts) class holds whole minor units as a `bigint`. It refuses an amount with more decimal places than its currency, such as three places for riyals or any for yen, and it never combines two currencies. Only `times` and `allocate` round, by the locked rule `money.rounding@1`. Saving a record checks that each value is whole, with every field filled or every field empty, and that its class accepts the parts. Activation refuses a release whose value types differ from the classes in code. Whether an amount must be above zero is the owning area's rule, such as each [Private Credit class](../private_credit/src/domain/facilities.ts).

### One class per object

The SDK's `ObjectContract<'financing_servicing.financing_contract'>` is the whole record an object's class implements: its id, its state, every field and link in the declared types, and each group as its value, such as `principal: MoneyValue`. A renamed field, a changed type or a new group then fails to compile in the class. The class holds that object's rules as methods. Private Credit has a class for each object with rules of its own, in a file per module such as [facilities](../private_credit/src/domain/facilities.ts) and [financing servicing](../private_credit/src/domain/financing_servicing.ts). A class reads a record the engine has already checked against its Suite, holds each money value as `Money`, and names the rule a record breaks. The object's [binding](../ontology_sdk/rules/bindings.ts) lists those rules by name, and the engine runs them before the rules of the aggregate root and of the whole collection.

## Personal data

A free-text field can say what kind of personal data it holds with `pii:`, such as `display_name: {type: text, pii: person}` on a person. The categories are those the [PII scrubber](../pii/) masks: `person`, `org`, `id`, `iban`, `email`, `phone`, `secret` and `sensitive_field`. The compiler refuses a label on any other type. The [SDK](../ontology_sdk/contracts/objects.ts) reports it on each field, so a caller can mask the value before it leaves for an outside service. The label describes the data. It is not a protection on the device.

## Private Credit declarations

- The compiler checks typed literals along resolved paths. A `decimal` is exact and travels as text, such as `"4.00"`. An amount and its currency are grouped into a `money` value. A covenant limit holds a ratio or an amount, so its currency is a separate field with `unit: currency_code`, and Private Credit checks the threshold as money when a currency is set. The compiler refuses an unknown unit.
- The [exposure action](definitions/private_credit/blueprints/credit_risk.yaml) separates caller inputs in `writes` from calculated outputs in `derives`. Dated private credit reports use the [exposure check](../private_credit/src/application/aggregates/exposure_check/exposure_checks.ts).
- [Covenant tests](definitions/private_credit/blueprints/covenant_monitoring.yaml) start provisional and inconclusive. An analyst supplies the certificate, observed ratio, evidence location and reason through `finalize_test`. Private Credit selects the applicable limit on the test date and calculates the outcome before review.
- The [Servicing Desk screen](../../ugly_skeleton/private_credit_ui/src/composition/credit_screens.ts) opts individual tables into action controls with `actions: true`. The SDK offers only permitted actions for each record.
- The [financing servicing lifecycle](definitions/private_credit/blueprints/financing_servicing.yaml) reserves closure for final settlement. The [`FinancingContract` class](../private_credit/src/domain/financing_servicing.ts) in code enforces funding and settlement invariants regardless of YAML changes.
- `requires_action` also takes a list when several actions may trigger the same one. `review_item.flag_contradiction` runs only as part of adding a letter or a covenant limit. The credit rule creates the review in the same revision, and nobody can run the action alone.

## Compose an application Page

A Suite declares what exists. Layout is not ontology: the app lays out each application in code, as a [Screen](../../ugly_skeleton/workbench_sdk/src/screens.ts): its sections in order, each showing one object with its columns, filter and labels in English and Arabic. The [Private Credit screens](../../ugly_skeleton/private_credit_ui/src/composition/credit_screens.ts) lay out Facility Review, for example. An application without a screen shows one table for each object it can read, with every field in declared order.

Keep a section's key stable when reordering it: the key addresses the section on its Page. Activation refuses a screen that names an object, field, link, state or choice the release does not have, so a renamed field cannot silently empty a column. The host checks permissions before disclosing a section or loading its records, and hides a section when a field it filters on is hidden.

Custom screens use the same installed section and row filter as the table. A screen may resolve an authorized reference to a row outside the filter to show its label. That lookup cannot add the row to the results.

In both catalogs, use the Suite key for its folder label and the application key prefixed by the Suite for its title. For example, the [English catalog](definitions/private_credit/messages/en.json) uses `private_credit` and `private_credit.facility_review`. The [Arabic catalog](definitions/private_credit/messages/ar.json) uses the same keys.

## Use business actions in workflows

Workflow templates read the installed action grants and lifecycle transition requirements. A template cannot add permissions or replace an action’s business checks. The [review examples](../../ugly_skeleton/app/tests/approvals/adapters/private_credit/review_examples.test.ts) exercise the published behavior through the SDK.

## Inspect the graph

For [My Contacts](definitions/core/applications/my_contacts.yaml), include the [shared declarations](definitions/core/shared.yaml), [Contacts](definitions/core/blueprints/contacts.yaml), [Directory](definitions/core/blueprints/directory.yaml) and [Address Book](definitions/core/modules/address_book.yaml). The following graph facts let an editor explain where a reference came from.

- `relationship:contacts.contact.party` targets `interface:party`.
- The Address Book binding resolves that relationship to `object:directory.person` and `object:directory.organization`. Follow the module's binding node for that module's scope.
- Inferred inverse links let the table follow `contact_points.channels`. A field path must resolve on every applicable target.

Node IDs are qualified lookup keys within one compilation. Each node records its source path and pointer. Edges describe dependencies and capabilities. They confer no permissions. Compilation leaves undeclared versions absent and never generates permanent IDs from names.

Suite Management activates only the identified bundled release at startup. Tenant administrators grant access separately. The compiler rejects user assignments in application YAML. The runtime consumes the shared contracts without importing YAML or Ajv.

See [authoring scenarios](tests/_index.md) for the verification commands and coverage.
