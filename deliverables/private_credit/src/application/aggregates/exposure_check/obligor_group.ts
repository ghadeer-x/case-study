/** A connected corporate group whose credit exposures are aggregated for single-group limits. @module */
import type { ObjectBinding } from '@a27/ontology-sdk/rules'
import { StateChange } from '@a27/ontology-sdk/commands'
import { suite } from '@a27/ontology-sdk/suite'
import { ObligorGroup } from '#domain/credit_risk'

const { actions } = suite.credit_risk.obligor_group

export const obligorGroup = {
  object: suite.credit_risk.obligor_group,
  read: proposed => ObligorGroup.from(proposed),
  commands: {
    add_obligor_group: new StateChange(actions.add_obligor_group),
  },
} satisfies ObjectBinding<'credit_risk.obligor_group', ObligorGroup>
