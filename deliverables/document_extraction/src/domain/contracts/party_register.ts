/**
 * Where a party the document names is recorded when no existing record matches: the blueprint, object and Action
 * that create it, and the property that holds its name.
 *
 * Rules:
 * - Name the blueprint by permanent ID. (suite_implementation_plan.md)
 * - The register supplies the default. Database checks each chosen target against the relationship
 *   types declared in the Suite.
 * - A new party gets only its name. Nothing else about it is read from the document.
 * @module
 */

export type PartyRegister = Readonly<{
  blueprint: Readonly<{ id: string; name: string }>
  /** The object a new party is, such as `object:directory.organization`. */ object: string
  /** The Action that creates it, such as `action:directory.organization.add_organization`. */ action: string
  /** The property that holds the party's name, such as `display_name`. */ name: string
}>

export const defineRegister = (register: PartyRegister) => register
