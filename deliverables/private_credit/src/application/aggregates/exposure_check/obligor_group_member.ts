/** An organization's membership in a connected obligor group, preventing duplicate active memberships. @module */
import type { ActionCommand, ActionOutcome, ActionRequest, ObjectBinding } from '@a27/ontology-sdk/rules'
import type { Result } from '@a27/ontology-sdk'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { ObligorGroupMember } from '#domain/credit_risk'
import { refuse } from '#domain/refusal'

type K = 'credit_risk.obligor_group_member'
const { actions } = suite.credit_risk.obligor_group_member
const invalid = { ok: false, error: 'invalid' } as const

class AddGroupMember implements ActionCommand<K, 'add_group_member'> {
  readonly action = actions.add_group_member

  execute({ proposed, scope: { view } }: ActionRequest<K>): Result<ActionOutcome<K>> {
    const groupId = proposed.links.obligor_group
    const orgId = proposed.links.organization
    if (!groupId || !orgId) return invalid
    if (!view.one('credit_risk.obligor_group', groupId)) return invalid
    const duplicate = view.all('credit_risk.obligor_group_member').some(row =>
      row.id !== proposed.id &&
      row.state === 'active' &&
      row.links.obligor_group === groupId &&
      row.links.organization === orgId,
    )
    if (duplicate) {
      return refuse({
        key: 'duplicate_group_member',
        label: {
          en: 'This organization is already an active member of this obligor group',
          ar: 'هذه الجهة عضو نشط بالفعل في مجموعة المقترضين هذه',
        },
      })
    }
    return { ok: true, value: {} }
  }
}

export const obligorGroupMember = {
  object: suite.credit_risk.obligor_group_member,
  read: (proposed, state) => ObligorGroupMember.from(proposed, state),
  commands: {
    add_group_member: new AddGroupMember(),
    remove_group_member: new StateChange(actions.remove_group_member),
  },
} satisfies ObjectBinding<K, ObligorGroupMember>
