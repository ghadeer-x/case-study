/**
 * Resolve permissions and profile membership in the declaring scope.
 * @module
 */
import { entries, pointer, strings, type SuiteDocument } from '#domain/model'
import type { BehaviorReferences } from '#domain/validation/behavior_references'

function permission(refs: BehaviorReferences, doc: SuiteDocument, at: string, owner: string, name: string) {
  // Read permissions authorize a particular use of a record. They cannot authorize a write.
  const target = name.endsWith('.read') ? 'blueprint:' + name.slice(0, -5) :
    refs.actions.get(name) ?? (doc.kind === 'blueprint' ? refs.readPermissions.get(name) : undefined)
  if (!target || !refs.includes(doc, name) || !refs.graph.has(target)) {
    refs.report(doc, at, 'unknown_permission', 'Cannot resolve permission ' + name)
    return
  }
  if (doc.kind === 'blueprint') {
    refs.grants.get(owner)?.add(target)
    refs.graph.edge(owner, target.startsWith('blueprint:') ? 'reads' : 'grants', target)
  } else {
    refs.graph.edge(owner, 'requires', target)
  }
}

export function validateRoles(doc: SuiteDocument, refs: BehaviorReferences) {
  for (const [name, role] of entries(doc.data.roles)) {
    const id = 'role:' + doc.name + '.' + name
    strings(role.permissions).forEach((grant, i) => {
      permission(refs, doc, pointer('roles', name, 'permissions', i), id, doc.name + '.' + grant)
    })
  }
}

export function validateModule(doc: SuiteDocument, refs: BehaviorReferences) {
  for (const [name, profile] of entries(doc.data.profiles)) {
    const id = 'profile:' + doc.name + '.' + name
    strings(profile.roles).forEach((role, i) => {
      const path = pointer('profiles', name, 'roles', i)
      if (!refs.includes(doc, role)) return refs.report(doc, path, 'unknown_role', 'Role outside module ' + role)
      if (!refs.link(doc, path, id, 'includes', 'role:' + role)) return
      for (const grant of refs.grants.get('role:' + role) ?? []) refs.grants.get(id)?.add(grant)
    })
  }
  for (const [name, link] of entries(doc.data.relationships)) {
    const id = 'relationship:' + doc.name + '.' + name
    strings(link.write_permissions).forEach((grant, i) => {
      permission(refs, doc, pointer('relationships', name, 'write_permissions', i), id, grant)
    })
    strings(link.actions).forEach((action, i) => {
      const target = refs.actions.get(action)
      if (!target?.startsWith('action:' + link.object + '.')) {
        refs.report(doc, pointer('relationships', name, 'actions', i), 'unknown_action', 'Action does not belong to ' + link.object)
      } else refs.graph.edge(target, 'writes', id)
    })
  }
}
