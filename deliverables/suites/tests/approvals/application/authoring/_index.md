# Suite authoring scenarios

The highest risk is accepting an invalid binding or grant into a compiled artifact. The scenarios change actual Suite text in memory and inspect the output of the [public API](../../../../src/public_api.ts).

| Subject | Expected outcome |
| --- | --- |
| [Parsing](parse.test.ts) | Locate duplicate keys, preserve YAML 1.2 values and refuse malformed, ambiguous or out-of-bounds inputs. |
| [Validation](validate.test.ts) | Reject foreign targets, unsupported formats, mistyped flags, repeated permanent IDs and unpaired translations. |
| [Containment](validate.test.ts) | A record belongs to at most one other record, through a required link to one object. Refuse a second containing link, an optional one and a cycle. |
| [Reach through a party](validate.test.ts) | A profile's `through` names a link of an object in its module whose record belongs to another, and only choices that object has. Refuse an unknown link, a link whose record belongs to nothing and an unknown choice. |
| [Suite-wide binding](validate.test.ts) | A binding one module marks `suite_wide` holds in every module of its Suite that does not bind the link itself. Refuse a second claim on the same link. Without the claim, each module must bind the link. |
| [Concept discovery](validate.test.ts) | Keep the inverse from concepts to materials inside Knowledge and reject a name that shadows an existing field. |
| [Authority](validate.test.ts) | Reject embedded workflows and application-defined tenant grants. |
| [Read permissions](compile.test.ts) | Resolve allowed uses to the declaring object. Reject misspellings and names shared with read or an Action. |
| [Interface implementations](interfaces.test.ts) | Reject incorrect types, optional values and collections when a shared contract promises a required scalar. |
| [Work items and calendar](interfaces.test.ts) | Check that a list uses work items, a calendar uses scheduled events, and each optional assignee, deadline or test date points to the right kind of field. |
| [Built-in fields](interfaces.test.ts) | Validate built-in types and scalar presence on declaration. Reserve UUIDs for built-in identifiers. |
| [Lifecycle fields](interfaces.test.ts) | Require a real lifecycle to supply a state group. Reject both untyped field lists and unsupported formats. |
| [Business rules](business_rules.test.ts) | Refuse rules, conditions, policies, comparisons, functions and calculations in YAML, on a module, an object, a state or an action. Refuse typed values for calculated fields. |
| [Unsupported actions](business_rules.test.ts) | Reject the unsupported retirement flag. |
| [Literal values](semantics.test.ts) | Check defaults against their field's type. |
| [Wording](validate.test.ts) | Refuse a name without a label, a field or link without a meaning, a meaning that repeats its label, and wording left behind by a removed name. |
| [One model per concept](validate.test.ts) | Refuse an object that takes the name, label, meaning or common word of an existing one, two fields that read the same, and a text field that carries an object's name. |
| [Units](validate.test.ts) | Refuse an amount kept as text, an unknown unit and a default that is not an exact decimal. |
| [Date and count bounds](semantics.test.ts) | Validate leap days and minimum and maximum whole numbers. |
| [Personal data](semantics.test.ts) | Accept a `pii` category only on free text, and only one the scrubber knows. |
| [Compilation](compile.test.ts) | Resolve the complete Format 1 source set into a deterministic, immutable graph. Keep workflow plans outside the graph and reject a broken permission without returning an artifact. |
| [Release synchronization](manifest.test.ts) | Allocate IDs for declarations, choices and installations once. Preserve identity across explicit renames and reject implicit losses and collisions. A definition whose structure changed gets its next version by itself. A wording change keeps it, and the build refuses a changed definition that was not synced. |
| [Object types](objects.test.ts) | Match the SDK's committed types to the definitions. Change them with each renamed field, type or choice, and produce none when one name would have two meanings. |
| [No screens in a Suite](scenarios.test.ts) | Reject views, application blocks and status lists. The owning area lays out its applications in code. |

Run `pnpm test:suites` at the repository root. Review differences against the [source declarations](../../../../definitions/) before updating approved outcomes. Runtime grants, business policies, activation and persisted records belong to separate checks.
